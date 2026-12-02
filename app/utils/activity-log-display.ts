import type { ActivityLog } from '~/types'
import { ACTIVITY_ACTIONS } from '~/types/activity-logs'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isUuid(value: string): boolean {
  return UUID_RE.test(value.trim())
}

export function formatEnumLikeLabel(raw: string): string {
  if (!raw) return ''
  const cleaned = raw.trim()
  if (!cleaned.includes('_')) {
    return cleaned.charAt(0).toUpperCase() + cleaned.slice(1).toLowerCase()
  }
  return cleaned
    .split('_')
    .filter(Boolean)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ')
}

export function activityActionOf(log: ActivityLog): string {
  return String(log.action || log.title || log.type || '').trim()
}

export function activityActionLabel(log: ActivityLog): string {
  const raw = activityActionOf(log) || 'Activity'
  return formatEnumLikeLabel(raw)
}

export function activityMetadata(log: ActivityLog): Record<string, unknown> {
  const raw = log.metadata ?? log.meta
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return raw as Record<string, unknown>
  }
  return {}
}

export function activityWhenIso(log: ActivityLog): string {
  return String(log.created_at || log.timestamp || '')
}

export function formatActivityWhen(iso?: string): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  })
}

export function formatActivityRelative(iso?: string, now = Date.now()): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  const diff = now - d.getTime()
  const minutes = Math.floor(diff / 60000)
  const hours = Math.floor(diff / 3600000)
  const days = Math.floor(diff / 86400000)
  if (diff < 0) return formatActivityWhen(iso)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes}m ago`
  if (hours < 24) return `${hours}h ago`
  if (days < 7) return `${days}d ago`
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export function shortId(id?: string | null, keep = 8): string {
  if (!id) return '—'
  const s = String(id)
  if (s.length <= keep + 4) return s
  return `${s.slice(0, keep)}…`
}

export function activityStatusClass(status?: string): string {
  const s = String(status ?? '').toLowerCase()
  if (s === 'success') return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
  if (s === 'failed') return 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
  return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
}

export function activityStatusLabel(status?: string): string {
  return status ? formatEnumLikeLabel(String(status)) : '—'
}

export function activityIcon(action: string): { icon: string; wrap: string } {
  const a = action.toUpperCase()
  if (a.includes('LOGIN') || a.includes('LOGOUT') || a.includes('TOKEN')) {
    return { icon: 'i-lucide-key-round', wrap: 'bg-sky-100 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300' }
  }
  if (a.includes('PAYMENT')) {
    return { icon: 'i-lucide-wallet', wrap: 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300' }
  }
  if (a.includes('TICKET') || a.includes('REGISTRATION')) {
    return { icon: 'i-lucide-ticket', wrap: 'bg-violet-100 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300' }
  }
  if (a.includes('EVENT')) {
    return { icon: 'i-lucide-calendar', wrap: 'bg-primary-100 text-primary-700 dark:bg-primary-950/50 dark:text-primary-300' }
  }
  if (a.includes('ORGANIZER')) {
    return { icon: 'i-lucide-building-2', wrap: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300' }
  }
  if (a.includes('ADMIN') || a.includes('ROLE') || a.includes('SUSPEND')) {
    return { icon: 'i-lucide-shield', wrap: 'bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300' }
  }
  if (a.includes('HTTP')) {
    return { icon: 'i-lucide-globe', wrap: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' }
  }
  if (a.includes('PROFILE') || a.includes('USER')) {
    return { icon: 'i-lucide-user', wrap: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300' }
  }
  return { icon: 'i-lucide-activity', wrap: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' }
}

export type ActivityWorkspace = 'admin' | 'organizer' | 'attendee'

export function entityHref(
  type?: string | null,
  id?: string | null,
  workspace: ActivityWorkspace = 'admin'
): string | null {
  if (!type || !id) return null
  const t = type.toLowerCase()
  if (t === 'event') {
    if (workspace === 'organizer') return `/organizer/events/${id}`
    if (workspace === 'attendee') return `/attendee/events/${id}`
    return `/admin/events/${id}`
  }
  if (workspace !== 'admin') return null
  if (t === 'user') return `/admin/users/${id}`
  if (t.includes('organizer_application') || t === 'organizer-application' || t === 'application') {
    return `/admin/organizer-applications/${id}`
  }
  return null
}

export function actorHref(userId?: string | null, workspace: ActivityWorkspace = 'admin'): string | null {
  if (!userId || workspace !== 'admin') return null
  return `/admin/users/${userId}`
}

const SUMMARY_KEYS = [
  'path',
  'method',
  'status_code',
  'title',
  'email',
  'event_title',
  'amount_cents',
  'amount',
  'reason',
  'status',
  'visibility',
  'role',
  'source'
]

export function activitySummary(log: ActivityLog): string {
  const action = activityActionOf(log).toUpperCase()
  const meta = activityMetadata(log)
  const desc = String(log.description || log.details || '').trim()

  if (action === 'HTTP_REQUEST') {
    const method = String(meta.method || '').toUpperCase()
    const path = String(meta.path || '')
    const code = meta.status_code != null ? String(meta.status_code) : ''
    const parts = [method, path, code ? `→ ${code}` : ''].filter(Boolean)
    if (parts.length) return parts.join(' ')
  }

  if (desc) return desc

  const bits: string[] = []
  for (const key of SUMMARY_KEYS) {
    if (meta[key] == null || meta[key] === '') continue
    if (key === 'amount_cents' && typeof meta[key] === 'number') {
      bits.push(`${(meta[key] as number) / 100}`)
      continue
    }
    if (key === 'method' || key === 'path' || key === 'status_code') continue
    bits.push(String(meta[key]))
    if (bits.length >= 3) break
  }
  if (bits.length) return bits.join(' · ')

  const extra = Object.entries(meta)
    .filter(([k, v]) => v != null && v !== '' && !k.startsWith('_'))
    .slice(0, 3)
    .map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`)
  return extra.length ? extra.join(' · ') : 'No extra detail recorded'
}

export function metadataEntries(log: ActivityLog): { key: string; value: string }[] {
  return Object.entries(activityMetadata(log)).map(([key, value]) => ({
    key,
    value: typeof value === 'string' ? value : JSON.stringify(value, null, 2)
  }))
}

export function formatMetadataJson(log: ActivityLog): string {
  try {
    return JSON.stringify(activityMetadata(log), null, 2)
  }
  catch {
    return '{}'
  }
}

export function compactUserAgent(ua?: string | null): string {
  if (!ua) return '—'
  const s = String(ua)
  if (/seed-script/i.test(s)) return 'Seed script'
  const browser
    = /Edg\//.exec(s)
      ? 'Edge'
      : /Chrome\//.exec(s)
        ? 'Chrome'
        : /Firefox\//.exec(s)
          ? 'Firefox'
          : /Safari\//.exec(s)
            ? 'Safari'
            : null
  const os
    = /Windows NT/.test(s)
      ? 'Windows'
      : /Mac OS X/.test(s)
        ? 'macOS'
        : /Android/.test(s)
          ? 'Android'
          : /iPhone|iPad/.test(s)
            ? 'iOS'
            : /Linux/.test(s)
              ? 'Linux'
              : null
  if (browser && os) return `${browser} · ${os}`
  if (browser) return browser
  if (os) return os
  return s.length > 48 ? `${s.slice(0, 45)}…` : s
}

export function matchActivityAction(query: string): string | undefined {
  const q = query.trim().toUpperCase().replace(/\s+/g, '_')
  if (!q) return undefined
  const exact = ACTIVITY_ACTIONS.find(a => a === q)
  if (exact) return exact
  const partial = ACTIVITY_ACTIONS.filter(a => a.includes(q))
  return partial.length === 1 ? partial[0] : undefined
}

export function activitySearchBlob(log: ActivityLog): string {
  const meta = formatMetadataJson(log)
  return [
    activityActionOf(log),
    log.entity_type,
    log.entity_id,
    log.user_id,
    log.ip_address,
    log.user_agent,
    log.status,
    log.description,
    meta
  ]
    .map(v => String(v || ''))
    .join(' ')
    .toLowerCase()
}
