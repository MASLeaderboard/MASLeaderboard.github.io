<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import MarkdownIt from 'markdown-it'
import { useChallengeStore } from '../stores/challenge'

const route = useRoute()
const store = useChallengeStore()
const markdown = new MarkdownIt({ html: false })
markdown.disable('image')
markdown.renderer.rules.link_open = (tokens, index, options, _env, renderer) => {
  const token = tokens[index]!
  const href = String(token.attrGet('href') ?? '')
  // Relative paths refer to files inside the task ZIP.
  if (!/^https?:\/\//i.test(href)) {
    token.attrSet('title', 'ZIP에서 이 파일을 확인하세요.')
    const hrefIndex = token.attrIndex('href')
    if (hrefIndex >= 0) token.attrs?.splice(hrefIndex, 1)
  }
  return renderer.renderToken(tokens, index, options)
}

const scenario = computed(() => store.scenarios.find((item) => item.id === route.params.scenarioId))
const task = computed(() => scenario.value?.tasks.find((item) => item.id === route.params.taskId))
const url = computed(() => {
  const filename = task.value?.download?.readme
  return filename ? `${import.meta.env.BASE_URL}data/readmes/${encodeURIComponent(filename)}` : ''
})
const content = ref('')
const status = ref<'loading' | 'ready' | 'error'>('loading')

watch(url, async (source, _previous, onCleanup) => {
  content.value = ''
  status.value = 'loading'
  if (!source) return
  const request = new AbortController()
  onCleanup(() => request.abort())
  try {
    const response = await fetch(source, { signal: request.signal })
    if (!response.ok || response.headers.get('content-type')?.includes('text/html')) {
      throw new Error('README unavailable')
    }
    const text = await response.text()
    if (request.signal.aborted) return
    content.value = markdown.render(text)
    status.value = 'ready'
  } catch {
    if (!request.signal.aborted) status.value = 'error'
  }
}, { immediate: true })
</script>

<template>
  <div class="mx-auto flex w-full max-w-4xl flex-col gap-4">
    <header class="flex flex-wrap items-center justify-between gap-3">
      <RouterLink :to="{ name: 'data' }" class="reader-action">← Data 목록</RouterLink>
      <a v-if="url" :href="url" download class="reader-action reader-download">README 다운로드</a>
    </header>

    <p v-if="store.loading || (url && status === 'loading')" class="panel" role="status">
      README를 불러오는 중입니다…
    </p>
    <p v-else-if="store.error || !url || status === 'error'" class="panel" role="alert">
      README를 열 수 없습니다. Data 목록에서 ZIP을 내려받아 확인해 주세요.
    </p>
    <article v-else class="reader-document" :aria-label="`${scenario?.name} · ${task?.name} README`">
      <!-- MarkdownIt disables embedded HTML and rejects unsafe URL schemes. -->
      <div class="markdown-body" v-html="content"></div>
    </article>
  </div>
</template>

<style scoped>
.reader-action {
  border-radius: .65rem;
  padding: .65rem .85rem;
  color: var(--blue);
  font-weight: 700;
}
.reader-action:hover { background: #edf4ff; }
.reader-download { background: #edf4ff; }

.reader-document {
  min-width: 0;
  border: 1px solid var(--line);
  border-radius: 1rem;
  padding: clamp(1rem, 4vw, 2.75rem);
  background: white;
}
.markdown-body { line-height: 1.75; overflow-wrap: anywhere; }
.markdown-body :deep(p),
.markdown-body :deep(ul),
.markdown-body :deep(ol),
.markdown-body :deep(pre),
.markdown-body :deep(table),
.markdown-body :deep(blockquote) { margin: 0 0 1.1rem; }
.markdown-body :deep(h1),
.markdown-body :deep(h2),
.markdown-body :deep(h3),
.markdown-body :deep(h4) { margin: 1.75rem 0 .65rem; font-weight: 800; line-height: 1.3; }
.markdown-body :deep(h1:first-child) { margin-top: 0; }
.markdown-body :deep(h1) { font-size: clamp(1.5rem, 4vw, 2rem); }
.markdown-body :deep(h2) { font-size: 1.35rem; }
.markdown-body :deep(h3) { font-size: 1.1rem; }
.markdown-body :deep(ul) { list-style: disc; padding-inline-start: 1.5rem; }
.markdown-body :deep(ol) { list-style: decimal; padding-inline-start: 1.5rem; }
.markdown-body :deep(li > p) { margin-bottom: .35rem; }
.markdown-body :deep(pre) { overflow-x: auto; border-radius: .65rem; background: #f4f6fa; padding: 1rem; font-size: .875rem; }
.markdown-body :deep(:not(pre) > code) { border-radius: .25rem; background: #f4f6fa; padding: .1em .25em; }
.markdown-body :deep(table) { display: block; overflow-x: auto; border-collapse: collapse; }
.markdown-body :deep(th),
.markdown-body :deep(td) { border: 1px solid var(--line); padding: .5rem .7rem; text-align: start; }
.markdown-body :deep(th) { background: #f4f6fa; }
.markdown-body :deep(blockquote) { border-inline-start: 3px solid var(--line); padding-inline-start: 1rem; color: var(--muted); }
.markdown-body :deep(a[href]) { color: var(--blue); text-decoration: underline; }
</style>
