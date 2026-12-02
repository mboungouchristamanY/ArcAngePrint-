const nf = new Intl.NumberFormat('fr-FR')

export function formatFcfa(value) {
  return `${nf.format(Math.round(Number(value) || 0))} FCFA`
}

export function formatNumber(value) {
  return nf.format(Number(value) || 0)
}

export function formatTime(iso) {
  try {
    return new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' }).format(new Date(iso))
  } catch {
    return '--:--'
  }
}

export function formatDate(iso) {
  try {
    return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).format(
      new Date(iso),
    )
  } catch {
    return '—'
  }
}

export function formatBytes(bytes) {
  if (!bytes) return '0 Ko'
  const units = ['o', 'Ko', 'Mo', 'Go']
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  return `${(bytes / 1024 ** i).toFixed(i === 0 ? 0 : 1)} ${units[i]}`
}

export function relativeTime(iso) {
  if (!iso) return 'à l’instant'
  const then = new Date(iso).getTime()
  if (Number.isNaN(then)) return ''
  const diff = Math.round((then - Date.now()) / 1000)
  const rtf = new Intl.RelativeTimeFormat('fr-FR', { numeric: 'auto' })
  const abs = Math.abs(diff)
  if (abs < 60) return rtf.format(Math.round(diff), 'second')
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute')
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour')
  return rtf.format(Math.round(diff / 86400), 'day')
}

export function etaLabel(minutes) {
  const ready = new Date(Date.now() + Math.max(0, minutes) * 60000)
  return new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' }).format(ready)
}
