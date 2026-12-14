<script setup lang="ts">
/**
 * Organiser inbox for manual bookings: attendees request tickets and pay the organiser directly;
 * the organiser verifies the payment here and confirms (tickets issued) or declines (seats released).
 */
import { useDebounceFn } from '@vueuse/core'
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import AppButton from '~/components/ui/AppButton.vue'
import AppModal from '~/components/common/AppModal.vue'
import type { CheckoutOrderPayload } from '~/composables/useCheckout'
import { formatMoney } from '~/utils/money'
import { normalizeFetchError } from '~/utils/normalizeFetchError'
import { unwrapList } from '~/utils/unwrapApiResource'

definePageMeta({
  layout: 'organizer',
  middleware: ['organizer', 'org-permission'],
  orgPermission: 'org.registration.view'
})

interface BookingRequestRow extends CheckoutOrderPayload {
  buyer: { id: string, name: string, email: string | null, phone: string | null } | null
  attendees: {
    attendee_name: string | null
    attendee_email: string | null
    attendee_phone: string | null
    ticket_type_name?: string | null
  }[]
}

type Group = 'open' | 'confirmed' | 'closed'

const api = useApi()
const route = useRoute()
const notifications = useNotifications()
const { can } = useOrgAccess()
const canManage = computed(() => can('org.registration.manage'))

const group = ref<Group>('open')
const search = ref('')
const eventId = ref('all')
const page = ref(1)
const perPage = 10
const loading = ref(false)
const loadError = ref('')
const rows = ref<BookingRequestRow[]>([])
const total = ref(0)
const counts = ref<Record<Group, number>>({ open: 0, confirmed: 0, closed: 0 })
const events = ref<{ id: string, title: string }[]>([])
const expanded = ref<Set<string>>(new Set())
const highlightId = computed(() => (typeof route.query.order === 'string' ? route.query.order : ''))

const tabs = computed(() => [
  { id: 'open' as const, label: 'Needs action', count: counts.value.open },
  { id: 'confirmed' as const, label: 'Confirmed', count: counts.value.confirmed },
  { id: 'closed' as const, label: 'Declined & expired', count: counts.value.closed }
])

const eventOptions = computed(() => [
  { label: 'All events', value: 'all' },
  ...events.value.map(e => ({ label: e.title, value: e.id }))
])
const eventModel = computed({
  get: () => eventId.value,
  set: (v: string | null) => {
    eventId.value = v || 'all'
  }
})

const lastPage = computed(() => Math.max(1, Math.ceil(total.value / perPage)))

async function load(): Promise<void> {
  loading.value = true
  loadError.value = ''
  try {
    const params = new URLSearchParams({ group: group.value, page: String(page.value), size: String(perPage) })
    if (eventId.value !== 'all') params.set('event_id', eventId.value)
    if (search.value.trim()) params.set('search', search.value.trim())
    const raw = await api.get<unknown>(`/orders/requests?${params.toString()}`, { suppressErrorToast: true })
    const { data, meta } = unwrapList<BookingRequestRow>(raw)
    rows.value = data
    const m = (meta ?? {}) as { total?: number, counts?: Record<Group, number>, events?: { id: string, title: string }[] }
    total.value = m.total ?? data.length
    if (m.counts) counts.value = m.counts
    if (m.events) events.value = m.events
  }
  catch (e: unknown) {
    loadError.value = normalizeFetchError(e).message || 'Could not load booking requests'
    rows.value = []
  }
  finally {
    loading.value = false
  }
}

watch([group, eventId], () => {
  page.value = 1
  void load()
})
watch(page, () => void load())
watch(search, useDebounceFn(() => {
  page.value = 1
  void load()
}, 350))
onMounted(async () => {
  await load()
  if (highlightId.value) {
    await nextTick()
    document.getElementById(`request-${highlightId.value}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }
})

function toggle(id: string) {
  const next = new Set(expanded.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  expanded.value = next
}

function seats(o: BookingRequestRow): number {
  return (o.items ?? []).reduce((n, it) => n + it.quantity, 0)
}

function lineSummary(o: BookingRequestRow): string {
  return (o.items ?? []).map(it => `${it.quantity}× ${it.ticket_type_name || 'ticket'}`).join(', ')
}

function ago(iso?: string | null): string {
  if (!iso) return ''
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000))
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  const hours = Math.round(mins / 60)
  if (hours < 24) return `${hours} h ago`
  const days = Math.round(hours / 24)
  return `${days} day${days === 1 ? '' : 's'} ago`
}

function when(iso?: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
}

function statusPill(o: BookingRequestRow): { label: string, cls: string } {
  switch (o.status) {
    case 'requested':
      return o.manual?.payment_report
        ? { label: 'Payment reported', cls: 'bg-sky-100 text-sky-800 dark:bg-sky-950/50 dark:text-sky-200' }
        : { label: 'Awaiting payment', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200' }
    case 'paid':
      return { label: 'Confirmed', cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200' }
    case 'declined':
      return { label: 'Declined', cls: 'bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-200' }
    case 'cancelled':
      return { label: 'Withdrawn', cls: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200' }
    default:
      return { label: 'Expired', cls: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200' }
  }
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

// --- Confirm ------------------------------------------------------------------------------
const confirmTarget = ref<BookingRequestRow | null>(null)
const confirmForm = reactive({ reference: '', note: '', received: false })
const confirmBusy = ref(false)
const confirmOpen = computed({
  get: () => confirmTarget.value != null,
  set: (v: boolean) => {
    if (!v && !confirmBusy.value) confirmTarget.value = null
  }
})

function openConfirm(o: BookingRequestRow) {
  confirmTarget.value = o
  confirmForm.reference = o.manual?.payment_report?.reference ?? ''
  confirmForm.note = ''
  confirmForm.received = false
}

async function submitConfirm() {
  const o = confirmTarget.value
  if (!o || !confirmForm.received) return
  confirmBusy.value = true
  try {
    await api.post(`/orders/${o.id}/confirm`, {
      payment_reference: confirmForm.reference.trim() || undefined,
      note: confirmForm.note.trim() || undefined
    })
    notifications.success(`Booking ${o.reference} confirmed. ${seats(o)} ticket${seats(o) === 1 ? '' : 's'} issued.`)
    confirmTarget.value = null
    await load()
  }
  catch (e: unknown) {
    notifications.error(normalizeFetchError(e).message || 'Could not confirm this booking')
  }
  finally {
    confirmBusy.value = false
  }
}

// --- Decline ------------------------------------------------------------------------------
const declineTarget = ref<BookingRequestRow | null>(null)
const declineReason = ref('')
const declineBusy = ref(false)
const declineOpen = computed({
  get: () => declineTarget.value != null,
  set: (v: boolean) => {
    if (!v && !declineBusy.value) declineTarget.value = null
  }
})
const QUICK_REASONS = [
  'We could not find your payment.',
  'The amount received was incorrect.',
  'This ticket is no longer available.',
  'Duplicate request.'
]

function openDecline(o: BookingRequestRow) {
  declineTarget.value = o
  declineReason.value = ''
}

async function submitDecline() {
  const o = declineTarget.value
  if (!o) return
  declineBusy.value = true
  try {
    await api.post(`/orders/${o.id}/decline`, { reason: declineReason.value.trim() || undefined })
    notifications.success(`Booking ${o.reference} declined. The seats were released.`)
    declineTarget.value = null
    await load()
  }
  catch (e: unknown) {
    notifications.error(normalizeFetchError(e).message || 'Could not decline this booking')
  }
  finally {
    declineBusy.value = false
  }
}
</script>

<template>
  <div class="space-y-6 pb-6">
    <OrganizerWorkspaceHeader
      eyebrow="Sales"
      title="Booking requests"
      description="Attendees request tickets and pay you directly. Verify the payment, then confirm to issue their tickets."
    >
      <template #actions>
        <AppButton color="neutral" size="sm" icon="refresh" :loading="loading" @click="load">
          Refresh
        </AppButton>
      </template>
    </OrganizerWorkspaceHeader>

    <section
      v-if="group === 'open'"
      class="grid gap-3 rounded-2xl border border-primary-500/20 bg-primary-500/5 p-4 sm:grid-cols-3"
      aria-label="How booking requests work"
    >
      <div class="flex gap-3">
        <span class="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary-500 text-xs font-bold text-white">1</span>
        <p class="text-sm text-slate-700 dark:text-slate-300">
          <strong>Attendee requests</strong> seats. They are held for them and you are notified.
        </p>
      </div>
      <div class="flex gap-3">
        <span class="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary-500 text-xs font-bold text-white">2</span>
        <p class="text-sm text-slate-700 dark:text-slate-300">
          <strong>They pay you</strong> using the payment details on your event, quoting the booking reference.
        </p>
      </div>
      <div class="flex gap-3">
        <span class="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary-500 text-xs font-bold text-white">3</span>
        <p class="text-sm text-slate-700 dark:text-slate-300">
          <strong>You confirm</strong> here once the money arrives. Tickets are issued instantly.
        </p>
      </div>
    </section>

    <div
      class="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"
    >
      <div class="flex rounded-xl border border-slate-200 bg-slate-100/80 p-1 gap-1 dark:border-slate-800 dark:bg-slate-900/80" role="tablist">
        <button
          v-for="tab in tabs"
          :key="tab.id"
          type="button"
          role="tab"
          :aria-selected="group === tab.id"
          :class="[
            'flex-1 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-bold transition-all sm:text-sm',
            group === tab.id
              ? 'bg-white text-primary-600 shadow-sm dark:bg-slate-800 dark:text-primary-400'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
          ]"
          @click="group = tab.id"
        >
          {{ tab.label }}
          <span
            :class="[
              'ml-1 rounded-full px-1.5 py-0.5 text-[11px] tabular-nums',
              tab.id === 'open' && tab.count > 0 ? 'bg-primary-500 text-white' : 'bg-slate-200/80 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
            ]"
          >{{ tab.count }}</span>
        </button>
      </div>

      <div class="flex flex-1 flex-col gap-2 sm:flex-row lg:max-w-xl">
        <AppSearchInput v-model="search" placeholder="Name, email, reference or event" />
        <AppSingleSelect
          v-model="eventModel"
          class="min-w-[12rem]"
          hide-label
          label="Event"
          :options="eventOptions"
          :show-selected-chip="false"
        />
      </div>
    </div>

    <div
      v-if="loadError"
      class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/35 dark:text-red-100"
    >
      {{ loadError }}
    </div>

    <div v-if="loading && rows.length === 0" class="space-y-3">
      <div v-for="n in 3" :key="n" class="h-16 animate-pulse rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-900" />
    </div>

    <EmptyState
      v-else-if="rows.length === 0"
      icon="i-lucide-inbox"
      :title="group === 'open' ? 'No requests waiting' : group === 'confirmed' ? 'Nothing confirmed yet' : 'Nothing here'"
      :description="group === 'open'
        ? 'When an attendee requests paid tickets for one of your events, it shows up here for you to confirm.'
        : 'Matching requests will appear here.'"
    />

    <div
      v-else
      class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"
    >
      <div class="overflow-x-auto">
        <table class="min-w-full text-left text-sm">
          <thead class="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:bg-slate-800/80 dark:text-slate-400">
            <tr>
              <th class="px-4 py-3">
                Booking
              </th>
              <th class="px-4 py-3">
                Attendee
              </th>
              <th class="px-4 py-3">
                Event &amp; tickets
              </th>
              <th class="px-4 py-3">
                Status
              </th>
              <th class="px-4 py-3 text-right">
                Amount
              </th>
              <th class="px-4 py-3 text-right">
                Action
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <template v-for="o in rows" :key="o.id">
              <tr
                :id="`request-${o.id}`"
                :class="[
                  'align-top',
                  highlightId === o.id ? 'bg-primary-500/5 ring-2 ring-inset ring-primary-500/30' : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                ]"
              >
                <td class="px-4 py-3">
                  <button
                    type="button"
                    class="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700 hover:border-primary-500/50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    :aria-label="`Copy booking reference ${o.reference}`"
                    @click="copy(o.reference || '', 'Reference')"
                  >
                    {{ o.reference }}
                    <AppLucideIcon name="i-lucide-copy" class="size-3 text-slate-400" />
                  </button>
                  <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {{ ago(o.created_at) }}
                  </p>
                </td>

                <td class="px-4 py-3">
                  <p class="font-semibold text-slate-900 dark:text-white">
                    {{ o.buyer?.name || 'Attendee' }}
                  </p>
                  <a
                    v-if="o.buyer?.email"
                    :href="`mailto:${o.buyer.email}`"
                    class="block truncate text-xs text-slate-600 hover:text-primary-600 dark:text-slate-400"
                  >{{ o.buyer.email }}</a>
                  <a
                    v-if="o.buyer?.phone"
                    :href="`tel:${o.buyer.phone}`"
                    class="block text-xs text-slate-600 hover:text-primary-600 dark:text-slate-400"
                  >{{ o.buyer.phone }}</a>
                </td>

                <td class="px-4 py-3">
                  <p class="font-semibold text-slate-900 dark:text-white">
                    {{ o.event_title }}
                  </p>
                  <p class="text-xs text-slate-600 dark:text-slate-400">
                    {{ lineSummary(o) }}
                  </p>
                </td>

                <td class="px-4 py-3">
                  <span :class="['inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold', statusPill(o).cls]">
                    {{ statusPill(o).label }}
                  </span>
                  <p v-if="o.status === 'requested'" class="mt-1 max-w-[14rem] text-xs text-slate-500 dark:text-slate-400">
                    <template v-if="o.manual?.payment_report">
                      Ref <span class="font-mono font-semibold">{{ o.manual.payment_report.reference }}</span>
                    </template>
                    <template v-else>
                      Held until {{ when(o.expires_at) }}
                    </template>
                  </p>
                  <p v-else-if="o.manual?.decision" class="mt-1 max-w-[14rem] text-xs text-slate-500 dark:text-slate-400">
                    <template v-if="o.manual.decision.by_name">by {{ o.manual.decision.by_name }} · </template>{{ when(o.manual.decision.at) }}
                  </p>
                </td>

                <td class="whitespace-nowrap px-4 py-3 text-right font-bold tabular-nums text-slate-900 dark:text-white">
                  {{ formatMoney(o.total, o.currency) }}
                </td>

                <td class="px-4 py-3">
                  <div class="flex flex-wrap items-center justify-end gap-2">
                    <AppButton
                      color="neutral"
                      size="sm"
                      :aria-expanded="expanded.has(o.id)"
                      @click="toggle(o.id)"
                    >
                      {{ expanded.has(o.id) ? 'Hide details' : 'Details' }}
                    </AppButton>
                    <template v-if="o.status === 'requested'">
                      <AppButton
                        color="neutral"
                        size="sm"
                        :disabled="!canManage"
                        @click="openDecline(o)"
                      >
                        Decline
                      </AppButton>
                      <AppButton
                        color="success"
                        size="sm"
                        icon="i-lucide-check"
                        :disabled="!canManage"
                        @click="openConfirm(o)"
                      >
                        Confirm
                      </AppButton>
                    </template>
                  </div>
                  <p v-if="o.status === 'requested' && !canManage" class="mt-1 text-right text-[11px] text-slate-400">
                    Your role can view requests but not confirm them.
                  </p>
                </td>
              </tr>

              <tr v-if="expanded.has(o.id)" class="bg-slate-50/60 dark:bg-slate-800/30">
                <td colspan="6" class="px-4 py-4">
                  <div class="grid gap-4 lg:grid-cols-2">
                    <div class="space-y-2 text-sm">
                      <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                        Payment
                      </p>
                      <div
                        v-if="o.status === 'requested'"
                        :class="[
                          'rounded-xl border px-3 py-2.5',
                          o.manual?.payment_report
                            ? 'border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-900/50 dark:bg-sky-950/30 dark:text-sky-100'
                            : 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-100'
                        ]"
                      >
                        <template v-if="o.manual?.payment_report">
                          <p class="font-semibold">
                            Attendee says they paid · {{ when(o.manual.payment_report.reported_at) }}
                          </p>
                          <p class="mt-0.5">
                            Reference <span class="font-mono font-semibold">{{ o.manual.payment_report.reference }}</span>
                            <template v-if="o.manual.payment_report.method"> via {{ o.manual.payment_report.method }}</template>
                          </p>
                          <p v-if="o.manual.payment_report.note" class="mt-0.5 opacity-80">
                            “{{ o.manual.payment_report.note }}”
                          </p>
                        </template>
                        <template v-else>
                          <p class="font-semibold">
                            No payment reported yet
                          </p>
                          <p class="mt-0.5 opacity-80">
                            Seats are held until {{ when(o.expires_at) }}. Check your account for a payment quoting {{ o.reference }}.
                          </p>
                        </template>
                      </div>
                      <div v-else-if="o.manual?.decision" class="text-slate-600 dark:text-slate-400">
                        {{ o.manual.decision.outcome === 'confirmed' ? 'Confirmed' : 'Declined' }}
                        <template v-if="o.manual.decision.by_name"> by {{ o.manual.decision.by_name }}</template>
                        · {{ when(o.manual.decision.at) }}
                        <template v-if="o.manual.decision.payment_reference">
                          · ref <span class="font-mono">{{ o.manual.decision.payment_reference }}</span>
                        </template>
                        <p v-if="o.manual.decision.note" class="mt-0.5 italic">
                          “{{ o.manual.decision.note }}”
                        </p>
                      </div>
                      <p v-else class="text-slate-500 dark:text-slate-400">
                        No payment details recorded.
                      </p>
                    </div>

                    <div class="space-y-2 text-sm">
                      <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                        Ticket holders ({{ seats(o) }})
                      </p>
                      <ul class="space-y-1 rounded-xl bg-white p-3 dark:bg-slate-900/60">
                        <li v-for="(a, i) in o.attendees" :key="i" class="flex flex-wrap justify-between gap-x-3">
                          <span class="font-medium text-slate-800 dark:text-slate-100">{{ a.attendee_name }}</span>
                          <span class="text-slate-500 dark:text-slate-400">
                            {{ a.ticket_type_name }} · {{ a.attendee_email }}<template v-if="a.attendee_phone"> · {{ a.attendee_phone }}</template>
                          </span>
                        </li>
                      </ul>
                    </div>
                  </div>
                </td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
    </div>

    <div v-if="lastPage > 1" class="flex items-center justify-between text-sm text-slate-600 dark:text-slate-400">
      <span>Page {{ page }} of {{ lastPage }} · {{ total }} requests</span>
      <div class="flex gap-2">
        <AppButton color="neutral" size="sm" :disabled="page <= 1 || loading" @click="page -= 1">
          Previous
        </AppButton>
        <AppButton color="neutral" size="sm" :disabled="page >= lastPage || loading" @click="page += 1">
          Next
        </AppButton>
      </div>
    </div>

    <!-- Confirm -->
    <AppModal v-model="confirmOpen" max-width="md">
      <div v-if="confirmTarget" class="space-y-4 pr-8">
        <div>
          <h3 class="text-lg font-bold text-slate-900 dark:text-white">
            Confirm payment and issue tickets
          </h3>
          <p class="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {{ confirmTarget.buyer?.name }} · {{ seats(confirmTarget) }} ticket{{ seats(confirmTarget) === 1 ? '' : 's' }} for {{ confirmTarget.event_title }}.
            Tickets are emailed and added to their account straight away.
          </p>
        </div>

        <dl class="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800/60">
          <div>
            <dt class="text-xs text-slate-500">
              Amount to verify
            </dt>
            <dd class="font-bold tabular-nums text-slate-900 dark:text-white">
              {{ formatMoney(confirmTarget.total, confirmTarget.currency) }}
            </dd>
          </div>
          <div>
            <dt class="text-xs text-slate-500">
              Booking reference
            </dt>
            <dd class="font-mono font-bold text-slate-900 dark:text-white">
              {{ confirmTarget.reference }}
            </dd>
          </div>
        </dl>

        <AppInput
          v-model="confirmForm.reference"
          label="Payment reference"
          placeholder="Transaction ID or receipt number"
          hint="Saved with the booking for your records. Optional."
          size="md"
        />

        <div class="flex flex-col gap-1.5">
          <label for="confirm-note" class="ml-1 text-sm font-semibold text-slate-700 dark:text-slate-300">Internal note</label>
          <textarea
            id="confirm-note"
            v-model="confirmForm.note"
            rows="2"
            maxlength="500"
            placeholder="Optional"
            class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        <label class="flex cursor-pointer items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-900 dark:bg-emerald-950/25 dark:text-emerald-100">
          <input v-model="confirmForm.received" type="checkbox" class="mt-0.5 size-4 accent-emerald-600">
          <span>I have received {{ formatMoney(confirmTarget.total, confirmTarget.currency) }} for this booking.</span>
        </label>

        <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <AppButton color="neutral" :disabled="confirmBusy" @click="confirmOpen = false">
            Cancel
          </AppButton>
          <AppButton
            color="success"
            icon="i-lucide-check"
            :disabled="!confirmForm.received"
            :loading="confirmBusy"
            @click="submitConfirm"
          >
            Confirm &amp; issue tickets
          </AppButton>
        </div>
      </div>
    </AppModal>

    <!-- Decline -->
    <AppModal v-model="declineOpen" max-width="md">
      <div v-if="declineTarget" class="space-y-4 pr-8">
        <div>
          <h3 class="text-lg font-bold text-slate-900 dark:text-white">
            Decline this request?
          </h3>
          <p class="mt-1 text-sm text-slate-600 dark:text-slate-400">
            The held seats are released and {{ declineTarget.buyer?.name }} is notified with your message.
            If they already paid, refund them yourself.
          </p>
        </div>

        <div class="flex flex-wrap gap-2">
          <button
            v-for="r in QUICK_REASONS"
            :key="r"
            type="button"
            class="rounded-full border border-slate-200 px-3 py-1 text-xs font-medium text-slate-600 hover:border-primary-500/50 hover:text-primary-600 dark:border-slate-700 dark:text-slate-300"
            @click="declineReason = r"
          >
            {{ r }}
          </button>
        </div>

        <div class="flex flex-col gap-1.5">
          <label for="decline-reason" class="ml-1 text-sm font-semibold text-slate-700 dark:text-slate-300">Message to attendee</label>
          <textarea
            id="decline-reason"
            v-model="declineReason"
            rows="3"
            maxlength="500"
            placeholder="Tell them why, so they know what to do next"
            class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <AppButton color="neutral" :disabled="declineBusy" @click="declineOpen = false">
            Keep request
          </AppButton>
          <AppButton color="danger" :loading="declineBusy" @click="submitDecline">
            Decline request
          </AppButton>
        </div>
      </div>
    </AppModal>
  </div>
</template>
