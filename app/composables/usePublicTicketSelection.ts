import { computed, reactive, ref, watch, type Ref, type UnwrapNestedRefs } from 'vue'
import type { TicketType } from '~/types'
import {
  cartHasFreeAndPaid,
  expandTicketLines,
  filterPurchasableTicketTypes,
  maxSelectableForTicket,
  subtotalPaidOnly,
  totalQuantity,
} from '~/composables/useAttendeeEventBooking'
import { loadBookingSession, saveBookingSession } from '~/composables/useBookingSession'
import { loginUrlWithRedirect } from '~/utils/authRedirect'

/**
 * Ticket selection for the public event page. The selection is written to the same
 * booking-session slot the attendee booking page restores from, so "Continue" lands the
 * user on checkout with their tickets already chosen (also after sign in / sign up).
 */
export function usePublicTicketSelection(
  eventId: Ref<string | undefined>,
  ticketTypes: Ref<TicketType[]>,
) {
  const { isAuthenticated } = useAuth()
  const notifications = useNotifications()

  const quantities = reactive<Record<string, number>>({})
  const savedPendingOrderId = ref<string | null>(null)
  const continuing = ref(false)

  const purchasable = computed(() =>
    filterPurchasableTicketTypes(ticketTypes.value, new Date()),
  )

  function isPurchasable(id: string): boolean {
    return purchasable.value.some(t => t.id === id)
  }

  const lines = computed(() =>
    expandTicketLines(purchasable.value, quantities).filter(l => l.quantity > 0),
  )
  const typesById = computed(() => new Map(ticketTypes.value.map(t => [t.id, t])))
  const totalTickets = computed(() => totalQuantity(lines.value))
  const paidSubtotal = computed(() => subtotalPaidOnly(lines.value, typesById.value))
  const mixedCart = computed(() => cartHasFreeAndPaid(lines.value, typesById.value).hasMixed)
  const isFreeOnly = computed(() => totalTickets.value > 0 && paidSubtotal.value <= 0)

  function maxFor(t: TicketType): number {
    return isPurchasable(t.id) ? maxSelectableForTicket(t) : 0
  }

  function setQuantity(id: string, value: number): void {
    const tt = typesById.value.get(id)
    if (!tt) return
    quantities[id] = Math.max(0, Math.min(Math.floor(value) || 0, maxFor(tt)))
  }

  function clear(): void {
    for (const k of Object.keys(quantities)) quantities[k] = 0
  }

  /** Restore a previous selection (e.g. user pressed Back from the booking page). */
  function restore(): void {
    const id = eventId.value
    if (!id) return
    const saved = loadBookingSession(id)
    savedPendingOrderId.value = saved?.pending_order_id ?? null
    if (!saved) return
    for (const [ticketId, qty] of Object.entries(saved.quantities)) {
      if (typeof qty === 'number' && qty > 0 && typesById.value.has(ticketId)) {
        setQuantity(ticketId, qty)
      }
    }
  }

  function sameAsSaved(saved: ReturnType<typeof loadBookingSession>): boolean {
    if (!saved) return false
    const a = Object.fromEntries(lines.value.map(l => [l.ticket_type_id, l.quantity]))
    const b = Object.fromEntries(
      Object.entries(saved.quantities).filter(([, q]) => typeof q === 'number' && q > 0),
    )
    const keys = new Set([...Object.keys(a), ...Object.keys(b)])
    for (const k of keys) {
      if ((a[k] ?? 0) !== (b[k] ?? 0)) return false
    }
    return true
  }

  /** True when the user still has an unchanged cart with an open reservation. */
  const canResume = computed(() =>
    Boolean(savedPendingOrderId.value) && sameAsSaved(eventId.value ? loadBookingSession(eventId.value) : null),
  )

  // Drop quantities for ticket types that stopped being purchasable or no longer exist.
  watch(
    () => ticketTypes.value.map(t => `${t.id}:${maxFor(t)}`).join('|'),
    () => {
      for (const t of ticketTypes.value) {
        const max = maxFor(t)
        const current = quantities[t.id] ?? 0
        if (current > max) quantities[t.id] = max
        else if (quantities[t.id] === undefined) quantities[t.id] = 0
      }
    },
    { immediate: true },
  )

  const bookingPath = computed(() => (eventId.value ? `/attendee/events/${eventId.value}` : ''))

  function persist(): void {
    const id = eventId.value
    if (!id) return
    const saved = loadBookingSession(id)
    const unchanged = sameAsSaved(saved)
    saveBookingSession(id, {
      quantities: Object.fromEntries(lines.value.map(l => [l.ticket_type_id, l.quantity])),
      // A changed cart is a new order: don't reuse old attendee rows, idempotency key or reservation.
      attendees: unchanged ? (saved?.attendees ?? []) : [],
      idempotency_key: unchanged ? (saved?.idempotency_key ?? null) : null,
      pending_order_id: unchanged ? (saved?.pending_order_id ?? null) : null,
    })
  }

  const signInUrl = computed(() => (bookingPath.value ? loginUrlWithRedirect(bookingPath.value) : '/auth/login'))
  const signUpUrl = computed(() =>
    bookingPath.value
      ? `/auth/create-account?redirect=${encodeURIComponent(bookingPath.value)}`
      : '/auth/create-account',
  )

  /** Save the selection and move on to the booking page (via sign in when needed). */
  async function continueToBooking(): Promise<void> {
    if (!bookingPath.value || continuing.value) return
    if (totalTickets.value === 0) {
      notifications.error('Select at least one ticket')
      return
    }
    continuing.value = true
    try {
      persist()
      await navigateTo(isAuthenticated.value ? bookingPath.value : signInUrl.value)
    }
    finally {
      continuing.value = false
    }
  }

  const ctaLabel = computed(() => {
    if (totalTickets.value === 0) return 'Select tickets'
    if (!isAuthenticated.value) return isFreeOnly.value ? 'Sign in to register' : 'Sign in to continue'
    return isFreeOnly.value ? 'Continue to register' : 'Continue to checkout'
  })

  return {
    ctaLabel,
    quantities,
    lines,
    typesById,
    totalTickets,
    paidSubtotal,
    mixedCart,
    isFreeOnly,
    canResume,
    continuing,
    bookingPath,
    signInUrl,
    signUpUrl,
    isAuthenticated,
    isPurchasable,
    maxFor,
    setQuantity,
    clear,
    restore,
    continueToBooking,
  }
}

export type PublicTicketSelection = UnwrapNestedRefs<ReturnType<typeof usePublicTicketSelection>>
