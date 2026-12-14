<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppButton from '~/components/ui/AppButton.vue'
import BookingConfirmation from '~/components/attendee/events/BookingConfirmation.vue'
import ManualBookingRequest from '~/components/attendee/events/ManualBookingRequest.vue'
import {
  paymentPhaseFromOrder,
  useCheckout,
} from '~/composables/useCheckout'
import type { Ticket } from '~/types'
import { formatMoney } from '~/utils/money'
import { normalizeFetchError } from '~/utils/normalizeFetchError'

const props = withDefaults(defineProps<{
  orderId: string
  /** Opened over the event page. Expired checkout closes the dialog instead of leaving the page. */
  embedded?: boolean
}>(), {
  embedded: false
})

const emit = defineEmits<{
  paid: [tickets: Ticket[]]
  close: []
  /** The order reached a dead end (expired, cancelled, declined); nothing is left to resume. */
  ended: []
}>()

const notifications = useNotifications()
const { order, loading, error, fetchOrder, initiatePayment, completeStubPayment, reportPayment, cancelRequest } = useCheckout()
const registrationStore = useRegistrationStore()
const eventsStore = useEventsStore()

const paying = ref(false)
const reporting = ref(false)
const withdrawing = ref(false)
const verifyingTickets = ref(false)
const pollTimer = ref<ReturnType<typeof setInterval> | null>(null)
const paymentIdempotency = ref<string | null>(null)
const paidNotified = ref(false)

const expiresAt = computed(() => (order.value?.expires_at ? new Date(order.value.expires_at) : null))
const secondsLeft = ref<number | null>(null)
const phase = computed(() => paymentPhaseFromOrder(order.value))
/** Manual mode: the organiser confirms tickets after the attendee pays them directly. */
const isManual = computed(() => order.value?.payment_mode === 'manual')

const eventTitle = computed(() => {
  const ev = eventsStore.currentEvent
  if (ev && order.value?.event_id && String(ev.id) === String(order.value.event_id)) return ev.title
  return 'Your order'
})

const confirmedTickets = computed<Ticket[]>(() => {
  const eventId = order.value?.event_id
  if (!eventId || order.value?.status !== 'paid') return []
  const qty = (order.value.items ?? []).reduce((n, it) => n + it.quantity, 0)
  const typeIds = new Set((order.value.items ?? []).map(it => it.ticket_type_id))
  const matches = registrationStore.userTickets.filter((t) => {
    if (t.event_id !== eventId) return false
    if (t.status === 'cancelled' || t.status === 'expired') return false
    return typeIds.has(t.ticket_type_id)
  })
  return matches
    .slice()
    .sort((a, b) => new Date(b.purchased_at).getTime() - new Date(a.purchased_at).getTime())
    .slice(0, qty)
})

function tickTimer() {
  if (!expiresAt.value) {
    secondsLeft.value = null
    return
  }
  const s = Math.max(0, Math.floor((expiresAt.value.getTime() - Date.now()) / 1000))
  secondsLeft.value = s
}

function formatMmSs(total: number): string {
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

function formatLineMoney(amount: number, currency: string): string {
  return formatMoney(amount, currency || 'TZS')
}

const settlementCurrency = computed(() => order.value?.settlement_currency || order.value?.currency || 'TZS')
const displayCurrency = computed(() => order.value?.display_currency || settlementCurrency.value)
const showEstimate = computed(() => Boolean(order.value?.fx_is_estimate && displayCurrency.value !== settlementCurrency.value))

async function verifyIssuedTickets(): Promise<boolean> {
  if (!order.value || order.value.status !== 'paid') return false
  verifyingTickets.value = true
  try {
    await registrationStore.fetchUserRegistrations()
    const needed = (order.value.items ?? []).reduce((n, it) => n + it.quantity, 0)
    return confirmedTickets.value.length >= needed && needed > 0
  }
  catch {
    return false
  }
  finally {
    verifyingTickets.value = false
  }
}

let lastRefreshAt = 0

async function refresh() {
  lastRefreshAt = Date.now()
  const previousStatus = order.value?.status
  await fetchOrder(props.orderId)
  tickTimer()
  if (order.value?.event_id && eventsStore.currentEvent?.id !== order.value.event_id) {
    void eventsStore.fetchEvent(order.value.event_id)
  }
  if (order.value?.status === 'paid' && previousStatus !== 'paid' && previousStatus !== undefined) {
    notifications.success(isManual.value ? 'The organiser confirmed your booking.' : 'Payment confirmed. Issuing tickets…')
  }
  if (order.value?.status === 'paid') {
    await verifyIssuedTickets()
    if (confirmedTickets.value.length && !paidNotified.value) {
      paidNotified.value = true
      emit('paid', confirmedTickets.value)
    }
  }
}

async function onPay() {
  if (!props.orderId || order.value?.status !== 'pending') return
  paying.value = true
  try {
    if (!paymentIdempotency.value) {
      paymentIdempotency.value = globalThis.crypto?.randomUUID?.() ?? `pay_${Date.now()}`
    }
    await initiatePayment(props.orderId, 'stub', paymentIdempotency.value)
    await fetchOrder(props.orderId)
    try {
      await completeStubPayment(props.orderId)
    }
    catch {
      notifications.info('Payment started. Waiting for the provider to confirm…')
    }
    await refresh()
  }
  catch (e: unknown) {
    notifications.error(normalizeFetchError(e).message || 'Could not start payment')
    await fetchOrder(props.orderId)
  }
  finally {
    paying.value = false
  }
}

async function onReport(payload: { reference: string, method?: string, note?: string }) {
  reporting.value = true
  try {
    await reportPayment(props.orderId, payload)
    notifications.success('The organiser has been told you paid.')
  }
  catch (e: unknown) {
    notifications.error(normalizeFetchError(e).message || 'Could not send your payment details')
    await fetchOrder(props.orderId)
  }
  finally {
    reporting.value = false
  }
}

async function onWithdraw() {
  withdrawing.value = true
  try {
    await cancelRequest(props.orderId)
    notifications.info('Booking request withdrawn. Your seats were released.')
  }
  catch (e: unknown) {
    notifications.error(normalizeFetchError(e).message || 'Could not withdraw this request')
    await fetchOrder(props.orderId)
  }
  finally {
    withdrawing.value = false
  }
}

async function onRetry() {
  paymentIdempotency.value = globalThis.crypto?.randomUUID?.() ?? `pay_${Date.now()}`
  await onPay()
}

function startPolling() {
  stopPolling()
  pollTimer.value = setInterval(() => {
    if (phase.value === 'success' && confirmedTickets.value.length) {
      stopPolling()
      return
    }
    if (phase.value === 'expired' || phase.value === 'cancelled' || phase.value === 'declined') {
      stopPolling()
      return
    }
    // Manual requests wait on a person, so poll gently.
    if (isManual.value && Date.now() - lastRefreshAt < 15_000) return
    void refresh()
  }, 4000)
}

function stopPolling() {
  if (pollTimer.value) {
    clearInterval(pollTimer.value)
    pollTimer.value = null
  }
}

watch(() => props.orderId, () => {
  paymentIdempotency.value = null
  paidNotified.value = false
  void refresh()
}, { immediate: true })

watch(phase, (next) => {
  if (next === 'expired' || next === 'cancelled' || next === 'declined') emit('ended')
})

const countdownIv = ref<ReturnType<typeof setInterval> | null>(null)
onMounted(() => {
  startPolling()
  countdownIv.value = setInterval(tickTimer, 1000)
  tickTimer()
})

onBeforeUnmount(() => {
  stopPolling()
  if (countdownIv.value) clearInterval(countdownIv.value)
})

const statusLabel = computed(() => {
  switch (phase.value) {
    case 'pending':
      return 'Awaiting payment'
    case 'processing':
      return 'Payment processing'
    case 'success':
      return 'Paid'
    case 'failed':
      return 'Payment failed'
    case 'expired':
      return 'Reservation expired'
    case 'cancelled':
      return 'Cancelled'
    default:
      return order.value?.status || '—'
  }
})
</script>

<template>
  <div :class="embedded ? '' : 'max-w-lg mx-auto py-8 px-4'">
    <template v-if="!isManual">
      <h2 class="text-2xl font-bold text-slate-900 dark:text-white mb-2">
        Checkout
      </h2>
      <p class="text-sm text-slate-600 dark:text-slate-400 mb-6">
        Complete payment to confirm your seats. Inventory is held until the timer ends. Ticket status comes from the server, not this page.
      </p>
    </template>

    <div v-if="loading && !order" class="py-12 flex justify-center">
      <LoadingState text="Loading order…" />
    </div>
    <div v-else-if="error" class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200">
      {{ error }}
      <div class="mt-3">
        <AppButton color="neutral" size="sm" @click="refresh">
          Retry
        </AppButton>
      </div>
    </div>
    <ManualBookingRequest
      v-else-if="order && isManual"
      :order="order"
      :confirmed-tickets="confirmedTickets"
      :verifying-tickets="verifyingTickets"
      :embedded="embedded"
      :reporting="reporting"
      :withdrawing="withdrawing"
      @report="onReport"
      @withdraw="onWithdraw"
      @close="emit('close')"
    />
    <div v-else-if="order" class="space-y-6">
      <BookingConfirmation
        v-if="phase === 'success' && confirmedTickets.length"
        :tickets="confirmedTickets"
        title="Payment verified"
        subtitle="Your tickets were issued after the payment was confirmed by the server."
      />

      <div
        v-else-if="phase === 'success'"
        class="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/40 p-5"
      >
        <p class="font-semibold text-slate-900 dark:text-white">
          Payment received
        </p>
        <p class="text-sm text-slate-600 dark:text-slate-400 mt-1">
          {{ verifyingTickets ? 'Issuing tickets…' : 'Waiting for ticket issuance to finish. This page will update when the server confirms them.' }}
        </p>
      </div>

      <div class="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/40 p-5 shadow-sm">
        <p class="text-xs font-semibold uppercase tracking-wide text-slate-400">
          {{ eventTitle }}
        </p>
        <div class="flex justify-between text-sm text-slate-500 dark:text-slate-400 mt-2 mb-1">
          <span>Status</span>
          <span class="font-semibold text-slate-800 dark:text-slate-100">{{ statusLabel }}</span>
        </div>
        <div
          v-if="order.status === 'pending' && secondsLeft != null"
          class="mt-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 px-3 py-2 text-sm text-amber-900 dark:text-amber-100"
        >
          Reservation expires in <strong>{{ formatMmSs(secondsLeft) }}</strong>
        </div>
        <p
          v-else-if="phase === 'expired'"
          class="mt-3 rounded-lg bg-red-50 dark:bg-red-950/30 px-3 py-2 text-sm text-red-800 dark:text-red-200"
        >
          This reservation expired and the seats were released. Choose tickets again to start a new checkout.
        </p>
        <p
          v-else-if="phase === 'failed'"
          class="mt-3 rounded-lg bg-red-50 dark:bg-red-950/30 px-3 py-2 text-sm text-red-800 dark:text-red-200"
        >
          Payment did not go through. You can retry while the reservation is still active.
        </p>
        <div class="mt-4 space-y-2 border-t border-slate-100 dark:border-slate-800 pt-4">
          <div v-for="it in order.items" :key="it.id" class="flex justify-between text-sm">
            <span>{{ it.quantity }}× ticket</span>
            <span>{{ formatLineMoney(it.total, order.currency) }}</span>
          </div>
          <div class="flex justify-between text-sm text-slate-500">
            <span>Subtotal</span>
            <span>{{ formatLineMoney(order.subtotal, order.currency) }}</span>
          </div>
          <div class="flex justify-between text-sm text-slate-500">
            <span>Fees</span>
            <span>{{ formatLineMoney(order.fees, order.currency) }}</span>
          </div>
          <div class="flex justify-between font-semibold pt-2 border-t border-slate-100 dark:border-slate-800">
            <span>Payable ({{ settlementCurrency }})</span>
            <span>{{ formatLineMoney(order.total, settlementCurrency) }}</span>
          </div>
          <div
            v-if="showEstimate && order.display_total != null"
            class="flex justify-between text-sm text-slate-500 pt-1"
          >
            <span>Display estimate ({{ displayCurrency }})</span>
            <span>{{ formatLineMoney(order.display_total, displayCurrency) }}</span>
          </div>
          <p
            v-if="showEstimate"
            class="text-[11px] text-amber-700 dark:text-amber-400 leading-snug pt-1"
          >
            You are charged in {{ settlementCurrency }}. Converted amounts are estimates from the rate frozen at checkout.
          </p>
        </div>
      </div>

      <div v-if="order.status === 'pending'" class="flex flex-col gap-3">
        <AppButton
          color="primary"
          class="w-full"
          :loading="paying"
          @click="phase === 'failed' ? onRetry() : onPay()"
        >
          {{ paying ? 'Processing…' : (phase === 'failed' ? 'Retry payment' : (phase === 'processing' ? 'Waiting for confirmation…' : 'Pay now')) }}
        </AppButton>
        <p class="text-xs text-slate-500 dark:text-slate-400">
          Development checkout uses the stub provider, then asks the API to confirm capture. Live payments complete through the provider webhook — this view only polls order status.
        </p>
      </div>

      <div v-if="phase === 'expired' || phase === 'cancelled'" class="flex flex-col gap-2">
        <AppButton
          v-if="embedded"
          color="primary"
          @click="emit('close')"
        >
          Choose tickets again
        </AppButton>
        <template v-else>
          <AppButton
            v-if="order.event_id"
            color="primary"
            :to="`/attendee/events/${order.event_id}`"
          >
            Choose tickets again
          </AppButton>
          <AppButton color="neutral" to="/attendee/events">
            Browse events
          </AppButton>
        </template>
      </div>

      <div v-if="embedded && phase === 'success' && confirmedTickets.length" class="flex justify-end">
        <AppButton color="neutral" @click="emit('close')">
          Close
        </AppButton>
      </div>
    </div>
  </div>
</template>
