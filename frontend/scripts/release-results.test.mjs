import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { validateResults } from './validate-results.mjs'
import { prepareResults } from './prepare-release-results.mjs'

const tasks = { scenarios: [{ id: 's1', tasks: [{ id: 'task-01' }, { id: 'task-04' }] }] }
const snapshot = () => ({
  schemaVersion: 2,
  updatedAt: '2026-12-03T00:00:00Z',
  teams: [{ teamId: 't1', teamName: '팀 1' }],
  leaderboard: [
    {
      submissionId: 'r1',
      teamId: 't1',
      scenarioId: 's1',
      taskId: 'task-01',
      score: 1,
      status: 'COMPLETED',
      metrics: { communication: 0.022 },
    },
  ],
  attempts: [
    {
      attemptId: 'a1',
      teamId: 't1',
      scenarioId: 's1',
      taskId: 'task-01',
      round: 1,
      completed: true,
      explorationRate: 97,
      consistencyRate: null,
      contacts: 0,
      taskScore: 1,
      communicationSavings: 0.022,
      finalScore: 1,
      measurementStatus: '정상',
    },
  ],
})
const release = (id, published, extra = {}) => ({
  id,
  tag_name: 'results',
  published_at: published,
  draft: false,
  prerelease: false,
  ...extra,
})
const listing = '/releases/tags/results'
const assets = '/releases/2/assets?per_page=100&page=1'
const published = release(2, '2026-12-03T00:00:00Z')

test('accepts schema 1, schema 2, and video evaluations', () => {
  validateResults(snapshot(), tasks)
  validateResults({ ...snapshot(), schemaVersion: 1 }, tasks)
  const data = snapshot()
  Object.assign(data.attempts[0], {
    taskId: 'task-04',
    round: null,
    completed: null,
    measurementStatus: '',
    metrics: { videoScenario: '화재', robotView: '정면', evaluationStatus: '확인 중' },
  })
  validateResults(data, tasks)
  delete data.attempts[0].metrics.robotView
  assert.throws(() => validateResults(data, tasks), /robotView/)
})
test('rejects invalid structure, dates, references, duplicate IDs and metric types', () => {
  assert.throws(() => validateResults([], tasks), /JSON 객체/)
  assert.throws(() => validateResults({ ...snapshot(), schemaVersion: 3 }, tasks), /schemaVersion/)
  assert.throws(() => validateResults({ ...snapshot(), updatedAt: 'bad' }, tasks), /updatedAt/)
  const data = snapshot()
  data.teams.push({ ...data.teams[0] })
  data.leaderboard[0].teamId = 'missing'
  data.leaderboard[0].taskId = 'missing'
  data.leaderboard[0].metrics.bad = {}
  data.attempts[0].round = 0
  data.attempts[0].submitTimeSeconds = -1
  data.attempts.push({ ...data.attempts[0] })
  assert.throws(
    () => validateResults(data, tasks),
    (error) =>
      ['중복 ID', '등록된 팀', '시나리오/태스크', 'metrics', 'round', 'submitTimeSeconds'].every(
        (part) => error.message.includes(part),
      ),
  )
})
async function fixture(t, responses, existing, options = {}) {
  const directory = await mkdtemp(join(tmpdir(), 'leaderboard-results'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  await mkdir(join(directory, 'public/data'), { recursive: true })
  await writeFile(join(directory, 'public/data/tasks.json'), JSON.stringify(tasks))
  const destination = join(directory, 'public/data/results.json')
  if (existing) await writeFile(destination, JSON.stringify(existing))
  const calls = []
  const fetchImpl = async (url, options) => {
    const key = url.startsWith('https://site.example/')
      ? url.includes('/data/deployment.json')
        ? 'deployment'
        : 'deployed'
      : url.replace('https://api.github.com/repos/owner/repo', '')
    calls.push({ key, options })
    assert.ok(Object.hasOwn(responses, key), `Unexpected request: ${key}`)
    return typeof responses[key] === 'number'
      ? new Response('', { status: responses[key] })
      : Response.json(responses[key])
  }
  return {
    calls,
    run: () =>
      prepareResults({
        directory,
        repository: 'owner/repo',
        token: 'test',
        apiUrl: 'https://api.github.com',
        fetchImpl,
        deployedUrl: null,
        summaryPath: null,
        outputPath: null,
        eventName: 'push',
        // null disables environment defaults; undefined would inherit the CI revision.
        sourceCommit: null,
        ...options,
      }),
    read: async () => JSON.parse(await readFile(destination, 'utf8')),
  }
}
test('code deploy replaces stale repository results with latest release data', async (t) => {
  const fresh = snapshot()
  const f = await fixture(
    t,
    {
      [listing]: published,
      [assets]: [{ id: 42, name: 'results.json', state: 'uploaded' }],
      '/releases/assets/42': fresh,
    },
    { ...snapshot(), teams: [] },
  )
  await f.run()
  assert.deepEqual(await f.read(), fresh)
  assert.equal(f.calls[2].options.headers.Accept, 'application/octet-stream')
})
test('paginates attachments of the fixed results release', async (t) => {
  const f = await fixture(t, {
    [listing]: published,
    [assets]: Array.from({ length: 100 }, (_, id) => ({
      id,
      name: `file-${id}`,
      state: 'uploaded',
    })),
    '/releases/2/assets?per_page=100&page=2': [{ id: 42, name: 'results.json', state: 'uploaded' }],
    '/releases/assets/42': snapshot(),
  })
  await f.run()
  assert.equal(f.calls.length, 4)
})
test('precreated release without attachment deploys empty instead of repository data', async (t) => {
  const old = snapshot()
  const f = await fixture(t, { [listing]: published, [assets]: [] }, old)
  await f.run()
  assert.deepEqual((await f.read()).teams, [])
})
test('invalid downloaded data fails before overwriting input', async (t) => {
  const old = snapshot()
  const f = await fixture(
    t,
    {
      [listing]: published,
      [assets]: [{ id: 42, name: 'results.json', state: 'uploaded' }],
      '/releases/assets/42': { ...snapshot(), teams: [] },
    },
    old,
  )
  await assert.rejects(f.run(), /등록된 팀/)
  assert.deepEqual(await f.read(), old)
})
test('API errors stop deployment', async (t) => {
  const f = await fixture(t, { [listing]: 403 }, snapshot())
  await assert.rejects(f.run(), /GitHub API 403/)
})
test('missing results release always bootstraps empty and ignores repository results', async (t) => {
  const local = await fixture(t, { [listing]: 404 }, snapshot())
  await local.run()
  assert.deepEqual((await local.read()).teams, [])
  const empty = await fixture(t, { [listing]: 404 })
  await empty.run()
  assert.deepEqual((await empty.read()).teams, [])
})

test('scheduled poll skips unchanged results and never sends token to Pages', async (t) => {
  const f = await fixture(
    t,
    {
      [listing]: published,
      [assets]: [{ id: 42, name: 'results.json', state: 'uploaded' }],
      '/releases/assets/42': snapshot(),
      deployed: snapshot(),
    },
    undefined,
    { eventName: 'schedule', deployedUrl: 'https://site.example/project/' },
  )
  assert.equal((await f.run()).changed, false)
  const call = f.calls.find((call) => call.key === 'deployed')
  assert.equal(call.options.headers, undefined)
})
test('scheduled poll deploys replaced attachment', async (t) => {
  const changed = snapshot()
  changed.leaderboard[0].score = 2
  const f = await fixture(
    t,
    {
      [listing]: published,
      [assets]: [{ id: 43, name: 'results.json', state: 'uploaded' }],
      '/releases/assets/43': changed,
      deployed: snapshot(),
    },
    undefined,
    { eventName: 'schedule', deployedUrl: 'https://site.example/project' },
  )
  assert.equal((await f.run()).changed, true)
  assert.deepEqual(await f.read(), changed)
})
test('delete/upload gap keeps previously published results and skips scheduled deploy', async (t) => {
  const f = await fixture(
    t,
    { [listing]: published, [assets]: [], deployed: snapshot() },
    undefined,
    { eventName: 'schedule', deployedUrl: 'https://site.example' },
  )
  assert.equal((await f.run()).changed, false)
  assert.deepEqual(await f.read(), snapshot())
})
test('first Pages 404 and empty precreated release can bootstrap automatically', async (t) => {
  const f = await fixture(t, { [listing]: published, [assets]: [], deployed: 404 }, undefined, {
    eventName: 'schedule',
    deployedUrl: 'https://site.example',
  })
  assert.equal((await f.run()).changed, true)
  assert.deepEqual((await f.read()).teams, [])
})
test('Pages network errors cannot erase previously published results', async (t) => {
  const f = await fixture(t, { [listing]: published, [assets]: [], deployed: 503 }, snapshot(), {
    eventName: 'schedule',
    deployedUrl: 'https://site.example',
  })
  await assert.rejects(f.run(), /공개 결과 요청 실패/)
  assert.deepEqual(await f.read(), snapshot())
})
test('code redeploy builds even when release content has not changed', async (t) => {
  const f = await fixture(t, {
    [listing]: published,
    [assets]: [{ id: 42, name: 'results.json', state: 'uploaded' }],
    '/releases/assets/42': snapshot(),
  })
  assert.equal((await f.run()).changed, true)
})

test('scheduled poll also detects changed source code', async (t) => {
  const responses = {
    [listing]: published,
    [assets]: [{ id: 42, name: 'results.json', state: 'uploaded' }],
    '/releases/assets/42': snapshot(),
    deployed: snapshot(),
    deployment: { sourceCommit: 'old' },
  }
  const f = await fixture(t, responses, undefined, {
    eventName: 'schedule',
    deployedUrl: 'https://site.example',
    sourceCommit: 'new',
  })
  assert.equal((await f.run()).changed, true)
  const unchanged = await fixture(
    t,
    { ...responses, deployment: { sourceCommit: 'new' } },
    undefined,
    { eventName: 'schedule', deployedUrl: 'https://site.example', sourceCommit: 'new' },
  )
  assert.equal((await unchanged.run()).changed, false)
})

test('draft release and unfinished asset bootstrap empty instead of publishing', async (t) => {
  const draft = await fixture(t, { [listing]: { ...published, draft: true } })
  assert.deepEqual((await draft.run()).snapshot.teams, [])
  const uploading = await fixture(t, {
    [listing]: published,
    [assets]: [{ id: 42, name: 'results.json', state: 'starter' }],
  })
  assert.deepEqual((await uploading.run()).snapshot.teams, [])
})

test('asset download failure does not fall back to empty data', async (t) => {
  const f = await fixture(
    t,
    {
      [listing]: published,
      [assets]: [{ id: 42, name: 'results.json', state: 'uploaded' }],
      '/releases/assets/42': 404,
    },
    snapshot(),
  )
  await assert.rejects(f.run(), /GitHub API 404/)
  assert.deepEqual(await f.read(), snapshot())
})
