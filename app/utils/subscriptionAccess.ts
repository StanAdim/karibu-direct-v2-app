import type { SubscriptionInvoice } from '~/types'
import { formatMoney } from '~/utils/money'

const ALLOWED_PREFIXES = [
  '/organizer/billing',
  '/organizer/settings',
  '/organizer/profile',
  '/organizer/organization',
  '/organizer/governance'
] as const

const OPERATIONAL_NAV_IDS = new Set([
  'overview',
  'events',
  'tickets',
  'booking-requests',
  'attendees',
  'analytics',
  'communications',
  'payouts',
  'payments',
  'exports',
  'team'
])

const STATUS_LABELS: Record<string, string> = {
  pending: 'Pending',
  trialing: 'Trial',
  active: 'Active',
  past_due: 'Past due',
  suspended: 'Suspended',
  cancelled: 'Cancelled',
  expired: 'Expired'
}

const UNPAID_INVOICE_STATUSES = new Set(['pending', 'failed'])

function matchesPrefix(path: string, prefix: string): boolean {
  return path === prefix || path.startsWith(`${prefix}/`)
}

/** Routes that stay available when operational access is suspended. */
export function isSubscriptionAllowedPath(path: string): boolean {
  return ALLOWED_PREFIXES.some(prefix => matchesPrefix(path, prefix))
}

export function isOperationalNavId(id: string): boolean {
  return OPERATIONAL_NAV_IDS.has(id)
}

export function subscriptionStatusLabel(status?: string | null): string {
  if (!status) return 'Inactive'
  return STATUS_LABELS[status] ?? status.replaceAll('_', ' ')
}

export function formatSubscriptionDate(value?: string | null): string | null {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  })
}

export function outstandingInvoices(invoices: SubscriptionInvoice[]): SubscriptionInvoice[] {
  return invoices.filter(invoice => UNPAID_INVOICE_STATUSES.has(invoice.status.toLowerCase()))
}

export function outstandingPaymentLabel(invoices: SubscriptionInvoice[]): string {
  const open = outstandingInvoices(invoices)
  if (!open.length) return 'No outstanding payment'
  const noun = open.length === 1 ? 'unpaid invoice' : 'unpaid invoices'
  const currencies = new Set(open.map(invoice => invoice.currency || 'TZS'))
  if (currencies.size !== 1) return `${open.length} ${noun}`
  const currency = open[0]?.currency || 'TZS'
  const total = open.reduce((sum, invoice) => sum + Number(invoice.total || 0), 0)
  return `${open.length} ${noun} · ${formatMoney(total, currency)}`
}
