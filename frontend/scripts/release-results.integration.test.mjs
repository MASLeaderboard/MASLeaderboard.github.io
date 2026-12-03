import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const execute = promisify(execFile)
const frontend = fileURLToPath(new URL('../', import.meta.url))

test('CLI downloads redirected asset, writes Actions outputs, and packages results into the actual site build', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'leaderboard-integration-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  await mkdir(join(directory, 'public/data'), { recursive: true })
  const tasks = JSON.parse(await readFile(resolve(frontend, 'public/data/tasks.json'), 'utf8'))
  await writeFile(join(directory, 'public/data/tasks.json'), JSON.stringify(tasks))
  const snapshot = { schemaVersion: 2, updatedAt: '2026-12-03T00:00:00.000Z',
    teams: [{ teamId: 'integration-team', teamName: '통합 검증 팀' }], leaderboard: [], attempts: [] }
  let published
  let deployment
  const calls = []
  const server = createServer((req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname
    calls.push({ path, authorization: req.headers.authorization })
    res.setHeader('Content-Type', 'application/json')
    if (path === '/repos/owner/repo/releases/tags/results') {
      res.end(JSON.stringify({ id: 2, tag_name: 'results', draft: false, prerelease: false }))
    } else if (path === '/repos/owner/repo/releases/2/assets') {
      res.end(JSON.stringify([{ id: 42, name: 'results.json', state: 'uploaded' }]))
    } else if (path === '/repos/owner/repo/releases/assets/42') {
      // Different hostname tests the same cross-origin redirect used by GitHub downloads.
      res.writeHead(302, { Location: `http://localhost:${server.address().port}/download` })
      res.end()
    } else if (path === '/download') {
      res.setHeader('Content-Type', 'application/octet-stream')
      res.end(JSON.stringify(snapshot))
    } else if (path === '/site/data/results.json' && published) {
      res.end(JSON.stringify(published))
    } else if (path === '/site/data/deployment.json' && deployment) {
      res.end(JSON.stringify(deployment))
    } else {
      res.statusCode = 404
      res.end('{}')
    }
  })
  server.listen(0)
  await once(server, 'listening')
  t.after(() => new Promise(resolve => server.close(resolve)))
  const origin = `http://127.0.0.1:${server.address().port}`
  const output = join(directory, 'github-output')
  const summary = join(directory, 'github-summary')
  const env = { ...process.env, GITHUB_REPOSITORY: 'owner/repo', GITHUB_TOKEN: 'integration-only',
    GITHUB_API_URL: origin, DEPLOYED_SITE_URL: `${origin}/site`, GITHUB_EVENT_NAME: 'push',
    SOURCE_COMMIT: 'integration-revision', GITHUB_OUTPUT: output, GITHUB_STEP_SUMMARY: summary }
  const run = () => execute(process.execPath, [resolve(frontend, 'scripts/prepare-release-results.mjs')], { cwd: directory, env })
  await run()
  assert.equal(await readFile(output, 'utf8'), 'changed=true\n')
  assert.match(await readFile(summary, 'utf8'), /results Release/)
  assert.deepEqual(JSON.parse(await readFile(join(directory, 'public/data/results.json'), 'utf8')), snapshot)
  assert.deepEqual(JSON.parse(await readFile(join(directory, 'public/data/deployment.json'), 'utf8')), { sourceCommit: env.SOURCE_COMMIT })
  assert.equal(calls.find(call => call.path.endsWith('/tags/results')).authorization, 'Bearer integration-only')
  assert.equal(calls.find(call => call.path === '/download').authorization, undefined)

  const dist = join(directory, 'dist')
  await build({ root: frontend, configFile: resolve(frontend, 'vite.config.ts'),
    publicDir: join(directory, 'public'), logLevel: 'error', build: { outDir: dist, emptyOutDir: true } })
  assert.deepEqual(JSON.parse(await readFile(join(dist, 'data/results.json'), 'utf8')), snapshot)
  assert.equal(JSON.parse(await readFile(join(dist, 'data/deployment.json'), 'utf8')).sourceCommit, env.SOURCE_COMMIT)
  assert.ok((await readFile(join(dist, 'index.html'), 'utf8')).includes('<div id="app">'))

  published = snapshot
  deployment = { sourceCommit: env.SOURCE_COMMIT }
  env.GITHUB_EVENT_NAME = 'schedule'
  await writeFile(output, '')
  await run()
  assert.equal(await readFile(output, 'utf8'), 'changed=false\n')
  env.SOURCE_COMMIT = 'next-code-revision'
  await writeFile(output, '')
  await run()
  assert.equal(await readFile(output, 'utf8'), 'changed=true\n')
  assert.ok(calls.filter(call => call.path.startsWith('/site/')).every(call => !call.authorization))
  assert.ok(!JSON.stringify(snapshot).includes('integration-only'))
})
