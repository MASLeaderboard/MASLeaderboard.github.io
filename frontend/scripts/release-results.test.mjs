import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { validateResults } from './validate-results.mjs'
import { prepareResults, selectResultsRelease } from './prepare-release-results.mjs'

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
  tag_name: `results${id}`,
  published_at: published,
  draft: false,
  prerelease: false,
  ...extra,
})
const listing = '/releases?per_page=100&page=1'
const assets = '/releases/2/assets?per_page=100&page=1'
const published = release(2, '2026-12-03T00:00:00Z')

test('selects by publication time, excluding unrelated, draft and prerelease releases', () => {
  assert.equal(
    selectResultsRelease([
      release(10, '2026-12-01'),
      published,
      release(3, '2026-12-04', { draft: true }),
      release(4, '2026-12-04', { prerelease: true }),
      release(5, '2026-12-04', { tag_name: 'materials-v1' }),
    ]),
    published,
  )
})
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
async function fixture(t, responses, existing) {
  const directory = await mkdtemp(join(tmpdir(), 'leaderboard-results'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  await mkdir(join(directory, 'public/data'), { recursive: true })
  await writeFile(join(directory, 'public/data/tasks.json'), JSON.stringify(tasks))
  const destination = join(directory, 'public/data/results.json')
  if (existing) await writeFile(destination, JSON.stringify(existing))
  const calls = []
  const fetchImpl = async (url, options) => {
    const key = url.replace('https://api.github.com/repos/owner/repo', '')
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
        fetchImpl,
        summaryPath: null,
      }),
    read: async () => JSON.parse(await readFile(destination, 'utf8')),
  }
}
test('code deploy replaces stale repository results with latest release data', async (t) => {
  const fresh = snapshot()
  const f = await fixture(
    t,
    {
      [listing]: [published],
      [assets]: [{ id: 42, name: 'results.json', state: 'uploaded' }],
      '/releases/assets/42': fresh,
    },
    { ...snapshot(), teams: [] },
  )
  await f.run()
  assert.deepEqual(await f.read(), fresh)
  assert.equal(f.calls[2].options.headers.Accept, 'application/octet-stream')
})
test('paginates past 100 unrelated releases', async (t) => {
  const f = await fixture(t, {
    [listing]: Array.from({ length: 100 }, (_, i) =>
      release(i, '2026-12-01', { tag_name: `materials-${i}` }),
    ),
    '/releases?per_page=100&page=2': [published],
    [assets]: [{ id: 42, name: 'results.json', state: 'uploaded' }],
    '/releases/assets/42': snapshot(),
  })
  await f.run()
  assert.equal(f.calls.length, 4)
})
test('missing latest attachment fails without overwriting or falling back', async (t) => {
  const old = snapshot()
  const f = await fixture(
    t,
    { [listing]: [published, release(1, '2026-12-01')], [assets]: [] },
    old,
  )
  await assert.rejects(f.run(), /첨부 파일이 없습니다/)
  assert.deepEqual(await f.read(), old)
})
test('invalid downloaded data fails before overwriting input', async (t) => {
  const old = snapshot()
  const f = await fixture(
    t,
    {
      [listing]: [published],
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
test('bootstraps from repository data or empty data only before the first release', async (t) => {
  const local = await fixture(t, { [listing]: [] }, snapshot())
  await local.run()
  assert.deepEqual(await local.read(), snapshot())
  const empty = await fixture(t, { [listing]: [] })
  await empty.run()
  assert.deepEqual((await empty.read()).teams, [])
})
