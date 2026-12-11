import type { ExportFormat, ExportJob, ExportStatus } from '~/types'

export const EXPORT_FORMAT_META: Record<ExportFormat, { label: string, extension: string, hint: string, icon: string }> = {
  xlsx: { label: 'Excel', extension: '.xlsx', hint: 'Formatted worksheets, filters and totals', icon: 'export_excel' },
  csv: { label: 'CSV', extension: '.csv', hint: 'Plain data for other tools (UTF-8)', icon: 'export_csv' },
  pdf: { label: 'PDF', extension: '.pdf', hint: 'Branded report with summary and pages', icon: 'export_pdf' },
  json: { label: 'JSON', extension: '.json', hint: 'Structured, machine-readable data', icon: 'export_json' }
}

export const EXPORT_STATUS_META: Record<ExportStatus, { label: string, classes: string }> = {
  pending: { label: 'Pending', classes: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' },
  queued: { label: 'Queued', classes: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' },
  processing: { label: 'Processing', classes: 'bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-400' },
  completed: { label: 'Ready', classes: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' },
  failed: { label: 'Failed', classes: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' },
  cancelled: { label: 'Cancelled', classes: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-400' },
  expired: { label: 'Expired', classes: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400' }
}

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes == null) return '—'
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB']
  let value = bytes / 1024
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit++
  }
  return `${value >= 10 ? value.toFixed(0) : value.toFixed(1)} ${units[unit]}`
}

/** "in 5 hours", "in 2 days", "expired" — for the retention window shown in the Export Centre. */
export function describeExpiry(expiresAt: string | null | undefined, now = Date.now()): string {
  if (!expiresAt) return '—'
  const remaining = new Date(expiresAt).getTime() - now
  if (Number.isNaN(remaining)) return '—'
  if (remaining <= 0) return 'Expired'
  const minutes = Math.floor(remaining / 60_000)
  if (minutes < 60) return `In ${Math.max(minutes, 1)} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 48) return `In ${hours} h`
  return `In ${Math.floor(hours / 24)} days`
}

export function formatExportDate(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

/** Dataset labels for a job, falling back to the raw keys when the catalogue is unavailable. */
export function datasetLabels(job: Pick<ExportJob, 'dataset_keys'>, labels: Record<string, string>): string {
  return job.dataset_keys.map(key => labels[key] ?? key).join(', ')
}

/** Drop empty filter values so the request stays small and the server-side validation stays quiet. */
export function cleanFilters(filters: Record<string, unknown>): Record<string, unknown> {
  const cleaned: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(filters)) {
    if (value === undefined || value === null || value === '') continue
    if (Array.isArray(value) && value.length === 0) continue
    if (typeof value === 'object' && !Array.isArray(value)) {
      const range = Object.fromEntries(
        Object.entries(value as Record<string, unknown>).filter(([, v]) => v !== undefined && v !== null && v !== '')
      )
      if (Object.keys(range).length === 0) continue
      cleaned[key] = range
      continue
    }
    cleaned[key] = value
  }
  return cleaned
}
