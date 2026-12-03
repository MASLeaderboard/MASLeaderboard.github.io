const object = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const text = (value) => typeof value === 'string' && value.trim().length > 0
const number = (value) => typeof value === 'number' && Number.isFinite(value)
const date = (value) => text(value) && Number.isFinite(Date.parse(value))
const nullableNumber = (value) => value === null || number(value)
const metric = (value) =>
  value === null || ['string', 'boolean'].includes(typeof value) || number(value)
const metrics = (value) => object(value) && Object.values(value).every(metric)

// Reject an entire publication rather than silently dropping rows as the UI does.
export function validateResults(snapshot, tasks) {
  const errors = []
  const check = (valid, path, message) => {
    if (!valid) errors.push(`${path}: ${message}`)
  }
  if (!object(snapshot)) throw new Error('results.json: JSON 객체여야 합니다.')
  check([1, 2].includes(snapshot.schemaVersion), 'schemaVersion', '1 또는 2여야 합니다.')
  check(date(snapshot.updatedAt), 'updatedAt', '유효한 날짜가 필요합니다.')
  for (const key of ['teams', 'leaderboard', 'attempts']) {
    check(Array.isArray(snapshot[key]), key, '배열이어야 합니다.')
  }
  if (errors.length) throw new Error(errors.join('\n'))
  if (!object(tasks) || !Array.isArray(tasks.scenarios))
    throw new Error('tasks.json: scenarios 배열이 필요합니다.')
  const taskRefs = new Set()
  for (const scenario of tasks.scenarios) {
    if (!object(scenario) || !text(scenario.id) || !Array.isArray(scenario.tasks)) {
      throw new Error('tasks.json: 시나리오 형식이 올바르지 않습니다.')
    }
    for (const task of scenario.tasks) {
      if (!object(task) || !text(task.id)) throw new Error('tasks.json: 태스크 ID가 필요합니다.')
      taskRefs.add(`${scenario.id}/${task.id}`)
    }
  }
  const teamIds = new Set()
  const identity = (row, key, seen, path) => {
    check(text(row[key]), `${path}.${key}`, '비어 있지 않은 문자열이어야 합니다.')
    check(!seen.has(row[key]), `${path}.${key}`, '중복 ID입니다.')
    seen.add(row[key])
  }
  snapshot.teams.forEach((row, i) => {
    const path = `teams[${i}]`
    if (!object(row)) return check(false, path, '객체여야 합니다.')
    identity(row, 'teamId', teamIds, path)
    check(text(row.teamName), `${path}.teamName`, '팀 이름이 필요합니다.')
  })
  const reference = (row, path) => {
    check(
      text(row.teamId) && teamIds.has(row.teamId),
      `${path}.teamId`,
      '등록된 팀 ID가 필요합니다.',
    )
    check(
      text(row.scenarioId) && text(row.taskId) && taskRefs.has(`${row.scenarioId}/${row.taskId}`),
      path,
      'tasks.json에 등록된 시나리오/태스크가 필요합니다.',
    )
    for (const key of ['submittedAt', 'gradedAt']) {
      check(row[key] === undefined || date(row[key]), `${path}.${key}`, '유효한 날짜여야 합니다.')
    }
    check(
      row.metrics === undefined || metrics(row.metrics),
      `${path}.metrics`,
      '지표 값은 문자열, 숫자, boolean 또는 null이어야 합니다.',
    )
  }
  const submissions = new Set()
  snapshot.leaderboard.forEach((row, i) => {
    const path = `leaderboard[${i}]`
    if (!object(row)) return check(false, path, '객체여야 합니다.')
    identity(row, 'submissionId', submissions, path)
    reference(row, path)
    check(number(row.score), `${path}.score`, '유한한 숫자여야 합니다.')
    check(
      ['COMPLETED', 'FAILED', 'PENDING'].includes(row.status),
      `${path}.status`,
      '지원하지 않는 상태입니다.',
    )
  })
  const attempts = new Set()
  snapshot.attempts.forEach((row, i) => {
    const path = `attempts[${i}]`
    if (!object(row)) return check(false, path, '객체여야 합니다.')
    identity(row, 'attemptId', attempts, path)
    reference(row, path)
    const video = snapshot.schemaVersion === 2 && row.taskId === 'task-04'
    check(
      video ? row.round === null : Number.isInteger(row.round) && row.round > 0,
      `${path}.round`,
      video ? '영상 평가는 null이어야 합니다.' : '양의 정수여야 합니다.',
    )
    check(
      typeof row.completed === 'boolean' ||
        (snapshot.schemaVersion === 2 && row.completed === null),
      `${path}.completed`,
      'boolean 또는 스키마 2의 null이어야 합니다.',
    )
    check(
      video ? typeof row.measurementStatus === 'string' : text(row.measurementStatus),
      `${path}.measurementStatus`,
      '측정 상태가 필요합니다.',
    )
    if (video) {
      for (const key of ['videoScenario', 'robotView', 'evaluationStatus']) {
        check(
          object(row.metrics) && text(row.metrics[key]),
          `${path}.metrics.${key}`,
          '영상 평가 정보가 필요합니다.',
        )
      }
    }
    for (const key of [
      'explorationRate',
      'consistencyRate',
      'contacts',
      'taskScore',
      'communicationSavings',
      'finalScore',
    ]) {
      check(nullableNumber(row[key]), `${path}.${key}`, '숫자 또는 null이어야 합니다.')
    }
    check(
      row.submitTimeSeconds === undefined ||
        row.submitTimeSeconds === null ||
        (number(row.submitTimeSeconds) && row.submitTimeSeconds >= 0),
      `${path}.submitTimeSeconds`,
      '0 이상의 숫자 또는 null이어야 합니다.',
    )
  })
  if (errors.length) throw new Error(`결과 검증 실패 (${errors.length}건):\n${errors.join('\n')}`)
  return snapshot
}
