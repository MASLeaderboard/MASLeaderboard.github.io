import { readFile, writeFile, appendFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'
import { validateResults } from './validate-results.mjs'

const fingerprint = (snapshot) =>
  createHash('sha256').update(JSON.stringify(snapshot)).digest('hex')
const emptyResults = () => ({
  schemaVersion: 2,
  updatedAt: new Date().toISOString(),
  teams: [],
  leaderboard: [],
  attempts: [],
})

export async function prepareResults({
  repository = process.env.GITHUB_REPOSITORY,
  token = process.env.GITHUB_TOKEN,
  apiUrl = process.env.GITHUB_API_URL || 'https://api.github.com',
  directory = process.cwd(),
  fetchImpl = fetch,
  deployedUrl = process.env.DEPLOYED_SITE_URL,
  eventName = process.env.GITHUB_EVENT_NAME,
  summaryPath = process.env.GITHUB_STEP_SUMMARY,
  outputPath = process.env.GITHUB_OUTPUT,
  sourceCommit = process.env.SOURCE_COMMIT,
} = {}) {
  if (!repository || !token) throw new Error('GITHUB_REPOSITORY와 GITHUB_TOKEN이 필요합니다.')
  if (eventName === 'schedule' && !deployedUrl)
    throw new Error('정기 확인에는 DEPLOYED_SITE_URL이 필요합니다.')
  async function request(path, accept = 'application/vnd.github+json', optional = false) {
    const response = await fetchImpl(`${apiUrl}/repos/${repository}${path}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: accept,
        'X-GitHub-Api-Version': '2022-11-28',
      },
      signal: AbortSignal.timeout(60_000),
    })
    if (optional && response.status === 404) return undefined
    if (!response.ok) throw new Error(`GitHub API ${response.status}: ${path}`)
    return response
  }
  let deployedRequest
  function readDeployed() {
    deployedRequest ??= (async () => {
      if (!deployedUrl) return undefined
      // Never send the repository token to the public website.
      const url = `${deployedUrl.replace(/\/$/, '')}/data/results.json?v=${Date.now()}`
      const response = await fetchImpl(url, {
        cache: 'no-store',
        signal: AbortSignal.timeout(60_000),
      })
      if (response.status === 404) return undefined
      if (!response.ok) throw new Error(`공개 결과 요청 실패 (${response.status})`)
      return response.json()
    })()
    return deployedRequest
  }
  const response = await request('/releases/tags/results', undefined, true)
  const release = response ? await response.json() : undefined
  const tasks = JSON.parse(await readFile(resolve(directory, 'public/data/tasks.json'), 'utf8'))
  let asset
  if (release && !release.draft && !release.prerelease) {
    for (let page = 1; ; page++) {
      const batch = await (
        await request(`/releases/${release.id}/assets?per_page=100&page=${page}`)
      ).json()
      if (!Array.isArray(batch)) throw new Error('GitHub API: 첨부 파일 목록 형식이 잘못됐습니다.')
      asset = batch.find((item) => item.name === 'results.json' && item.state === 'uploaded')
      if (asset || batch.length < 100) break
    }
  }
  let snapshot
  let source
  if (asset) {
    snapshot = await (
      await request(`/releases/assets/${asset.id}`, 'application/octet-stream')
    ).json()
    source = `results Release / asset ${asset.id}`
  } else {
    // An upload has a delete/add gap. Keep the published data during that gap.
    snapshot = await readDeployed()
    source = snapshot ? '첨부 파일 대기: 기존 공개 결과 유지' : '최초 빈 결과'
    snapshot ??= emptyResults()
  }
  validateResults(snapshot, tasks)
  const deployed = eventName === 'schedule' ? await readDeployed() : undefined
  let sameCode = true
  if (eventName === 'schedule' && sourceCommit) {
    const response = await fetchImpl(
      `${deployedUrl.replace(/\/$/, '')}/data/deployment.json?v=${Date.now()}`,
      {
        cache: 'no-store',
        signal: AbortSignal.timeout(60_000),
      },
    )
    if (response.status === 404) sameCode = false
    else {
      if (!response.ok) throw new Error(`공개 배포 정보 요청 실패 (${response.status})`)
      sameCode = (await response.json()).sourceCommit === sourceCommit
    }
  }
  const changed =
    eventName !== 'schedule' ||
    !sameCode ||
    !deployed ||
    fingerprint(snapshot) !== fingerprint(deployed)
  await writeFile(
    resolve(directory, 'public/data/results.json'),
    `${JSON.stringify(snapshot, null, 2)}\n`,
  )
  if (sourceCommit)
    await writeFile(
      resolve(directory, 'public/data/deployment.json'),
      `${JSON.stringify({ sourceCommit })}\n`,
    )
  console.log(
    `${changed ? '배포 준비' : '변경 없음: 배포 생략'}: ${source}; 팀 ${snapshot.teams.length}, 순위 ${snapshot.leaderboard.length}, 응시 ${snapshot.attempts.length}`,
  )
  if (outputPath) await appendFile(outputPath, `changed=${changed}\n`)
  if (summaryPath)
    await appendFile(
      summaryPath,
      `### 결과 데이터\n\n\`\`\`json\n${JSON.stringify({ source, changed, updatedAt: snapshot.updatedAt }, null, 2)}\n\`\`\`\n`,
    )
  return { snapshot, release, changed }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  prepareResults().catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
}
