import { readFile, writeFile, appendFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { validateResults } from './validate-results.mjs'

export function selectResultsRelease(releases) {
  return releases
    .filter(
      (release) =>
        !release.draft &&
        !release.prerelease &&
        release.tag_name?.startsWith('results') &&
        release.published_at,
    )
    .sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at) || b.id - a.id)[0]
}

export async function prepareResults({
  repository = process.env.GITHUB_REPOSITORY,
  token = process.env.GITHUB_TOKEN,
  apiUrl = process.env.GITHUB_API_URL || 'https://api.github.com',
  directory = process.cwd(),
  fetchImpl = fetch,
  summaryPath = process.env.GITHUB_STEP_SUMMARY,
} = {}) {
  if (!repository || !token) throw new Error('GITHUB_REPOSITORY와 GITHUB_TOKEN이 필요합니다.')
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  }
  async function request(path, accept = headers.Accept) {
    const response = await fetchImpl(`${apiUrl}/repos/${repository}${path}`, {
      headers: { ...headers, Accept: accept },
      signal: AbortSignal.timeout(60_000),
    })
    if (!response.ok) throw new Error(`GitHub API ${response.status}: ${path}`)
    return response
  }
  async function list(path) {
    const entries = []
    for (let page = 1; ; page++) {
      const batch = await (await request(`${path}?per_page=100&page=${page}`)).json()
      if (!Array.isArray(batch)) throw new Error(`GitHub API 배열 응답이 필요합니다: ${path}`)
      entries.push(...batch)
      if (batch.length < 100) return entries
    }
  }
  const release = selectResultsRelease(await list('/releases'))
  const tasks = JSON.parse(await readFile(resolve(directory, 'public/data/tasks.json'), 'utf8'))
  const destination = resolve(directory, 'public/data/results.json')
  let snapshot
  let source
  if (release) {
    const assets = await list(`/releases/${release.id}/assets`)
    const asset = assets.find((item) => item.name === 'results.json' && item.state === 'uploaded')
    if (!asset)
      throw new Error(
        `${release.tag_name}: results.json 첨부 파일이 없습니다. 새 결과 Release를 게시하세요.`,
      )
    snapshot = await (
      await request(`/releases/assets/${asset.id}`, 'application/octet-stream')
    ).json()
    source = `Release ${release.tag_name} (published ${release.published_at})`
  } else {
    // Bootstrap only: once any results release exists, never fall back to repository data.
    try {
      snapshot = JSON.parse(await readFile(destination, 'utf8'))
      source = '저장소 results.json (첫 결과 Release 게시 전)'
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
      snapshot = {
        schemaVersion: 2,
        updatedAt: new Date().toISOString(),
        teams: [],
        leaderboard: [],
        attempts: [],
      }
      source = '빈 결과 (첫 결과 Release 게시 전)'
    }
  }
  validateResults(snapshot, tasks)
  // Do not overwrite the build input until download and validation both succeed.
  await writeFile(destination, `${JSON.stringify(snapshot, null, 2)}\n`)
  const message = `결과 검증 성공: ${source}; 팀 ${snapshot.teams.length}, 순위 ${snapshot.leaderboard.length}, 응시 ${snapshot.attempts.length}`
  console.log(message)
  if (summaryPath) {
    // Tag names are untrusted text; use a JSON code block in the summary.
    await appendFile(
      summaryPath,
      `### 배포 결과 데이터\n\n\`\`\`json\n${JSON.stringify({ source, updatedAt: snapshot.updatedAt, teams: snapshot.teams.length, leaderboard: snapshot.leaderboard.length, attempts: snapshot.attempts.length }, null, 2)}\n\`\`\`\n`,
    )
  }
  return { snapshot, release }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  prepareResults().catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
}
