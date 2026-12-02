import { read, SSF, utils } from 'xlsx'
import type { 
  AttemptResult, LeaderboardResult, MetricValue, 
  ResultsSnapshot, StaticScenario, Team 
} from '../types/challenge'

const teamHeader = '팀명'
const taskHeader = '시나리오 / 태스크'
const scoreHeader = '응시 점수'
const fireScoreHeader = 'Score'
const submittedHeader = '제출 일시 (KST)'
const gradedHeader = '채점 일시 (KST)'
const countHeader = '완주 / 찾음 (횟수/전체)'
const secondsHeader = '제출 시각(초)'
const reproductionStates = ['재현됨', '확인 중', '확인 못 함', '재현 안 됨']
const measurementStates = ['확인 중', '정상', '실패', '확인 못 함', '다시 잼']
const metricHeaders = [
  ['과제 점수', 'taskScore'], ['제출 시각 (초)', 'submitTime'], ['찾은 시각 (초)', 'foundTime'],
  ['시간 점수', 'timeScore'], ['탐사율 (%)', 'exploration'], ['일치율 (%)', 'consistency'],
  ['접촉 (회)', 'collisions'], ['통신 절약 (%)', 'communication'], ['통신량 (MB)', 'modelSize'],
  ['재현 상태', 'reproduction'], ['정합성', 'accuracy'], ['일관성', 'consistency'],
  ['심미성', 'aesthetics'], ['Entries', 'entries'], ['Last', 'last'],
] as const
const attemptHeaders = [
  teamHeader, taskHeader, '회차', '완주 여부', secondsHeader, '탐사율 (%)', '일치율 (%)',
  '접촉 (회)', '과제 점수', '통신 절약 (%)', '최종 점수', '측정 상태',
]

const headerRow = 7
const maxInputRow = 2007

// macOS(NFD) Windows(NFC)간 한글 자소 분리 현상 방지
const normalize = (value: string) => value.normalize('NFC').trim().replace(/\s+/g, ' ')
// 공백 2개 1개로 수정 및 대문자 소문자로 변경
const headerKey = (value: string) => normalize(value).replace(/\s/g, '').toLowerCase()
const teamKey = (value: string) => normalize(value).toLowerCase()

export interface WorkbookIssue {
  sheet: string
  row?: number
  column?: string
  message: string
}

type WorkbookImport = { issues: WorkbookIssue[]; snapshot: ResultsSnapshot | null }
type SheetCell = { v?: unknown; t?: string; z?: string; f?: string }
type Row = { line: number; cells: Map<string, SheetCell> }


function inputRows(
  // 엑셀 전체
  workbook: ReturnType<typeof read>, 
  sheetName: string, 
  headers: readonly string[], 
  issues: WorkbookIssue[],
): Row[] {
  const sheet = workbook.Sheets[sheetName]

  // 시트 이름 확인(팀목록, 리더보드, 응시상세)
  if (!sheet) {
    issues.push({ 
      sheet: sheetName, 
      message: '필수 시트가 없습니다.' 
    })
    return []
  }

  const expected = new Map(headers.map(header => [headerKey(header), header]))
  const columns = new Map<number, string>()
  const seenHeaders = new Set<string>()
  const rows = new Map<number, Row>()

  // 헤더 찾기
  for (const [address, entry] of Object.entries(sheet)) {
    // 메타 데이터 걸러내기 (!ref, !merges, !cols 등)
    if (!/^[A-Z]+[1-9]\d*$/.test(address)) 
      continue
    const cell: SheetCell = entry
    // 문자열 좌표를 0부터 시작하는 좌표로 변경 ('C7' -> r:6, c:2)
    const { r, c } = utils.decode_cell(address)
    // 셀값이 문자열일 경우 공백 및 대소문자 제거 한 후 표준 헤더 이름 가져옴
    const header = typeof cell.v === 'string' ? expected.get(headerKey(cell.v)) : undefined

    // 헤더 매핑 (액셀 7행)
    if (r === headerRow - 1 && header) {
      if (seenHeaders.has(header)) {
        issues.push({ 
          sheet: sheetName, 
          row: headerRow, 
          column: header, 
          message: '열 제목이 중복되었습니다.' 
        })
      }
      seenHeaders.add(header)
      // c번째 열이 컬럼
      columns.set(c, header)
    }
  }

  // 필수 헤더 누락 검사
  if (seenHeaders.size !== headers.length) {
    for (const header of headers.filter(header => !seenHeaders.has(header))) {
      issues.push({ 
        sheet: sheetName, 
        row: headerRow, 
        column: header, 
        message: '필수 열을 찾을 수 없습니다.' 
      })
    }
    return []
  }

  for (const [address, entry] of Object.entries(sheet)) {
    if (!/^[A-Z]+[1-9]\d*$/.test(address)) 
      continue
    const cell: SheetCell = entry
    const { r, c } = utils.decode_cell(address)
    const column = columns.get(c)

    // 1~7행 제외, 수식 없는 빈셀 제외
    if (r < headerRow || !column || !hasValue(cell)) 
      continue
    const line = r + 1
    if (!rows.has(line)) 
      rows.set(line, { line, cells: new Map() })
    rows.get(line)!.cells.set(column, cell)
  }

  // 오름차순 정렬
  const sorted = [...rows.values()].sort((a, b) => a.line - b.line)
  const overflow = sorted.find(row => row.line > maxInputRow)
  // 행 초과할 경우
  if (overflow) {
    issues.push({ 
      sheet: sheetName, 
      row: overflow.line, 
      message: `입력은 ${maxInputRow}행까지 지원합니다.` 
    })
  }
  return sorted.filter(row => row.line <= maxInputRow)
}

function hasValue(cell: SheetCell) {
  return Boolean(cell.f || cell.t === 'e' || (cell.v != null && String(cell.v).trim() !== ''))
}

function rowFields(row: Row, sheet: string, issues: WorkbookIssue[]) {
  const issue = (column: string, message: string) => 
    issues.push({ sheet, row: row.line, column, message })

  // 수식 에러(cell.t === 'e') 혹은 수식은 있지만 계산된 캐시 값(cell.v)이 없는 경우 에러 발생
  function value(column: string) {
    const cell = row.cells.get(column)
    if (cell?.t === 'e' || (cell?.f && cell.v == null)) {
      issue(column, '수식에 오류가 있거나 계산된 값이 없습니다. 엑셀에서 확인하고 다시 저장하세요.')
      return undefined
    }
    return typeof cell?.v === 'string' ? normalize(cell.v) : cell?.v
  }

  // 문자열 또는 숫자를 문자열로 통일해서 반환
  function label(column: string, required = false) {
    const input = value(column)
    if (input == null || input === '') {
      if (required && !row.cells.has(column)) issue(column, '값을 입력하세요.')
      return undefined
    }
    if (typeof input === 'string' || typeof input === 'number') 
      return String(input)
    issue(column, '문자 값을 입력하세요.')
  }

  function number(column: string, options: { 
    required?: boolean; 
    integer?: boolean; 
    min?: number; 
    percent?: boolean 
  } = {}) {
    const input = value(column)
    if (input == null || input === '') {
      // 값이 없고 필수 입력이면 에러
      if (options.required && !row.cells.has(column)) 
        issue(column, '숫자를 입력하세요.')
      return null
    }
    let numeric = typeof input === 'number' ? input : NaN

    if (typeof input === 'string') {
      const unformatted = options.percent ? input.replace(/%$/, '').trim() : input
      // 숫자 형식 검사 (정수, 소수, 부호 포함)
      if (/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(unformatted)) 
        numeric = Number(unformatted)
    } else if (options.percent && row.cells.get(column)?.z?.includes('%')) {
      numeric = Number((numeric * 100).toPrecision(15))
    }

    // 숫자 형식이 아니거나 옵션 조건에 맞지 않으면 에러
    if (!Number.isFinite(numeric) || (options.integer && !Number.isSafeInteger(numeric)) || (options.min !== undefined && numeric < options.min)) {
      issue(column, `${options.min === undefined ? '' : `${options.min} 이상의 `}${options.integer ? '정수' : '숫자'}를 입력하세요.`)
      return null
    }
    return numeric
  }
  
  function choice(column: string, choices: string[], required = false) {
    const input = label(column, required)
    if (input !== undefined && !choices.includes(input)) {
      issue(column, `${choices.join(', ')} 중 하나를 선택하세요.`)
      return undefined
    }
    return input
  }
  return { issue, value, label, number, choice }
}

// 한국 시각으로 변경
function koreaTimestamp(input: unknown, date1904: boolean) {
  const pad = (n: number) => String(n).padStart(2, '0')
  let text: string
  if (typeof input === 'number') {
    const date = SSF.parse_date_code(input, { date1904 })
    // input < 1 : 날짜 없이 시간만 있는 경우
    if (!date || date.y < 1900 || input < 1) return
    text = `${date.y}-${pad(date.m)}-${pad(date.d)}T${pad(date.H)}:${pad(date.M)}:${pad(date.S)}`
  } else if (typeof input === 'string') {
    // YYYY-MM-DD HH:mm(:ss) 형식으로 입력된 문자열을 ISO 8601 형식으로 변환
    const parts = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(input)
    if (!parts) return
    const [, year, month, day, hour, minute, second = '00'] = parts
    text = `${year}-${pad(+month)}-${pad(+day)}T${pad(+hour)}:${minute}:${second}`
  } else {
    return
  }

  // 입력된 문자열을 Date 객체로 변환하고, 유효한 날짜인지 확인
  const check = new Date(`${text}Z`)
  if (!Number.isNaN(check.getTime()) && check.toISOString().slice(0, 19) === text) 
    return `${text}+09:00`
}

export function importResultsWorkbook(bytes: ArrayBuffer, scenarios: StaticScenario[], publishedTeams: Team[]): WorkbookImport {
  const issues: WorkbookIssue[] = []
  // cellNF: CellNumberFormat, 셀에 적용된 숫자 형식 가져오기
  // XLSX.read() ArrayBuffer를 읽어 워크북 객체를 반환
  const workbook = read(bytes, { type: 'array', cellNF: true })
  const teamRows = inputRows(workbook, '팀목록', [teamHeader], issues)
  const boardRows = inputRows(workbook, '리더보드', [
    teamHeader, taskHeader, scoreHeader, submittedHeader, gradedHeader, countHeader, fireScoreHeader,
    ...metricHeaders.map(([header]) => header),
  ], issues)
  const attemptRows = inputRows(workbook, '응시상세', attemptHeaders, issues)
  if (issues.length) 
    return { issues, snapshot: null }

  // 팀목록 시트에서 팀명 가져오기
  const teamsByName = new Map<string, Team>()
  const priorIds = new Map(publishedTeams.map(team => [teamKey(team.teamName), team.teamId]))
  const usedIds = new Set(publishedTeams.map(team => team.teamId))
  let nextId = 1

  for (const row of teamRows) {
    const fields = rowFields(row, '팀목록', issues)
    const name = fields.label(teamHeader, true)
    if (!name) continue
    const key = teamKey(name)
    if (teamsByName.has(key)) {
      fields.issue(teamHeader, `“${name}” 팀이 중복되었습니다.`)
      continue
    }
    let id = priorIds.get(key)
    if (!id) {
      do { id = `team-${String(nextId++).padStart(3, '0')}` } 
      while (usedIds.has(id))
      usedIds.add(id)
    }
    teamsByName.set(key, { teamId: id, teamName: name })
  }
  if (!teamRows.length) 
    issues.push({ sheet: '팀목록', message: '팀을 한 곳 이상 등록하세요.' })
  if (!boardRows.length && !attemptRows.length) {
    issues.push({ sheet: '리더보드 / 응시상세', message: '결과를 한 건 이상 입력하세요.' })
  }

  const activeTasks = new Map(scenarios.flatMap(scenario => scenario.tasks
    .filter(task => task.status === 'active')
    .map(task => [headerKey(`${scenario.name} / ${task.name}`), { scenario, task }] as const)
  ))
    
  function references(fields: ReturnType<typeof rowFields>) {
    const name = fields.label(teamHeader, true)
    const taskName = fields.label(taskHeader, true)
    const team = name && teamsByName.get(teamKey(name))
    const task = taskName && activeTasks.get(headerKey(taskName))
    if (name && !team) 
      fields.issue(teamHeader, `“${name}” 팀을 팀목록에 등록하세요.`)
    if (taskName && !task) 
      fields.issue(taskHeader, `“${taskName}”은 현재 선택할 수 없는 태스크입니다.`)
    return team && task ? { teamId: team.teamId, scenarioId: task.scenario.id, taskId: task.task.id, task: task.task } : null
  }

  // 리더보드 시트에서 제출 결과 가져오기
  const leaderboard: LeaderboardResult[] = []
  const submissionKeys = new Set<string>()
  const submissionCounts = new Map<string, number>()
  const date1904 = workbook.Workbook?.WBProps?.date1904 === true
  for (const row of boardRows) {
    const rowIssueStart = issues.length
    const fields = rowFields(row, '리더보드', issues)
    const ref = references(fields)
    if (!ref) 
      continue

    // 점수, 날짜 파싱
    const { task, ...ids } = ref
    const fire = ids.taskId === 'task-04'
    const sourceScore = fire ? fireScoreHeader : scoreHeader
    const score = fields.number(sourceScore, { required: true })
    const applicable = new Set<string>([teamHeader, taskHeader, sourceScore])
    const dates: { submittedAt?: string; gradedAt?: string } = {}

    // fire 태스크가 아닌 경우에만 제출일시, 채점일시를 파싱
    if (!fire) {
      for (const [header, key] of [[submittedHeader, 'submittedAt'], [gradedHeader, 'gradedAt']] as const) {
        applicable.add(header)
        const input = fields.value(header)
        if (input == null || input === '') 
          continue
        const date = koreaTimestamp(input, date1904)
        if (date) 
          dates[key] = date
        else 
          fields.issue(header, '한국 시각으로 날짜와 시간을 입력하세요. 예: 2026-11-30 15:00')
      }
    }

    // 분수 형태 횟수 (완주 / 찾음 (횟수/전체)) 파싱
    const columns = new Map(task.leaderboard.columns.map(column => [column.key, column]))
    const metrics: Record<string, MetricValue> = {}
    const countKey = columns.has('found') ? 'found' : columns.has('runs') ? 'runs' : undefined
    if (countKey) {
      applicable.add(countHeader)
      const count = fields.label(countHeader)
      if (count !== undefined) {
        const fraction = /^(\d+)\s*\/\s*(\d+)$/.exec(count)
        // 분모가 0보다 크고 분자가 분모보다 작거나 같은 경우에만 유효
        if (fraction && +fraction[2] > 0 && +fraction[1] <= +fraction[2]) {
          metrics[countKey] = `${fraction[1]}/${fraction[2]}`
        } else 
          fields.issue(countHeader, '완료 횟수/전체 횟수 형식으로 입력하세요. 예: 14/15')
      }
    }

    // metricHeaders 순서대로 메트릭 값 파싱
    for (const [header, key] of metricHeaders) {
      const column = columns.get(key)
      if (!column || (header === '일관성' && !fire) || (header === '일치율 (%)' && fire)) 
        continue
      applicable.add(header)
      const result = key === 'reproduction' ? fields.choice(header, reproductionStates)
        : column.format === 'text' || column.format === 'status' ? fields.label(header)
        : fields.number(header, {
          integer: key === 'collisions' || key === 'entries',
          min: ['collisions', 'entries', 'submitTime', 'foundTime', 'modelSize'].includes(key) ? 0 : undefined,
          percent: column.format === 'percent',
        })
      if (result != null) metrics[key] = result
    }

    // 리더보드 시트에서 사용하지 않는 칸이 있는지 검사
    for (const header of row.cells.keys()) {
      if (!applicable.has(header)) fields.issue(header, '선택한 태스크에서 사용하지 않는 칸을 비워주세요.')
    }
    if (score === null || issues.length !== rowIssueStart) 
      continue
    const key = `${ids.teamId}-${ids.scenarioId}-${ids.taskId}`
    const signature = JSON.stringify([key, score, dates, metrics])
    if (submissionKeys.has(signature)) {
      fields.issue(teamHeader, '같은 팀의 동일한 제출 결과가 중복되었습니다.')
      continue
    }
    submissionKeys.add(signature)
    const occurrence = (submissionCounts.get(key) ?? 0) + 1
    submissionCounts.set(key, occurrence)
    leaderboard.push({ submissionId: `${key}-${occurrence}`, ...ids, ...dates, score, status: 'COMPLETED', metrics })
  }

  // 응시상세
  const attempts: AttemptResult[] = []
  const attemptKeys = new Set<string>()
  for (const row of attemptRows) {
    const rowIssueStart = issues.length
    const fields = rowFields(row, '응시상세', issues)
    const ref = references(fields)
    const round = fields.number('회차', { required: true, integer: true, min: 1 })
    const complete = fields.choice('완주 여부', ['예', '아니요'], true)
    const submitTimeSeconds = fields.number(secondsHeader, { min: 0 })
    const explorationRate = fields.number('탐사율 (%)', { percent: true })
    const consistencyRate = fields.number('일치율 (%)', { percent: true })
    const contacts = fields.number('접촉 (회)', { min: 0, integer: true })
    const taskScore = fields.number('과제 점수')
    const communicationSavings = fields.number('통신 절약 (%)', { percent: true })
    const finalScore = fields.number('최종 점수')
    const measurementStatus = fields.choice('측정 상태', measurementStates, true)
    if (!ref || round === null || complete === undefined || !measurementStatus || issues.length !== rowIssueStart) 
      continue

    const { teamId, scenarioId, taskId } = ref
    // 회차 중복 검사
    const attemptId = `${teamId}-${scenarioId}-${taskId}-r${String(round).padStart(2, '0')}`
    if (attemptKeys.has(attemptId)) {
      fields.issue('회차', '같은 팀과 태스크의 회차가 중복되었습니다.')
      continue
    }
    attemptKeys.add(attemptId)
    attempts.push({
      attemptId, teamId, scenarioId, taskId, round, completed: complete === '예', submitTimeSeconds,
      explorationRate, consistencyRate, contacts, taskScore, communicationSavings, finalScore, measurementStatus,
    })
  }

  return {
    issues,
    snapshot: issues.length ? null : {
      schemaVersion: 1, updatedAt: new Date().toISOString(),
      teams: [...teamsByName.values()], leaderboard, attempts,
    },
  }
}
