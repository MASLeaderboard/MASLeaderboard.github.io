import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createServer } from 'vite'
import { createPinia } from 'pinia'

test('refresh applies complete published results, keeps preview, recovers and deduplicates requests', async () => {
  const server = await createServer({ server: { middlewareMode: true } })
  const originalFetch = globalThis.fetch
  try {
    const { useChallengeStore } = await server.ssrLoadModule('/src/stores/challenge.ts')
    const tasks = JSON.parse(await readFile(new URL('../public/data/tasks.json', import.meta.url)))
    const original = JSON.parse(await readFile(new URL('./fixtures/results.sample.json', import.meta.url)))
    let current = structuredClone(original)
    let fail = false
    let requests = 0
    let releaseRequest
    let gate
    globalThis.fetch = async (url, options) => {
      requests++
      assert.equal(options.cache, 'no-cache')
      assert.ok(options.signal instanceof AbortSignal)
      if (gate) await gate
      if (fail) return new Response('', { status: 503 })
      return Response.json(String(url).includes('tasks.json') ? tasks : current)
    }
    const store = useChallengeStore(createPinia())
    await store.load()
    assert.equal(store.error, '')
    assert.equal(store.teams.length, original.teams.length)
    store.workbookPreview = { fileName: 'preview.xlsx', fileSize: 100, warnings: [], snapshot: structuredClone(original) }
    const preview = JSON.stringify(store.workbookPreview)
    current.teams.push({ teamId: 'auto-refresh-test', teamName: '자동 갱신 확인 팀' })
    current.updatedAt = '2026-12-04T01:00:00Z'
    gate = new Promise(resolve => { releaseRequest = resolve })
    const before = requests
    const pending = store.refresh()
    assert.equal(store.loading, false, 'background refresh must not hide the screen')
    await store.refresh()
    await store.load()
    assert.equal(requests - before, 2, 'overlapping calls must share/skip the in-flight request')
    releaseRequest()
    gate = undefined
    await pending
    assert.equal(store.teams.length, original.teams.length + 1)
    assert.equal(store.updatedAt, current.updatedAt)
    assert.equal(JSON.stringify(store.workbookPreview), preview)
    const published = JSON.stringify([store.teams, store.scenarios, store.results, store.attempts, store.updatedAt])
    fail = true
    await store.refresh()
    assert.equal(store.error, '')
    assert.equal(JSON.stringify([store.teams, store.scenarios, store.results, store.attempts, store.updatedAt]), published)
    fail = false
    current = { ...current, attempts: 'malformed' }
    await store.refresh()
    assert.equal(JSON.stringify([store.teams, store.scenarios, store.results, store.attempts, store.updatedAt]), published)
    current = structuredClone(original)
    await store.refresh()
    assert.equal(store.teams.length, original.teams.length)
    assert.equal(JSON.stringify(store.workbookPreview), preview)

    const firstLoad = useChallengeStore(createPinia())
    fail = true
    await firstLoad.load()
    assert.match(firstLoad.error, /503/)
    fail = false
    await firstLoad.refresh()
    assert.equal(firstLoad.error, '')
    assert.equal(firstLoad.teams.length, original.teams.length)
  } finally {
    globalThis.fetch = originalFetch
    await server.close()
  }
})

test('30-second timer pauses in hidden tabs, resumes on focus, and removes listeners on cleanup', async () => {
  const server = await createServer({ server: { middlewareMode: true } })
  try {
    const { startAutoRefresh } = await server.ssrLoadModule('/src/lib/autoRefresh.ts')
    const page = new EventTarget()
    page.visibilityState = 'visible'
    const host = new EventTarget()
    let tick
    let cleared = false
    host.setInterval = (callback, delay) => { assert.equal(delay, 30_000); tick = callback; return 42 }
    host.clearInterval = timer => { assert.equal(timer, 42); cleared = true }
    let calls = 0
    const stop = startAutoRefresh(async () => { calls++ }, page, host)
    tick()
    assert.equal(calls, 1)
    page.visibilityState = 'hidden'
    tick()
    host.dispatchEvent(new Event('focus'))
    assert.equal(calls, 1)
    page.visibilityState = 'visible'
    page.dispatchEvent(new Event('visibilitychange'))
    host.dispatchEvent(new Event('focus'))
    assert.equal(calls, 3)
    stop()
    assert.equal(cleared, true)
    page.dispatchEvent(new Event('visibilitychange'))
    host.dispatchEvent(new Event('focus'))
    assert.equal(calls, 3)
  } finally { await server.close() }
})
