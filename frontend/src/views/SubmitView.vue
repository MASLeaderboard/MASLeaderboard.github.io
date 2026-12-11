<script setup lang="ts">
import { useChallengeStore } from '../stores/challenge'
import AppIcon from '../components/ui/AppIcon.vue'
import ScenarioIcon from '../components/ui/ScenarioIcon.vue'

const store = useChallengeStore()
const repository = import.meta.env.VITE_GITHUB_SUBMISSION_REPOSITORY?.trim() || 'MASLeaderboard/test'
const repositoryUrl = repository && /^[\w.-]+\/[\w.-]+$/.test(repository)
  ? `https://github.com/${repository}`
  : ''

function submissionUrl(folder?: string) {
  if (!folder) return repositoryUrl
  return `${repositoryUrl}/upload/main/${folder.split('/').map(encodeURIComponent).join('/')}`
}
</script>

<template>
  <div class="page-stack flex flex-col gap-6">
    <div class="page-heading">
      <div>
        <span class="eyebrow">SUBMIT</span>
        <h1><strong>Submit</strong></h1>
        <p class="font-medium">참여한 태스크마다 GitHub에서 PR을 하나씩 열어 제출하세요.</p>
      </div>
      <div v-if="repositoryUrl" class="data-page-actions">
        <a :href="repositoryUrl" target="_blank" rel="noopener noreferrer" class="data-page-action release-shortcut">
          <AppIcon name="file" :size="17" />
          제출 저장소
        </a>
      </div>
    </div>

    <section class="grid items-start gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:items-stretch" aria-label="제출 방법">
      <section class="submit-guide min-w-0 lg:order-2" aria-labelledby="file-guide-title">
        <h2 id="file-guide-title" class="web-guide-title">제출 파일 형식</h2>
        <details class="format-option">
          <summary>
            <span>
              <span class="guide-label text-xs!">Fire Edit를 제외한 태스크</span>
              <b class="font-extrabold!">팀명.zip</b>
              <span class="guide-note">25 MB 초과 시 터미널에서 git push</span>
            </span>
            <AppIcon name="chevron" :size="18" />
          </summary>
          <div class="guide-body gap-0!">
            <p>ZIP을 내 Fork의 새 브랜치에 커밋하고, 원본 저장소의 <code>main</code>으로 PR을 여세요.</p>
            <p>ZIP이 25 MB를 넘으면 터미널에서 <code>git push</code>하세요. 100 MB를 넘으면 운영진에게 문의하세요.</p>
          </div>
        </details>
        <details class="format-option fire-edit">
          <summary>
            <span>
              <span class="guide-label text-xs!">Fire Edit</span>
              <b class="font-extrabold!">팀명.txt</b>
              <span class="guide-note">Google Drive 폴더 URL 한 줄</span>
            </span>
            <AppIcon name="chevron" :size="18" />
          </summary>
          <div class="guide-body gap-0!">
            <p>Drive에 아래 구조로 올리고 채점자의 다운로드 권한을 확인하세요.</p>
            <p>폴더 공유 URL을 <code>팀명.txt</code>에 넣어 <code>[시나리오_태스크] 팀명</code>으로 PR을 여세요.</p>
            <pre class="overflow-x-auto rounded-lg p-3"><code>TEAM_20261120/
  ├── log.txt    프레임별 처리 시간 6,705줄
  ├── frames.zip 편집된 프레임 6,705장 (약 9 GB)
  └── readme.md  팀 이름, 모델 설명, 사용 GPU</code></pre>
            <p>로그 한 줄 예시 <code>sp1_r1 000000 0.5120</code></p>
          </div>
        </details>
      </section>
      <section class="submit-guide min-w-0 lg:order-1" aria-labelledby="web-guide-title">
        <h2 id="web-guide-title" class="web-guide-title text-xl!">GitHub에서 파일 제출하는 방법</h2>
        <ol class="guide-body list-decimal pl-9!">
          <li><code>팀명.zip</code>을 올리세요. Fire Edit는 <code>팀명.txt</code>를 올리세요.</li>
          <li><b>Commit changes</b>의 첫 번째 제목 입력란에 <b>팀 이름</b>을 적으세요. 예를 들어 <code>team-alpha.zip</code>을 올렸다면 <code>team-alpha</code>를 입력하세요.</li>
          <li>제목 아래에서 두 번째 옵션인 <b>Create a new branch for this commit and start a pull request</b>를 선택하세요.</li>
          <li>브랜치 명을 팀명으로 작성한 뒤, 초록색 <b>Propose changes</b> 버튼을 누르세요.</li>
          <li>PR 제목을 <code>[시나리오_태스크] 팀명</code>과 같이 작성하고, 초록색 <b>Create pull request</b> 버튼을 누르세요.</li>
        </ol>
      </section>
    </section>

    <p v-if="!repositoryUrl" class="panel" role="status">제출 저장소 링크가 아직 설정되지 않았습니다.</p>
    <p v-if="store.loading" class="panel" role="status">태스크를 불러오는 중입니다…</p>
    <section v-else-if="store.error" class="panel" role="alert">
      <h2><strong>태스크를 불러올 수 없습니다.</strong></h2>
      <p class="form-error">{{ store.error }}</p>
      <button class="table-action" type="button" @click="store.load">다시 시도</button>
    </section>
    <section v-else class="resource-grid grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-label="태스크별 제출 링크">
      <article v-for="scenario in store.scenarios" :key="scenario.id" class="resource-card">
        <div class="flex items-center justify-between gap-3">
          <div class="flex items-center gap-3">
            <span class="file-tile shrink-0" :class="scenario.tone">
              <ScenarioIcon :scenario-id="scenario.id" />
            </span>
            <div>
              <h3 class="m-0!">{{ scenario.name }}</h3>
              <p class="text-xs text-(--muted)">{{ scenario.tasks.length }}개 태스크</p>
            </div>
          </div>
          <span class="category-badge shrink-0">{{ scenario.id }}</span>
        </div>
        <div class="task-list">
          <div v-for="task in scenario.tasks" :key="task.id" class="download-task-row">
            <component
              :is="repositoryUrl ? 'a' : 'div'"
              :href="repositoryUrl ? submissionUrl(task.submissionFolder) : undefined"
              :target="repositoryUrl ? '_blank' : undefined"
              :rel="repositoryUrl ? 'noopener noreferrer' : undefined"
              class="download-task-link"
            >
              <span>
                <b class="font-bold">{{ task.name }}</b>
                <span class="ml-auto inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap">
                  <small :class="{ 'txt-badge': task.id === 'task-04' }">{{ task.id === 'task-04' ? 'TXT' : 'ZIP' }}</small>
                  <small>{{ !repositoryUrl ? '링크 준비 중' : task.submissionFolder ? 'GitHub 제출' : 'GitHub 저장소' }}</small>
                </span>
              </span>
              <AppIcon v-if="repositoryUrl" name="chevron" />
            </component>
          </div>
        </div>
      </article>
    </section>
  </div>
</template>

<style scoped>
.guide-body code,
.guide-body pre {
  background-color: #fafbfc;
  padding: 2px;
  border-radius: 4px;
}

.task-list .txt-badge {
  background: #fff0e8;
}

.submit-guide {
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: white;
}

.format-option {
  border-top: 1px solid var(--line);
}

.submit-guide summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: .85rem 1.25rem;
  cursor: pointer;
  list-style: none;
}

.submit-guide summary::-webkit-details-marker {
  display: none;
}

.submit-guide summary:focus-visible {
  outline: 2px solid #285ac7;
  outline-offset: -3px;
}

.submit-guide summary > span {
  display: grid;
  gap: .2rem;
}

.submit-guide summary strong {
  font-size: 1.25rem;
}

.web-guide-title {
  font-size: .95rem;
  font-weight: 700;
  padding: 1rem 1.25rem;
}

.guide-label,
.guide-note {
  color: var(--muted);
  font-size: .85rem;
}

.guide-label {
  font-weight: 700;
}

.fire-edit .guide-label {
  color: var(--orange);
}

.format-option[open] summary > svg {
  transform: rotate(90deg);
}

.guide-body {
  display: grid;
  gap: .65rem;
  margin: 0;
  padding: 0 1.25rem 1rem;
  font-size: .875rem;
  line-height: 1.6;
}
</style>
