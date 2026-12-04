import type { Event } from '~/types'
import { isEventLive } from '~/types'
import { formatMoney } from '~/utils/money'

export type ExploreEventPrice = {
  kind: 'free' | 'paid' | 'mixed'
  label: string
}

function parseEventDate(dateString: string): Date | null {
  const d = new Date(dateString)
  return Number.isNaN(d.getTime()) ? null : d
}

export function formatExploreDateBadge(dateString: string): string {
  const d = parseEventDate(dateString)
  if (!d) return 'TBA'
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toUpperCase()
}

export function formatExploreWeekday(dateString: string): string {
  const d = parseEventDate(dateString)
  if (!d) return ''
  return d.toLocaleDateString('en-US', { weekday: 'short' })
}

export function formatExploreTime(dateString: string): string {
  const d = parseEventDate(dateString)
  if (!d) return ''
  return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })
}

export function formatExploreDateTimeLine(dateString: string): string {
  const d = parseEventDate(dateString)
  if (!d) return 'Date to be announced'
  const date = d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
  const time = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })
  return `${date} · ${time}`
}

function priceFromTicketTypes(event: Event): { min: number, max: number, currency: string } | null {
  const types = (event.ticket_types ?? []).filter(t => Number(t.price) >= 0)
  if (!types.length) return null
  return {
    min: Math.min(...types.map(t => Number(t.price))),
    max: Math.max(...types.map(t => Number(t.price))),
    currency: types[0]?.currency || event.ticket_currency || 'TZS',
  }
}

function priceFromListSummary(event: Event): { min: number, max: number, currency: string } | null {
  if (event.min_ticket_price == null || !Number.isFinite(Number(event.min_ticket_price))) {
    return null
  }
  const min = Number(event.min_ticket_price)
  const max = event.max_ticket_price != null && Number.isFinite(Number(event.max_ticket_price))
    ? Number(event.max_ticket_price)
    : min
  return {
    min,
    max,
    currency: event.ticket_currency || 'TZS',
  }
}

export function getExploreEventPrice(
  event: Event,
  formatFn: (amount: number, currency: string) => string = formatMoney,
): ExploreEventPrice {
  const range = priceFromTicketTypes(event) ?? priceFromListSummary(event)
  if (!range) return { kind: 'paid', label: 'See tickets' }
  const { min, max, currency: cur } = range
  if (min === 0 && max === 0) return { kind: 'free', label: 'Free' }
  if (min === 0 && max > 0) return { kind: 'mixed', label: 'From free' }
  if (min === max) return { kind: 'paid', label: formatFn(min, cur) }
  return { kind: 'paid', label: `From ${formatFn(min, cur)}` }
}

export function ticketAvailabilitySummary(ev: Event): string {
  const types = ev.ticket_types ?? []
  if (!types.length) return 'See details'

  const countable = types.filter(t => t.status !== 'hidden' && t.status !== 'expired')
  if (!countable.length) return 'Unavailable'

  let remaining = 0
  let anyOpen = false
  for (const t of countable) {
    const sold = t.sold_count || 0
    const reserved = t.reserved_count || 0
    const rem = Math.max(0, t.quantity - sold - reserved)
    remaining += rem
    if (t.status === 'available' && rem > 0) anyOpen = true
  }

  if (!anyOpen || remaining <= 0) return 'Sold out'
  if (remaining <= 20) return `${remaining} left`
  return 'Available'
}

export function getExploreLocationLine(event: Event): string {
  const v = event.venue
  if (!v) return 'Location TBA'
  if (v.type === 'virtual') return 'Online'
  const line = [v.name, v.city].filter(Boolean).join(', ')
  return line || 'Location TBA'
}

export function exploreCategoryLabels(ev: Event): string[] {
  const out: string[] = []
  for (const c of ev.categories ?? []) {
    if (typeof c === 'string') out.push(c)
    else if (c && typeof c === 'object' && 'name' in c && typeof (c as { name?: unknown }).name === 'string') {
      out.push((c as { name: string }).name)
    }
  }
  return out
}

export function exploreOrganizerName(ev: Event): string {
  const o = ev.organizer
  if (!o) return ev.organizer_name || 'Organizer'
  const n = [o.first_name, o.last_name].filter(Boolean).join(' ').trim()
  return n || o.email || 'Organizer'
}

export function exploreLiveState(event: Event): boolean {
  return isEventLive(event)
}
