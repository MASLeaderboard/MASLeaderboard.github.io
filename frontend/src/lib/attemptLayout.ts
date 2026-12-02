export function attemptLayout(taskId: string | undefined, legacyFireEdit = false) {
  const video = taskId === 'task-04' && !legacyFireEdit
  const fireSearch = taskId === 'task-05'
  const orders = taskId === 'task-07'

  return {
    video,
    fireSearch,
    orders,
    hasResult: !video && !fireSearch && !orders,
    resultLabel: taskId === 'task-02' ? '찾음'
      : taskId === 'task-03' || taskId === 'task-06' ? '완주' : '결과',
    hasMapRates: taskId === 'task-01' || taskId === 'task-03' || taskId === 'task-06',
    timeLabel: fireSearch || orders ? '끝 시각' : taskId === 'task-02' ? '찾은 시각' : '제출 시각',
  }
}
