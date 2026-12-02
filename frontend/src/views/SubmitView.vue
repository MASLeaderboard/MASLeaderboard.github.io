<script setup lang="ts">
import { computed, ref } from 'vue'
import { useChallengeStore } from '../stores/challenge'
import type { WorkbookIssue } from '../lib/resultsWorkbook'

const store = useChallengeStore()
const fileName = ref('')
const reading = ref(false)
const issues = ref<WorkbookIssue[]>([])
const preview = computed(() => store.workbookPreview)
const counts = computed(() => {
  const snapshot = preview.value?.snapshot
  return snapshot ? [
    { label: '팀', uploaded: snapshot.teams.length, published: store.teams.length },
    { label: '리더보드', uploaded: snapshot.leaderboard.length, published: store.results.length },
    { label: '응시상세', uploaded: snapshot.attempts.length, published: store.attempts.length },
  ] : []
})
const hasRemovals = computed(() => {
  const snapshot = preview.value?.snapshot
  if (!snapshot) return false
  const teamIds = new Set(snapshot.teams.map(team => team.teamId))
  return counts.value.some(count => count.uploaded < count.published)
    || store.teams.some(team => !teamIds.has(team.teamId))
})
const previewQuery = { preview: 'excel' }

async function selectFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  input.value = ''
  fileName.value = file.name
  issues.value = []
  store.workbookPreview = null
  if (!/\.xlsx$/i.test(file.name) || file.size === 0 || file.size > 10 * 1024 * 1024) {
    issues.value = [{ sheet: '파일', message: '10 MB 이하의 .xlsx 파일을 선택하세요.' }]
    return
  }

  reading.value = true
  try {
    const [{ importResultsWorkbook }, bytes] = await Promise.all([import('../lib/resultsWorkbook'), file.arrayBuffer()])
    const signature = new Uint8Array(bytes, 0, Math.min(4, bytes.byteLength))
    if (signature.length !== 4 || signature[0] !== 80 || signature[1] !== 75 || signature[2] !== 3 || signature[3] !== 4) {
      issues.value = [{ sheet: '파일', message: '엑셀에서 암호 없이 .xlsx 형식으로 저장한 파일을 선택하세요.' }]
      return
    }
    const result = importResultsWorkbook(bytes, store.scenarios, store.teams)
    issues.value = result.issues
    if (result.snapshot) {
      store.workbookPreview = { fileName: file.name, snapshot: result.snapshot, warnings: result.warnings ?? [] }
    }
  } catch {
    issues.value = [{ sheet: '파일', message: '엑셀 파일을 읽을 수 없습니다. 파일을 열어 .xlsx 형식으로 다시 저장하세요.' }]
  } finally {
    reading.value = false
  }
}

function downloadResults() {
  if (!preview.value) return
  const json = `${JSON.stringify(preview.value.snapshot, null, 2)}\n`
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'results.json'
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
</script>

<template>
  <div class="page-stack flex flex-col gap-6">
    <div class="page-heading">
      <div>
        <h1>결과 엑셀 업로드</h1>
        <p>운영 엑셀을 검증하고 공개 사이트에 반영할 JSON을 준비하세요.</p>
      </div>
    </div>

    <section class="panel flex flex-col gap-3">
      <label for="results-workbook" class="font-bold">운영 엑셀 파일 (.xlsx)</label>
      <input
        id="results-workbook"
        type="file"
        accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        :disabled="reading || store.loading || Boolean(store.error) || !store.scenarios.length"
        aria-describedby="workbook-help"
        @change="selectFile"
      />
      <p id="workbook-help">팀목록, 리더보드, 응시상세 시트가 들어 있는 최신 운영 양식을 사용하세요. 파일은 이 브라우저에서 처리됩니다.</p>
      <p v-if="fileName">선택한 파일: <strong>{{ fileName }}</strong></p>
      <p v-if="reading || store.loading" role="status">{{ reading ? '엑셀을 검증하고 있습니다…' : '사이트 데이터를 불러오고 있습니다…' }}</p>
      <div v-if="store.error" role="alert">
        <p class="form-error">{{ store.error }}</p>
        <button class="secondary-button" type="button" @click="store.load">다시 시도</button>
      </div>
    </section>

    <section v-if="issues.length" class="panel flex flex-col gap-3" role="alert">
      <h2 class="font-bold">수정이 필요한 항목 {{ issues.length }}개</h2>
      <p>엑셀에서 아래 값을 수정한 뒤 다시 업로드하세요.</p>
      <ul class="max-h-80 list-disc overflow-auto pl-6">
        <li v-for="(issue, index) in issues" :key="index">
          <strong>{{ issue.sheet }}{{ issue.row ? ` ${issue.row}행` : '' }}{{ issue.column ? ` · ${issue.column}` : '' }}</strong>
          {{ issue.message }}
        </li>
      </ul>
    </section>

    <section v-if="preview" class="panel flex flex-col gap-4" aria-labelledby="preview-summary">
      <div>
        <h2 id="preview-summary" class="font-bold">검증 완료</h2>
        <p role="status">{{ preview.fileName }}</p>
      </div>
      <dl class="grid max-w-xl grid-cols-1 gap-3 sm:grid-cols-3">
        <div v-for="count in counts" :key="count.label" class="rounded-lg bg-slate-50 p-3">
          <dt>{{ count.label }}</dt>
          <dd><strong>{{ count.uploaded }}</strong>건 <small class="text-slate-600">현재 공개 {{ count.published }}건</small></dd>
        </div>
      </dl>
      <p v-if="hasRemovals" class="rounded-lg bg-amber-50 p-3 text-amber-950">
        업로드 파일에 기존 팀이 빠져 있거나 공개 중인 결과보다 건수가 적습니다. 전체 교체 전에 누락 여부를 확인하세요.
      </p>
      <ul v-if="preview.warnings.length" class="list-disc rounded-lg bg-amber-50 py-3 pl-8 pr-3 text-amber-950" aria-label="변환 안내">
        <li v-for="warning in preview.warnings" :key="`${warning.sheet}-${warning.row}-${warning.column}`">
          <strong>{{ warning.sheet }} {{ warning.row }}행 · {{ warning.column }}</strong> {{ warning.message }}
        </li>
      </ul>
      <div class="flex flex-wrap gap-3">
        <RouterLink class="secondary-button" :to="{ name: 'leaderboard', params: { scenarioId: preview.snapshot.leaderboard[0]?.scenarioId, taskId: preview.snapshot.leaderboard[0]?.taskId }, query: previewQuery }">
          리더보드 미리보기
        </RouterLink>
        <RouterLink class="secondary-button" :to="{ name: 'attempts', params: { scenarioId: preview.snapshot.attempts[0]?.scenarioId, taskId: preview.snapshot.attempts[0]?.taskId }, query: previewQuery }">
          응시상세 미리보기
        </RouterLink>
        <button class="primary-button" type="button" @click="downloadResults">results.json 다운로드</button>
      </div>
      <p>공개하려면 다운로드한 파일을 GitHub 저장소의 <code>frontend/public/data/results.json</code>으로 추가하거나 교체해 PR을 올리세요.</p>
    </section>
  </div>
</template>
