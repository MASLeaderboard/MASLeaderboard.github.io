// Only poll while the page is visible. Returning to it checks immediately.
export function startAutoRefresh(
  refresh: () => Promise<void>,
  page: Pick<Document, 'visibilityState' | 'addEventListener' | 'removeEventListener'> = document,
  host: Pick<Window, 'setInterval' | 'clearInterval' | 'addEventListener' | 'removeEventListener'> = window,
) {
  const check = () => {
    if (page.visibilityState === 'visible') void refresh()
  }
  const timer = host.setInterval(check, 30_000)
  page.addEventListener('visibilitychange', check)
  host.addEventListener('focus', check)
  return () => {
    host.clearInterval(timer)
    page.removeEventListener('visibilitychange', check)
    host.removeEventListener('focus', check)
  }
}
