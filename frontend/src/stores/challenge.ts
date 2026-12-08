import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { WorkbookIssue } from '../lib/resultsWorkbook'
import type { 
  AttemptResult, LeaderboardColumn, LeaderboardResult, 
  MetricValue, RankedResult, ResultsSnapshot, StaticScenario, TaskLeaderboard,
  Team, TeamAttempts 
} from '../types/challenge'

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const isText = (value: unknown): value is string => 
  typeof value === 'string' && value.trim().length > 0
const isDate = (value: unknown) => 
  value === undefined || (isText(value) && !Number.isNaN(Date.parse(value)))
const isMetric = (value: unknown): value is MetricValue =>
  value === null || ['string', 'number', 'boolean'].includes(typeof value)
const columnFormats = ['number', 'score', 'percent', 'seconds', 'megabytes', 'bytes', 'status', 'text']

function parseLeaderboard(value: unknown, scenarioName: string, taskName: string): TaskLeaderboard {
  const config = isObject(value) ? value : {}
  const columns = Array.isArray(config.columns) ? config.columns.filter((column): column is LeaderboardColumn =>
    isObject(column) && isText(column.key) && isText(column.label) && columnFormats.includes(String(column.format)),
  ) : []
  const baseline = isObject(config.baseline)
    ? Object.fromEntries(Object.entries(config.baseline).filter((entry): entry is [string, MetricValue] => isMetric(entry[1]))) : undefined
  return {
    title: isText(config.title) ? config.title : `${scenarioName} ${taskName}`,
    description: isText(config.description) ? config.description : '팀별 최고 점수 순위입니다.',
    note: isText(config.note) ? config.note : 'COMPLETED 결과 중 팀별 최고 점수만 반영합니다.',
    columns,
    ...(baseline ? { baseline } : {}),
  }
}

export const useChallengeStore = defineStore('challenge', () => {
  const teams = ref<Team[]>([])
  const scenarios = ref<StaticScenario[]>([])
  const results = ref<LeaderboardResult[]>([])
  const attempts = ref<AttemptResult[]>([])
  const updatedAt = ref<string | null>(null)
  const loading = ref(false)
  const error = ref('')
  const warnings = ref<string[]>([])
  const workbookPreview = ref<{ fileName: string; fileSize: number; snapshot: ResultsSnapshot; warnings: WorkbookIssue[] } | null>(null)
  let fetching = false
  let hasLoaded = false

  async function readJson(path: string, optional = false) {
    const response = await fetch(`${import.meta.env.BASE_URL}data/${path}?v=${Date.now()}`, {
      cache: 'no-cache',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(15_000),
    })
    if (optional && response.status === 404) return undefined
    if (!response.ok) 
      throw new Error(`${path} 요청 실패 (${response.status})`)
    return response.json() as Promise<unknown>
  }

  async function readPublishedResults() {
    const snapshot = await readJson('results.json', true)
    if (snapshot === undefined) {
      const [teamData, boardData, attemptData] = await Promise.all([
        readJson('teams.json', true), readJson('leaderboard.json', true), readJson('attempts.json', true),
      ])
      if (teamData === undefined && boardData === undefined && attemptData === undefined) {
        return {
          teamData: { teams: [] },
          boardData: { results: [], updatedAt: null },
          attemptData: { attempts: [] },
          legacy: false,
        }
      }
      return { teamData, boardData, attemptData, legacy: true }
    }
    if (!isObject(snapshot) || (snapshot.schemaVersion !== 1 && snapshot.schemaVersion !== 2) || !isText(snapshot.updatedAt)
      || !isDate(snapshot.updatedAt) || !Array.isArray(snapshot.teams)
      || !Array.isArray(snapshot.leaderboard) || !Array.isArray(snapshot.attempts)) {
      throw new Error('results.json 구조가 올바르지 않습니다.')
    }
    return {
      teamData: { teams: snapshot.teams },
      boardData: { results: snapshot.leaderboard, updatedAt: snapshot.updatedAt },
      attemptData: { attempts: snapshot.attempts },
      legacy: snapshot.schemaVersion === 1,
    }
  }

  async function loadData(background = false) {
    if (fetching) return
    fetching = true
    const quiet = background && hasLoaded
    if (!quiet) {
      loading.value = true
      error.value = ''
    }
    const nextWarnings: string[] = []
    try {
      const [taskData, { teamData, boardData, attemptData, legacy }] = await Promise.all([
        readJson('tasks.json'), readPublishedResults(),
      ])
      if (!isObject(teamData) || !Array.isArray(teamData.teams)) 
        throw new Error('teams.json 구조가 올바르지 않습니다.')
      if (!isObject(taskData) || !Array.isArray(taskData.scenarios)) 
        throw new Error('tasks.json 구조가 올바르지 않습니다.')
      if (!isObject(boardData) || !Array.isArray(boardData.results)) 
        throw new Error('leaderboard.json 구조가 올바르지 않습니다.')
      if (!isObject(attemptData) || !Array.isArray(attemptData.attempts))
        throw new Error('attempts.json 구조가 올바르지 않습니다.')

      const nextTeams = teamData.teams.filter((item): item is Team =>
        isObject(item) && isText(item.teamId) && isText(item.teamName),
      )
      const nextScenarios = taskData.scenarios
        .filter((item) => isObject(item) && isText(item.id) && isText(item.name) && Array.isArray(item.tasks))
        .map((item) => ({
          id: item.id as string,
          name: item.name as string,
          description: isText(item.description) ? item.description : '',
          tone: ['blue', 'orange', 'violet'].includes(String(item.tone))
            ? item.tone as StaticScenario['tone'] : 'blue',
          tasks: (item.tasks as unknown[]).filter((task) => isObject(task) && isText(task.id) && isText(task.name))
            .map((task) => ({
              id: (task as Record<string, unknown>).id as string,
              name: (task as Record<string, unknown>).name as string,
              status: (task as Record<string, unknown>).status === 'coming-soon' ? 'coming-soon' as const : 'active' as const,
              ...(isObject((task as Record<string, unknown>).download) &&
                isText(((task as Record<string, unknown>).download as Record<string, unknown>).asset)
                ? { download: { asset: ((task as Record<string, unknown>).download as Record<string, unknown>).asset as string } }
                : {}),
              leaderboard: parseLeaderboard((task as Record<string, unknown>).leaderboard, item.name as string, (task as Record<string, unknown>).name as string),
            })),
        }))

      const teamIds = new Set(nextTeams.map((team) => team.teamId))
      const taskRefs = new Set(nextScenarios.flatMap((scenario) => scenario.tasks.map((task) => `${scenario.id}/${task.id}`)))
      
      const nextResults = boardData.results.filter((item, index): item is LeaderboardResult => {
        const valid = isObject(item) && isText(item.submissionId) && isText(item.teamId) &&
          isText(item.scenarioId) && isText(item.taskId) && typeof item.score === 'number' &&
          Number.isFinite(item.score) && ['COMPLETED', 'FAILED', 'PENDING'].includes(String(item.status)) &&
          isDate(item.submittedAt) && isDate(item.gradedAt) && (!('metrics' in item) || isObject(item.metrics)) && teamIds.has(item.teamId) &&
          taskRefs.has(`${item.scenarioId}/${item.taskId}`)
        if (!valid) nextWarnings.push(`결과 ${index + 1}번은 값 또는 참조가 잘못되어 제외했습니다.`)
        return valid
      }).map(item => {
        const metrics = isObject(item.metrics)
          ? Object.fromEntries(Object.entries(item.metrics).filter(([, value]) => isMetric(value))) : {}
        if (legacy) {
          if (typeof metrics.modelSize === 'number') metrics.communicationBytes = Math.round(metrics.modelSize * 1_000_000)
          if (typeof metrics.communication === 'number') metrics.communication /= 100
        }
        return { ...item, metrics }
      })

      const nextAttempts = attemptData.attempts.filter((item, index): item is AttemptResult => {
        const nullableNumber = (value: unknown) => value === null || (typeof value === 'number' && Number.isFinite(value))
        const video = !legacy && isObject(item) && item.taskId === 'task-04'
        const valid = isObject(item) && isText(item.attemptId) && isText(item.teamId) &&
          isText(item.scenarioId) && isText(item.taskId) &&
          (video ? item.round === null && isObject(item.metrics) && isText(item.metrics.videoScenario)
            && isText(item.metrics.robotView) && isText(item.metrics.evaluationStatus) : Number.isInteger(item.round) && Number(item.round) > 0) &&
          (typeof item.completed === 'boolean' || (!legacy && item.completed === null)) &&
          isDate(item.submittedAt) && nullableNumber(item.explorationRate) &&
          (item.submitTimeSeconds === undefined || item.submitTimeSeconds === null ||
            (typeof item.submitTimeSeconds === 'number' && Number.isFinite(item.submitTimeSeconds) && item.submitTimeSeconds >= 0)) &&
          nullableNumber(item.consistencyRate) && nullableNumber(item.contacts) && nullableNumber(item.taskScore) &&
          nullableNumber(item.communicationSavings) && nullableNumber(item.finalScore) &&
          (video ? typeof item.measurementStatus === 'string' : isText(item.measurementStatus)) &&
          (item.metrics === undefined || (isObject(item.metrics) && Object.values(item.metrics).every(isMetric))) &&
          teamIds.has(item.teamId) && taskRefs.has(`${item.scenarioId}/${item.taskId}`)
        if (!valid) nextWarnings.push(`응시 결과 ${index + 1}번은 값 또는 참조가 잘못되어 제외했습니다.`)
        return valid
      }).map(item => legacy && item.communicationSavings !== null
        ? { ...item, communicationSavings: item.communicationSavings / 100 } : item)
      
      const nextUpdatedAt = boardData.updatedAt === null || isDate(boardData.updatedAt)
        ? boardData.updatedAt as string | null : null
      if (boardData.updatedAt !== null && nextUpdatedAt === null)
        nextWarnings.push('updatedAt 날짜가 잘못되어 표시하지 않습니다.')

      // Publish a complete snapshot only after all responses have been parsed.
      teams.value = nextTeams
      scenarios.value = nextScenarios
      results.value = nextResults
      attempts.value = nextAttempts
      updatedAt.value = nextUpdatedAt
      warnings.value = nextWarnings
      error.value = ''
      hasLoaded = true
    } catch (cause) {
      if (!quiet) error.value = cause instanceof Error ? cause.message : '데이터를 불러오지 못했습니다.'
    } finally {
      loading.value = false
      fetching = false
    }
  }

  const load = () => loadData()
  const refresh = () => loadData(true)

  const teamName = (id: string) => 
    teams.value.find((team) => team.teamId === id)?.teamName ?? `알 수 없는 팀 (${id})`
  const scenarioById = (id: string) => 
    scenarios.value.find((scenario) => scenario.id === id)
  const taskById = (id: string) => 
    scenarios.value.flatMap((scenario) => scenario.tasks).find((task) => task.id === id)

  function ranked(scenarioId: string, taskId: string, snapshot?: ResultsSnapshot): RankedResult[] {
    const displayName = (id: string) => snapshot?.teams.find(team => team.teamId === id)?.teamName ?? teamName(id)
    const best = new Map<string, LeaderboardResult>()
    const source = snapshot?.leaderboard ?? results.value
    source.filter((result) =>
      result.status === 'COMPLETED' && result.scenarioId === scenarioId && result.taskId === taskId)
      .forEach((result) => { 
        if (!best.has(result.teamId) || result.score > best.get(result.teamId)!.score) 
          best.set(result.teamId, result) 
      })

    let previousScore: number | undefined
    let rank = 0
    return [...best.values()].sort((a, b) => b.score - a.score || displayName(a.teamId).localeCompare(displayName(b.teamId), 'ko'))
      .map((result, index) => {
        if (result.score !== previousScore) rank = index + 1
        previousScore = result.score
        return { ...result, rank, teamName: displayName(result.teamId) }
      })
  }
  function attemptsByTask(scenarioId: string, taskId: string, snapshot?: ResultsSnapshot): TeamAttempts[] {
    const grouped = new Map<string, AttemptResult[]>()
    const source = snapshot?.attempts ?? attempts.value
    source.filter((attempt) => attempt.scenarioId === scenarioId && attempt.taskId === taskId)
      .forEach((attempt) => grouped.set(attempt.teamId, [...(grouped.get(attempt.teamId) ?? []), attempt]))
    return [...grouped.entries()].map(([teamId, teamAttempts]) => ({
      teamId,
      teamName: snapshot?.teams.find(team => team.teamId === teamId)?.teamName ?? teamName(teamId),
      attempts: teamAttempts.sort((a, b) => (a.round ?? 0) - (b.round ?? 0)),
    })).sort((a, b) => a.teamName.localeCompare(b.teamName, 'ko'))
  }
  const completedCount = computed(() => 
    results.value.filter((result) => result.status === 'COMPLETED').length
  )
  return { 
    teams, scenarios, results, attempts, updatedAt, 
    loading, error, warnings, workbookPreview,
    load, refresh, ranked, attemptsByTask, scenarioById, taskById,
    completedCount 
  }
})
