<script setup lang="ts">
/**
 * Attendee view of a manual booking request (no payment provider yet).
 * Request sent -> pay the organiser -> organiser confirms -> ticket issued.
 * Status always comes from the server; this component only renders it.
 */
import { computed, reactive, ref, watch } from 'vue'
import AppButton from '~/components/ui/AppButton.vue'
import ConfirmModal from '~/components/common/ConfirmModal.vue'
import BookingConfirmation from '~/components/attendee/events/BookingConfirmation.vue'
import { paymentPhaseFromOrder } from '~/composables/useCheckout'
import type { CheckoutOrderPayload } from '~/composables/useCheckout'
import type { Ticket } from '~/types'
import { formatMoney } from '~/utils/money'

const props = withDefaults(defineProps<{
  order: CheckoutOrderPayload
  confirmedTickets?: Ticket[]
  verifyingTickets?: boolean
  embedded?: boolean
  reporting?: boolean
  withdrawing?: boolean
}>(), {
  confirmedTickets: () => [],
  verifyingTickets: false,
  embedded: false,
  reporting: false,
  withdrawing: false
})

const emit = defineEmits<{
  report: [payload: { reference: string, method?: string, note?: string }]
  withdraw: []
  close: []
}>()

const notifications = useNotifications()

const PAYMENT_METHODS = [
  'M-Pesa',
  'Tigo Pesa',
  'Airtel Money',
  'HaloPesa',
  'Bank transfer',
  'Cash',
  'Other'
]

const phase = computed(() => paymentPhaseFromOrder(props.order))
const manual = computed(() => props.order.manual ?? null)
const reference = computed(() => manual.value?.reference || props.order.reference || '')
const report = computed(() => manual.value?.payment_report ?? null)
const decision = computed(() => manual.value?.decision ?? null)
const organizer = computed(() => manual.value?.organizer ?? null)
const eventTitle = computed(() => props.order.event_title || 'Your booking')
const currency = computed(() => props.order.settlement_currency || props.order.currency || 'TZS')

const isOpen = computed(() => phase.value === 'requested')
const ticketCount = computed(() => (props.order.items ?? []).reduce((n, it) => n + it.quantity, 0))

const heldUntil = computed(() => (props.order.expires_at ? new Date(props.order.expires_at) : null))
const heldUntilLabel = computed(() => {
  const d = heldUntil.value
  if (!d || Number.isNaN(d.getTime())) return ''
  return d.toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
})
const daysLeft = computed(() => {
  const d = heldUntil.value
  if (!d) return null
  const ms = d.getTime() - Date.now()
  if (ms <= 0) return 0
  return Math.ceil(ms / 86_400_000)
})

type StepState = 'done' | 'current' | 'upcoming' | 'failed'

const steps = computed<{ id: string, label: string, hint: string, state: StepState }[]>(() => {
  const p = phase.value
  const reported = Boolean(report.value)
  const labels = [
    { id: 'sent', label: 'Request sent', hint: 'Your seats are held' },
    { id: 'pay', label: 'Pay the organiser', hint: reported ? 'Payment reported' : 'Use the details below' },
    { id: 'confirm', label: 'Organiser confirms', hint: 'They verify your payment' },
    { id: 'ticket', label: 'Ticket issued', hint: 'QR pass in My Tickets' }
  ]
  let states: StepState[]
  if (p === 'success') {
    states = ['done', 'done', 'done', props.confirmedTickets.length ? 'done' : 'current']
  }
  else if (p === 'requested') {
    states = reported ? ['done', 'done', 'current', 'upcoming'] : ['done', 'current', 'upcoming', 'upcoming']
  }
  else {
    // declined / cancelled / expired: the step that was waiting is the one that failed.
    const failedAt = reported ? 2 : 1
    states = labels.map((_, i) => (i < failedAt ? 'done' : i === failedAt ? 'failed' : 'upcoming')) as StepState[]
  }
  return labels.map((l, i) => ({ ...l, state: states[i]! }))
})

const headline = computed(() => {
  switch (phase.value) {
    case 'requested':
      return report.value ? 'Waiting for the organiser to confirm' : 'Request received. Complete your payment'
    case 'success':
      return props.confirmedTickets.length ? 'Booking confirmed' : 'Booking confirmed. Issuing your tickets'
    case 'declined':
      return 'The organiser could not confirm this booking'
    case 'cancelled':
      return 'Booking request withdrawn'
    case 'expired':
      return 'This booking request expired'
    default:
      return 'Booking request'
  }
})

const subline = computed(() => {
  switch (phase.value) {
    case 'requested':
      return report.value
        ? 'Thanks. The organiser has been told you paid and will confirm shortly. You will be notified here and by email, and your ticket appears in My Tickets.'
        : 'Pay the organiser using the details below, then tell them you have paid. Your ticket is issued as soon as they confirm your payment.'
    case 'success':
      return 'The organiser confirmed your payment.'
    case 'declined':
      return 'Your seats were released. You can contact the organiser or start a new request.'
    case 'cancelled':
      return 'Your seats were released.'
    case 'expired':
      return 'The organiser did not confirm in time, so your seats were released. If you already paid, contact the organiser with your payment reference.'
    default:
      return ''
  }
})

const statusPill = computed(() => {
  switch (phase.value) {
    case 'requested':
      return report.value
        ? { label: 'Awaiting confirmation', cls: 'bg-sky-100 text-sky-800 dark:bg-sky-950/50 dark:text-sky-200' }
        : { label: 'Awaiting payment', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200' }
    case 'success':
      return { label: 'Confirmed', cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200' }
    case 'declined':
      return { label: 'Declined', cls: 'bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-200' }
    case 'cancelled':
      return { label: 'Withdrawn', cls: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200' }
    case 'expired':
      return { label: 'Expired', cls: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200' }
    default:
      return { label: props.order.status, cls: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200' }
  }
})

// --- "I have paid" form -------------------------------------------------------------------
const form = reactive({ reference: '', method: '', note: '' })
const formError = ref('')
const editingReport = ref(false)

function fillFromReport() {
  form.reference = report.value?.reference ?? ''
  form.method = report.value?.method ?? ''
  form.note = report.value?.note ?? ''
}
watch(report, () => {
  fillFromReport()
  editingReport.value = false
}, { immediate: true })

const showReportForm = computed(() => isOpen.value && (!report.value || editingReport.value))

function submitReport() {
  const paymentRef = form.reference.trim()
  if (paymentRef.length < 3) {
    formError.value = 'Enter the transaction reference from your payment receipt or SMS.'
    return
  }
  formError.value = ''
  emit('report', {
    reference: paymentRef,
    method: form.method || undefined,
    note: form.note.trim() || undefined
  })
}

async function copy(value: string, label: string) {
  try {
    await navigator.clipboard.writeText(value)
    notifications.success(`${label} copied`)
  }
  catch {
    notifications.error(`Could not copy ${label.toLowerCase()}`)
  }
}

const withdrawOpen = ref(false)
function confirmWithdraw() {
  withdrawOpen.value = false
  emit('withdraw')
}

function formatWhen(iso?: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
}
</script>

<template>
  <div class="space-y-5">
    <header class="space-y-1.5 pr-8">
      <div class="flex flex-wrap items-center gap-2">
        <h2 class="text-2xl font-bold text-slate-900 dark:text-white">
          Booking request
        </h2>
        <span :class="['rounded-full px-2.5 py-0.5 text-xs font-bold', statusPill.cls]">
          {{ statusPill.label }}
        </span>
      </div>
      <p class="text-sm font-semibold text-slate-800 dark:text-slate-100">
        {{ headline }}
      </p>
      <p class="text-sm text-slate-600 dark:text-slate-400">
        {{ subline }}
      </p>
    </header>

    <!-- Progress -->
    <ol class="grid grid-cols-4 gap-1" aria-label="Booking progress">
      <li
        v-for="(step, i) in steps"
        :key="step.id"
        class="relative flex flex-col items-center text-center"
        :aria-current="step.state === 'current' ? 'step' : undefined"
      >
        <span
          v-if="i > 0"
          :class="[
            'absolute right-1/2 top-3.5 h-0.5 w-full -translate-y-1/2',
            step.state === 'upcoming' ? 'bg-slate-200 dark:bg-slate-700' : step.state === 'failed' ? 'bg-rose-300 dark:bg-rose-800' : 'bg-emerald-400 dark:bg-emerald-600'
          ]"
          aria-hidden="true"
        />
        <span
          :class="[
            'relative z-10 flex size-7 items-center justify-center rounded-full border-2 text-xs font-bold',
            step.state === 'done' && 'border-emerald-500 bg-emerald-500 text-white',
            step.state === 'current' && 'border-primary-500 bg-white text-primary-600 ring-4 ring-primary-500/15 dark:bg-slate-900',
            step.state === 'upcoming' && 'border-slate-200 bg-white text-slate-400 dark:border-slate-700 dark:bg-slate-900',
            step.state === 'failed' && 'border-rose-500 bg-rose-500 text-white'
          ]"
        >
          <AppLucideIcon v-if="step.state === 'done'" name="i-lucide-check" class="size-3.5" />
          <AppLucideIcon v-else-if="step.state === 'failed'" name="i-lucide-x" class="size-3.5" />
          <template v-else>{{ i + 1 }}</template>
        </span>
        <span class="mt-1.5 text-[11px] font-semibold leading-tight text-slate-800 dark:text-slate-100">
          {{ step.label }}
        </span>
        <span class="mt-0.5 hidden text-[10px] leading-tight text-slate-500 sm:block dark:text-slate-400">
          {{ step.hint }}
        </span>
      </li>
    </ol>

    <!-- Tickets once confirmed -->
    <BookingConfirmation
      v-if="phase === 'success' && confirmedTickets.length"
      :tickets="confirmedTickets"
      title="Your tickets are ready"
      subtitle="Issued after the organiser confirmed your payment."
    />
    <p
      v-else-if="phase === 'success'"
      class="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-400"
    >
      {{ verifyingTickets ? 'Issuing tickets…' : 'Your tickets will appear here in a moment. You can also find them in My Tickets.' }}
    </p>

    <!-- Decision note from the organiser -->
    <div
      v-if="phase === 'declined' || (decision && decision.note && phase !== 'success')"
      class="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-100"
    >
      <p class="font-semibold">
        Message from the organiser
      </p>
      <p class="mt-0.5 whitespace-pre-line">
        {{ decision?.note || 'No reason was given. Contact the organiser if you have questions.' }}
      </p>
    </div>

    <!-- Request summary -->
    <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900/40">
      <div class="flex items-start justify-between gap-3">
        <div class="min-w-0">
          <p class="text-xs font-semibold uppercase tracking-wide text-slate-400">
            {{ eventTitle }}
          </p>
          <p class="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
            {{ ticketCount }} ticket{{ ticketCount === 1 ? '' : 's' }}
            <template v-if="order.created_at"> · requested {{ formatWhen(order.created_at) }}</template>
          </p>
        </div>
        <button
          v-if="reference"
          type="button"
          class="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs font-bold text-slate-800 transition-colors hover:border-primary-500/50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          :aria-label="`Copy booking reference ${reference}`"
          @click="copy(reference, 'Reference')"
        >
          {{ reference }}
          <AppLucideIcon name="i-lucide-copy" class="size-3.5 text-slate-400" />
        </button>
      </div>

      <div class="mt-4 space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800">
        <div v-for="it in order.items" :key="it.id" class="flex justify-between text-sm">
          <span>{{ it.quantity }}× {{ it.ticket_type_name || 'ticket' }}</span>
          <span>{{ formatMoney(it.total, order.currency) }}</span>
        </div>
        <div v-if="order.fees > 0" class="flex justify-between text-sm text-slate-500">
          <span>Subtotal</span>
          <span>{{ formatMoney(order.subtotal, order.currency) }}</span>
        </div>
        <div v-if="order.fees > 0" class="flex justify-between text-sm text-slate-500">
          <span>Fees</span>
          <span>{{ formatMoney(order.fees, order.currency) }}</span>
        </div>
        <div class="flex justify-between border-t border-slate-100 pt-2 font-semibold dark:border-slate-800">
          <span>{{ phase === 'success' ? 'Total paid' : 'Amount to pay' }} ({{ currency }})</span>
          <span>{{ formatMoney(order.total, currency) }}</span>
        </div>
      </div>

      <p
        v-if="isOpen && heldUntilLabel"
        class="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-100"
      >
        Seats are held until <strong>{{ heldUntilLabel }}</strong>
        <template v-if="daysLeft != null"> ({{ daysLeft }} day{{ daysLeft === 1 ? '' : 's' }} left)</template>.
        Unconfirmed requests are released automatically.
      </p>
    </section>

    <!-- How to pay -->
    <section
      v-if="isOpen"
      class="rounded-2xl border border-primary-500/25 bg-primary-500/5 p-5 space-y-3"
    >
      <div class="flex items-center gap-2">
        <AppLucideIcon name="i-lucide-wallet" class="size-4 text-primary-600 dark:text-primary-400" />
        <h3 class="text-sm font-bold text-slate-900 dark:text-white">
          How to pay
        </h3>
      </div>

      <ol class="space-y-2 text-sm text-slate-700 dark:text-slate-300">
        <li class="flex gap-2">
          <span class="font-bold text-primary-600 dark:text-primary-400">1.</span>
          <span>
            Send <strong>{{ formatMoney(order.total, currency) }}</strong> to the organiser using their details
            <template v-if="!manual?.payment_instructions"> (they will share them with you, see contact below)</template>.
          </span>
        </li>
        <li class="flex gap-2">
          <span class="font-bold text-primary-600 dark:text-primary-400">2.</span>
          <span>
            Put <button type="button" class="font-mono font-bold underline decoration-dotted" @click="copy(reference, 'Reference')">{{ reference }}</button>
            in the payment note or reference field so they can match it.
          </span>
        </li>
        <li class="flex gap-2">
          <span class="font-bold text-primary-600 dark:text-primary-400">3.</span>
          <span>Come back and tell the organiser you have paid. Keep your receipt or SMS.</span>
        </li>
      </ol>

      <div
        v-if="manual?.payment_instructions"
        class="rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-900"
      >
        <div class="flex items-center justify-between gap-2">
          <p class="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Organiser payment details
          </p>
          <button
            type="button"
            class="text-xs font-semibold text-primary-600 hover:underline dark:text-primary-400"
            @click="copy(manual.payment_instructions!, 'Payment details')"
          >
            Copy
          </button>
        </div>
        <p class="mt-1 whitespace-pre-line text-sm text-slate-900 dark:text-slate-100">
          {{ manual.payment_instructions }}
        </p>
      </div>
      <div
        v-else
        class="rounded-xl border border-dashed border-slate-300 bg-white/70 px-4 py-3 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-400"
      >
        The organiser has not published payment details for this event yet. They have been notified of your request and will contact you.
      </div>

      <div v-if="organizer" class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
        <span class="font-semibold text-slate-800 dark:text-slate-200">Organiser: {{ organizer.name }}</span>
        <a v-if="organizer.phone" :href="`tel:${organizer.phone}`" class="inline-flex items-center gap-1 hover:text-primary-600">
          <AppLucideIcon name="i-lucide-phone" class="size-3.5" /> {{ organizer.phone }}
        </a>
        <a v-if="organizer.email" :href="`mailto:${organizer.email}?subject=Booking%20${reference}`" class="inline-flex items-center gap-1 hover:text-primary-600">
          <AppLucideIcon name="i-lucide-mail" class="size-3.5" /> {{ organizer.email }}
        </a>
      </div>
    </section>

    <!-- Payment reported -->
    <section
      v-if="isOpen && report && !editingReport"
      class="rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sm dark:border-sky-900/50 dark:bg-sky-950/30"
    >
      <div class="flex items-start justify-between gap-3">
        <div class="min-w-0">
          <p class="font-semibold text-sky-900 dark:text-sky-100">
            Payment reported {{ formatWhen(report.reported_at) }}
          </p>
          <p class="mt-1 text-sky-900/80 dark:text-sky-100/80">
            Reference <span class="font-mono font-semibold">{{ report.reference }}</span>
            <template v-if="report.method"> via {{ report.method }}</template>
          </p>
          <p v-if="report.note" class="mt-0.5 text-sky-900/70 dark:text-sky-100/70">
            “{{ report.note }}”
          </p>
        </div>
        <button
          type="button"
          class="shrink-0 text-xs font-semibold text-sky-700 hover:underline dark:text-sky-300"
          @click="editingReport = true"
        >
          Edit
        </button>
      </div>
    </section>

    <!-- I have paid -->
    <form
      v-if="showReportForm"
      class="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900/40"
      novalidate
      @submit.prevent="submitReport"
    >
      <div>
        <h3 class="text-sm font-bold text-slate-900 dark:text-white">
          {{ report ? 'Update payment details' : 'I have paid' }}
        </h3>
        <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          This notifies the organiser so they can match your payment and confirm faster.
        </p>
      </div>

      <AppInput
        v-model="form.reference"
        label="Payment reference"
        placeholder="e.g. transaction ID from the SMS or receipt"
        hint="The code you received after paying."
        :error="formError"
        size="md"
        required
      />

      <div class="flex flex-col gap-1.5">
        <label for="manual-pay-method" class="ml-1 text-sm font-semibold text-slate-700 dark:text-slate-300">Paid with</label>
        <select
          id="manual-pay-method"
          v-model="form.method"
          class="min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        >
          <option value="">
            Select (optional)
          </option>
          <option v-for="m in PAYMENT_METHODS" :key="m" :value="m">
            {{ m }}
          </option>
        </select>
      </div>

      <div class="flex flex-col gap-1.5">
        <label for="manual-pay-note" class="ml-1 text-sm font-semibold text-slate-700 dark:text-slate-300">Note to organiser</label>
        <textarea
          id="manual-pay-note"
          v-model="form.note"
          rows="2"
          maxlength="500"
          placeholder="Optional, e.g. the name or number you paid from"
          class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        />
      </div>

      <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <AppButton v-if="report" color="neutral" type="button" @click="editingReport = false">
          Cancel
        </AppButton>
        <AppButton color="primary" type="submit" :loading="reporting" icon="i-lucide-send">
          {{ report ? 'Save details' : 'Notify organiser I have paid' }}
        </AppButton>
      </div>
    </form>

    <!-- Footer actions -->
    <div v-if="isOpen" class="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
      <button
        type="button"
        class="text-xs font-semibold text-slate-500 hover:text-rose-600 dark:text-slate-400"
        :disabled="withdrawing"
        @click="withdrawOpen = true"
      >
        Withdraw this request
      </button>
      <AppButton v-if="embedded" color="neutral" size="sm" @click="emit('close')">
        Close, I'll finish later
      </AppButton>
      <AppButton v-else color="neutral" size="sm" to="/attendee/tickets">
        Go to My Tickets
      </AppButton>
    </div>

    <div v-if="phase === 'declined' || phase === 'expired' || phase === 'cancelled'" class="flex flex-col gap-2 sm:flex-row">
      <AppButton v-if="embedded" color="primary" @click="emit('close')">
        Choose tickets again
      </AppButton>
      <template v-else>
        <AppButton v-if="order.event_id" color="primary" :to="`/attendee/events/${order.event_id}`">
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

    <ConfirmModal
      v-model:open="withdrawOpen"
      title="Withdraw this request?"
      message="Your held seats are released and the organiser is told. If you already paid, contact them first so you can be refunded."
      confirm-text="Withdraw request"
      cancel-text="Keep request"
      variant="danger"
      @confirm="confirmWithdraw"
    />
  </div>
</template>
