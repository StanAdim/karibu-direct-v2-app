import type {
  MoneyByCurrency,
  OrganiserAction,
  OrganiserHealthLevel,
  OrganiserLifecycle
} from '~/types/platformOrganiser'
import { formatMoney } from '~/utils/money'

export interface LifecycleMeta {
  label: string
  description: string
  badge: string
  dot: string
  icon: string
}

export const LIFECYCLE_ORDER: OrganiserLifecycle[] = [
  'invited',
  'pending_verification',
  'pending_approval',
  'active',
  'suspended',
  'rejected',
  'deactivated',
  'archived'
]

export const LIFECYCLE_META: Record<OrganiserLifecycle, LifecycleMeta> = {
  invited: {
    label: 'Invited',
    description: 'Invitation sent, owner has not signed in yet',
    badge: 'bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300',
    dot: 'bg-violet-500',
    icon: 'i-lucide-mail'
  },
  pending_verification: {
    label: 'Pending verification',
    description: 'Organisation details are waiting to be verified',
    badge: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
    dot: 'bg-amber-500',
    icon: 'i-lucide-shield-check'
  },
  pending_approval: {
    label: 'Pending approval',
    description: 'Verified and awaiting an approval decision',
    badge: 'bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300',
    dot: 'bg-sky-500',
    icon: 'i-lucide-clipboard-list'
  },
  active: {
    label: 'Active',
    description: 'Approved and operating normally',
    badge: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
    dot: 'bg-emerald-500',
    icon: 'i-lucide-check-circle'
  },
  suspended: {
    label: 'Suspended',
    description: 'Workspace access is temporarily blocked',
    badge: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
    dot: 'bg-red-500',
    icon: 'i-lucide-ban'
  },
  rejected: {
    label: 'Rejected',
    description: 'Application was declined',
    badge: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300',
    dot: 'bg-rose-500',
    icon: 'i-lucide-x-circle'
  },
  deactivated: {
    label: 'Deactivated',
    description: 'Account is closed to new activity',
    badge: 'bg-slate-200 text-slate-700 dark:bg-slate-700/60 dark:text-slate-200',
    dot: 'bg-slate-500',
    icon: 'i-lucide-power'
  },
  archived: {
    label: 'Archived',
    description: 'Retained for history only',
    badge: 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400',
    dot: 'bg-slate-400',
    icon: 'i-lucide-database'
  }
}

export function lifecycleMeta(value: string | null | undefined): LifecycleMeta {
  return LIFECYCLE_META[value as OrganiserLifecycle] ?? {
    label: value ? humanize(value) : 'Unknown',
    description: '',
    badge: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
    dot: 'bg-slate-400',
    icon: 'i-lucide-info'
  }
}

export const HEALTH_META: Record<OrganiserHealthLevel, { label: string, badge: string, bar: string }> = {
  healthy: {
    label: 'Healthy',
    badge: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
    bar: 'bg-emerald-500'
  },
  attention: {
    label: 'Needs attention',
    badge: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
    bar: 'bg-amber-500'
  },
  at_risk: {
    label: 'At risk',
    badge: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
    bar: 'bg-red-500'
  },
  inactive: {
    label: 'Inactive',
    badge: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
    bar: 'bg-slate-400'
  }
}

export const MIN_REASON_LENGTH = 8

export type ActionTone = 'primary' | 'success' | 'danger' | 'neutral'

export interface OrganiserActionMeta {
  key: OrganiserAction
  label: string
  /** Path segment on the API (dashes, not underscores). */
  path: string
  icon: string
  tone: ActionTone
  description: string
  reasonRequired: boolean
  confirmLabel: string
  /** Offered as a bulk action. */
  bulk: boolean
}

export const ACTION_META: Record<OrganiserAction, OrganiserActionMeta> = {
  verify: {
    key: 'verify',
    label: 'Verify organisation',
    path: 'verify',
    icon: 'i-lucide-shield-check',
    tone: 'primary',
    description: 'Confirm the organisation details and documents have been checked.',
    reasonRequired: false,
    confirmLabel: 'Mark as verified',
    bulk: true
  },
  approve: {
    key: 'approve',
    label: 'Approve',
    path: 'approve',
    icon: 'i-lucide-badge-check',
    tone: 'success',
    description: 'Approve the application and open the organiser workspace.',
    reasonRequired: false,
    confirmLabel: 'Approve organiser',
    bulk: true
  },
  reject: {
    key: 'reject',
    label: 'Reject',
    path: 'reject',
    icon: 'i-lucide-x-circle',
    tone: 'danger',
    description: 'Decline the application. The organiser is told the reason you give.',
    reasonRequired: true,
    confirmLabel: 'Reject application',
    bulk: true
  },
  request_changes: {
    key: 'request_changes',
    label: 'Request changes',
    path: 'request-changes',
    icon: 'i-lucide-pencil',
    tone: 'neutral',
    description: 'Send the application back so the organiser can correct it.',
    reasonRequired: true,
    confirmLabel: 'Request changes',
    bulk: false
  },
  suspend: {
    key: 'suspend',
    label: 'Suspend',
    path: 'suspend',
    icon: 'i-lucide-ban',
    tone: 'danger',
    description: 'Block workspace access immediately. Historical records are kept.',
    reasonRequired: true,
    confirmLabel: 'Suspend organiser',
    bulk: true
  },
  reinstate: {
    key: 'reinstate',
    label: 'Reinstate',
    path: 'reinstate',
    icon: 'i-lucide-rotate-ccw',
    tone: 'success',
    description: 'Lift the suspension and restore workspace access.',
    reasonRequired: true,
    confirmLabel: 'Reinstate organiser',
    bulk: true
  },
  deactivate: {
    key: 'deactivate',
    label: 'Deactivate',
    path: 'deactivate',
    icon: 'i-lucide-power',
    tone: 'danger',
    description: 'Close the account to new activity. It can be reactivated later.',
    reasonRequired: true,
    confirmLabel: 'Deactivate account',
    bulk: true
  },
  reactivate: {
    key: 'reactivate',
    label: 'Reactivate',
    path: 'reactivate',
    icon: 'i-lucide-refresh-cw',
    tone: 'success',
    description: 'Bring a deactivated account back to active use.',
    reasonRequired: true,
    confirmLabel: 'Reactivate account',
    bulk: true
  },
  archive: {
    key: 'archive',
    label: 'Archive',
    path: 'archive',
    icon: 'i-lucide-database',
    tone: 'neutral',
    description: 'Hide from the default directory while retaining all historical records.',
    reasonRequired: true,
    confirmLabel: 'Archive account',
    bulk: true
  },
  restore: {
    key: 'restore',
    label: 'Restore from archive',
    path: 'restore',
    icon: 'i-lucide-history',
    tone: 'neutral',
    description: 'Return an archived account to the deactivated state.',
    reasonRequired: true,
    confirmLabel: 'Restore account',
    bulk: true
  }
}

export const ACTION_ORDER: OrganiserAction[] = [
  'verify',
  'approve',
  'request_changes',
  'reject',
  'suspend',
  'reinstate',
  'deactivate',
  'reactivate',
  'archive',
  'restore'
]

export const RESTRICTION_LABELS: Record<string, { label: string, description: string }> = {
  create_events: { label: 'Create events', description: 'Block creating new events' },
  publish_events: { label: 'Publish events', description: 'Block publishing events' },
  invite_team: { label: 'Invite team members', description: 'Block new team invitations' },
  export_data: { label: 'Export data', description: 'Block data exports from the workspace' }
}

export const NOTE_KIND_LABELS: Record<string, string> = {
  note: 'Note',
  support_issue: 'Support issue',
  call: 'Call log',
  email: 'Email log',
  meeting: 'Meeting'
}

export const PRIORITY_BADGE: Record<string, string> = {
  low: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  normal: 'bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300',
  high: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
  urgent: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'
}

export const ACTIVITY_CATEGORIES: Array<{ value: string, label: string, icon: string }> = [
  { value: '', label: 'All activity', icon: 'i-lucide-activity' },
  { value: 'lifecycle', label: 'Lifecycle', icon: 'i-lucide-refresh-cw' },
  { value: 'profile', label: 'Profile', icon: 'i-lucide-building' },
  { value: 'users', label: 'Users', icon: 'i-lucide-users' },
  { value: 'security', label: 'Security', icon: 'i-lucide-shield' },
  { value: 'subscription', label: 'Subscription', icon: 'i-lucide-credit-card' },
  { value: 'support', label: 'Support', icon: 'i-lucide-life-buoy' },
  { value: 'communication', label: 'Communication', icon: 'i-lucide-send' },
  { value: 'access', label: 'Sign-ins', icon: 'i-lucide-log-in' },
  { value: 'events', label: 'Events', icon: 'i-lucide-calendar' }
]

export function categoryIcon(category: string): string {
  return ACTIVITY_CATEGORIES.find(c => c.value === category)?.icon ?? 'i-lucide-activity'
}

export function humanize(value: string | null | undefined): string {
  if (!value) return ''
  const text = value.replace(/[._-]+/g, ' ').trim().toLowerCase()
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function formatDate(value: string | null | undefined, withTime = false): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString(undefined, withTime
    ? { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }
    : { year: 'numeric', month: 'short', day: 'numeric' })
}

export function formatRelative(value: string | null | undefined, now = Date.now()): string {
  if (!value) return 'Never'
  const time = new Date(value).getTime()
  if (Number.isNaN(time)) return '—'
  const diff = Math.round((time - now) / 1000)
  const abs = Math.abs(diff)
  const units: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ['year', 31536000],
    ['month', 2592000],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60]
  ]
  const formatter = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })
  for (const [unit, seconds] of units) {
    if (abs >= seconds) return formatter.format(Math.round(diff / seconds), unit)
  }
  return 'just now'
}

export function formatNumber(value: number | null | undefined): string {
  return (value ?? 0).toLocaleString()
}

export function formatPercent(value: number | null | undefined): string {
  return value == null ? '—' : `${value}%`
}

export function formatRevenue(revenue: MoneyByCurrency | null | undefined): string {
  const entries = Object.entries(revenue ?? {}).filter(([, amount]) => amount)
  if (!entries.length) return '—'
  return entries.map(([currency, amount]) => formatMoney(Number(amount), currency)).join(' · ')
}

export function isoDay(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/** Build a query string, repeating array values (`lifecycle=a&lifecycle=b`). */
export function buildQuery(params: Record<string, string | number | boolean | null | undefined | Array<string | number>>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue
    if (Array.isArray(value)) {
      for (const item of value) search.append(key, String(item))
    }
    else {
      search.append(key, String(value))
    }
  }
  const text = search.toString()
  return text ? `?${text}` : ''
}

/** Lifecycle states each action may start from (mirrors the API's transition rules). */
export const ACTION_SOURCES: Record<OrganiserAction, OrganiserLifecycle[]> = {
  verify: ['pending_verification', 'invited', 'active', 'suspended'],
  approve: ['pending_verification', 'pending_approval', 'invited', 'rejected'],
  reject: ['pending_verification', 'pending_approval', 'invited'],
  request_changes: ['pending_verification', 'pending_approval'],
  suspend: ['active', 'invited'],
  reinstate: ['suspended'],
  deactivate: ['active', 'suspended', 'invited'],
  reactivate: ['deactivated'],
  archive: ['deactivated', 'rejected'],
  restore: ['archived']
}

export function actionsFor(lifecycle: OrganiserLifecycle): OrganiserAction[] {
  return ACTION_ORDER.filter(action => ACTION_SOURCES[action].includes(lifecycle))
}
