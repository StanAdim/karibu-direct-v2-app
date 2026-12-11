<script setup lang="ts">
import { useDebounceFn } from '@vueuse/core'
import { format } from 'date-fns'
import type { ExportLaunchContext, OrganizerAttendeeRow, Participant, Registration } from '~/types'
import { getParticipantFullName, participantFromOrganizerRegistration } from '~/types'

definePageMeta({
  layout: 'organizer',
  middleware: ['organizer', 'org-permission'],
  orgPermission: 'org.registration.view'
})

const notifications = useNotifications()
const store = useOrganizerFinanceStore()
const registrationStore = useRegistrationStore()

const searchQuery = ref('')
const selectedEvent = ref('all')
const selectedStatus = ref('all')
const selectedTicket = ref('all')
const selectedCheckIn = ref<'all' | 'checked_in' | 'not_checked_in'>('all')
const page = ref(1)
const perPage = 10
const detailOpen = ref(false)
const scanOpen = ref(false)
const scanBusy = ref(false)
const detailParticipant = ref<Participant | null>(null)
const checkInBusyId = ref<string | null>(null)

const eventModel = computed({
  get: () => selectedEvent.value,
  set: (value: string | null) => {
    selectedEvent.value = value || 'all'
  }
})
const statusModel = computed({
  get: () => selectedStatus.value,
  set: (value: string | null) => {
    selectedStatus.value = value || 'all'
  }
})
const ticketModel = computed({
  get: () => selectedTicket.value,
  set: (value: string | null) => {
    selectedTicket.value = value || 'all'
  }
})
const checkInModel = computed({
  get: () => selectedCheckIn.value,
  set: (value: string | null) => {
    selectedCheckIn.value = value === 'checked_in' || value === 'not_checked_in' ? value : 'all'
  }
})

const statusOptions = [
  { value: 'all', label: 'All statuses' },
  { value: 'pending', label: 'Registered' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'cancelled', label: 'Cancelled' }
]
const checkInOptions = [
  { value: 'all', label: 'Any check-in' },
  { value: 'checked_in', label: 'Checked in' },
  { value: 'not_checked_in', label: 'Not checked in' }
]

const payload = computed(() => store.attendees)
const stats = computed(() => payload.value?.stats)
const eventOptions = computed(() => [
  { label: 'All events', value: 'all' },
  ...(payload.value?.events || []).map(e => ({ label: e.title, value: e.id }))
])
const ticketOptions = computed(() => [
  { label: 'All ticket types', value: 'all' },
  ...(payload.value?.ticket_types || []).map(t => ({ label: t.name, value: t.id }))
])

function rowToParticipant(row: OrganizerAttendeeRow): Participant {
  const registration: Registration = {
    id: row.id,
    event_id: row.event_id,
    user_id: row.user_id,
    ticket_type_id: row.ticket_type_id,
    created_at: row.created_at,
    updated_at: row.updated_at,
    status: row.status,
    ticket_number: row.ticket_number,
    confirmation_code: row.confirmation_code,
    checked_in: row.checked_in,
    checked_in_at: row.checked_in_at,
    user_name: row.user_name,
    user_email: row.user_email,
    event_title: row.event_title,
    ticket_type_name: row.ticket_type_name,
    attendee_name: row.attendee_name,
    attendee_email: row.attendee_email,
    attendee_phone: row.attendee_phone,
    payment_status: row.payment_status as Registration['payment_status'],
    total_amount: row.price,
    currency: row.currency,
    badge: row.badge
  }
  return participantFromOrganizerRegistration(registration)
}

const participants = computed(() => (payload.value?.items || []).map(rowToParticipant))

async function load() {
  await store.fetchAttendees({
    page: page.value,
    size: perPage,
    event_id: selectedEvent.value,
    search: searchQuery.value || undefined,
    status: selectedStatus.value,
    ticket_type_id: selectedTicket.value,
    checked_in: selectedCheckIn.value === 'all'
      ? undefined
      : selectedCheckIn.value === 'checked_in'
  })
}

watch([selectedEvent, selectedStatus, selectedTicket, selectedCheckIn], () => {
  page.value = 1
  void load()
})
watch(page, () => {
  void load()
})
watch(searchQuery, useDebounceFn(() => {
  page.value = 1
  void load()
}, 350))

onMounted(() => {
  void load()
})

const lastPage = computed(() => Math.max(1, Math.ceil((payload.value?.total ?? 0) / perPage)))
const showingFrom = computed(() => {
  const total = payload.value?.total ?? 0
  if (!total) return 0
  return (page.value - 1) * perPage + 1
})
const showingTo = computed(() => Math.min(page.value * perPage, payload.value?.total ?? 0))

const checkInRate = computed(() => {
  const total = stats.value?.total ?? 0
  const inCount = stats.value?.checked_in ?? 0
  return total ? Math.round((inCount / total) * 100) : 0
})

function formatDateShort(iso: string): string {
  try {
    return format(new Date(iso), 'MMM d, yyyy')
  }
  catch {
    return iso
  }
}

function paymentDisplay(p: Participant): { label: string, class: string } {
  const ps = p.ticket.payment_status
  if (ps === 'completed' || ps === 'free') {
    return { label: ps === 'free' ? 'Free' : 'Paid', class: 'text-emerald-600 dark:text-emerald-400' }
  }
  if (ps === 'pending') return { label: 'Pending', class: 'text-amber-600 dark:text-amber-400' }
  if (ps === 'failed') return { label: 'Failed', class: 'text-red-600 dark:text-red-400' }
  if (ps === 'refunded') return { label: 'Refunded', class: 'text-slate-500' }
  return { label: ps, class: 'text-slate-600' }
}

function ticketBadgeClass(name: string): string {
  const n = name.toLowerCase()
  if (n.includes('vip')) return 'bg-fuchsia-100 text-fuchsia-800 dark:bg-fuchsia-950/40 dark:text-fuchsia-200'
  if (n.includes('early')) return 'bg-primary-500/15 text-primary-800 dark:text-primary-200'
  return 'bg-sky-50 text-sky-800 dark:bg-sky-950/40 dark:text-sky-200'
}

async function copyEmail(email: string) {
  try {
    await navigator.clipboard.writeText(email)
    notifications.success('Email copied')
  }
  catch {
    notifications.error('Could not copy email')
  }
}

async function onScanConfirm(payload: { code: string, attendeeName: string | null }) {
  scanBusy.value = true
  try {
    await registrationStore.checkIn({ qr_token: payload.code })
    notifications.success(payload.attendeeName ? `${payload.attendeeName} checked in` : 'Checked in')
    scanOpen.value = false
    await load()
  }
  catch {
    notifications.error('Check-in failed')
  }
  finally {
    scanBusy.value = false
  }
}

async function checkIn(p: Participant) {
  if (p.status === 'checked_in') {
    notifications.info('Already checked in')
    return
  }
  checkInBusyId.value = p.id
  try {
    await registrationStore.checkIn({
      ticket_number: p.ticket.ticket_number,
      confirmation_code: p.confirmation_code
    })
    notifications.success(`${getParticipantFullName(p)} checked in`)
    await load()
  }
  catch {
    notifications.error('Check-in failed')
  }
  finally {
    checkInBusyId.value = null
  }
}

function openDetail(p: Participant) {
  detailParticipant.value = p
  detailOpen.value = true
}

const exportContext = computed<ExportLaunchContext>(() => ({
  dataset: 'participants',
  relatedDatasets: ['registrations', 'checkins', 'badges', 'participant_attendance'],
  title: 'Export participants',
  name: `Participants ${format(new Date(), 'yyyy-MM-dd')}`,
  search: searchQuery.value || null,
  filters: {
    event_id: selectedEvent.value === 'all' ? undefined : selectedEvent.value,
    status: selectedStatus.value === 'all' ? undefined : [selectedStatus.value],
    ticket_type_id: selectedTicket.value === 'all' ? undefined : selectedTicket.value,
    checked_in: selectedCheckIn.value === 'all' ? undefined : selectedCheckIn.value === 'checked_in'
  },
  eventOptions: (payload.value?.events || []).map(e => ({ label: e.title, value: e.id }))
}))
</script>

<template>
  <div class="space-y-6 pb-6">
    <OrganizerWorkspaceHeader
      eyebrow="Guests"
      title="Participants"
      description="Search, filter, and check in ticket holders across every event in this workspace."
    >
      <template #actions>
        <AppButton
          size="sm"
          icon="qr_code_scanner"
          @click="scanOpen = true"
        >
          Scan ticket
        </AppButton>
        <AppButton
          color="neutral"
          size="sm"
          icon="refresh"
          :loading="store.attendeesLoading"
          @click="load"
        >
          Refresh
        </AppButton>
        <ExportButton :context="exportContext" label="Export" />
        <AppButton
          size="sm"
          icon="event"
          to="/organizer/events"
        >
          Open events
        </AppButton>
      </template>
    </OrganizerWorkspaceHeader>

    <div
      v-if="store.attendeesError"
      class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/35 dark:text-red-100"
    >
      {{ store.attendeesError }}
    </div>

    <section class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <OrganizerMetricCard
        label="Total attendees"
        icon="i-lucide-users"
        :value="(stats?.total ?? 0).toLocaleString()"
        helper="Across filtered events"
        :loading="store.attendeesLoading && !payload"
      />
      <OrganizerMetricCard
        label="Checked in"
        icon="i-lucide-user-check"
        :value="(stats?.checked_in ?? 0).toLocaleString()"
        :helper="`${checkInRate}% check-in rate`"
        :loading="store.attendeesLoading && !payload"
      />
      <OrganizerMetricCard
        label="Awaiting entry"
        icon="i-lucide-clock"
        :value="(stats?.pending ?? 0).toLocaleString()"
        helper="Not checked in yet"
        :loading="store.attendeesLoading && !payload"
      />
      <OrganizerMetricCard
        label="Cancelled"
        icon="i-lucide-user-x"
        :value="(stats?.cancelled ?? 0).toLocaleString()"
        helper="Released registrations"
        :loading="store.attendeesLoading && !payload"
      />
    </section>

    <section class="rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div class="flex flex-wrap items-center gap-2 border-b border-slate-100 px-4 py-4 sm:px-6 dark:border-slate-800">
        <AppSearchInput
          v-model="searchQuery"
          class="min-w-[14rem] flex-1"
          placeholder="Search name, email, phone, or ticket"
        />
        <AppSingleSelect
          v-model="eventModel"
          class="min-w-[12rem]"
          hide-label
          label="Event"
          :options="eventOptions"
          :show-selected-chip="false"
        />
        <AppSingleSelect
          v-model="ticketModel"
          class="min-w-[11rem]"
          hide-label
          label="Ticket"
          :options="ticketOptions"
          :show-selected-chip="false"
        />
        <AppSingleSelect
          v-model="statusModel"
          class="min-w-[10rem]"
          hide-label
          label="Status"
          :options="statusOptions"
          :show-selected-chip="false"
        />
        <AppSingleSelect
          v-model="checkInModel"
          class="min-w-[10rem]"
          hide-label
          label="Check-in"
          :options="checkInOptions"
          :show-selected-chip="false"
        />
      </div>

      <div class="overflow-x-auto">
        <table class="min-w-full text-left text-sm">
          <thead class="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:bg-slate-800/80 dark:text-slate-400">
            <tr>
              <th class="px-4 py-3 sm:px-6">
                Participant
              </th>
              <th class="px-4 py-3 sm:px-6">
                Event
              </th>
              <th class="px-4 py-3 sm:px-6">
                Ticket
              </th>
              <th class="px-4 py-3 sm:px-6">
                Payment
              </th>
              <th class="px-4 py-3 sm:px-6">
                Status
              </th>
              <th class="px-4 py-3 sm:px-6">
                Badge
              </th>
              <th class="px-4 py-3 sm:px-6">
                Registered
              </th>
              <th class="px-4 py-3 text-right sm:px-6">
                Action
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-if="store.attendeesLoading && !participants.length">
              <td
                colspan="8"
                class="px-4 py-10"
              >
                <LoadingState text="Loading participants..." />
              </td>
            </tr>
            <tr v-else-if="!participants.length">
              <td
                colspan="8"
                class="px-4 py-10"
              >
                <EmptyState
                  icon="i-lucide-users"
                  title="No participants found"
                  description="When attendees complete a booking, they appear here automatically."
                >
                  <template #actions>
                    <AppButton
                      to="/organizer/events"
                      size="sm"
                    >
                      Go to events
                    </AppButton>
                  </template>
                </EmptyState>
              </td>
            </tr>
            <tr
              v-for="p in participants"
              v-else
              :key="p.id"
              class="hover:bg-slate-50 dark:hover:bg-slate-800/60"
            >
              <td class="px-4 py-3 sm:px-6">
                <div class="flex items-center gap-3">
                  <AppAvatar
                    :alt="getParticipantFullName(p)"
                    size="sm"
                    class="shrink-0"
                  />
                  <div class="min-w-0">
                    <p class="truncate font-medium text-slate-900 dark:text-white">
                      {{ getParticipantFullName(p) }}
                    </p>
                    <p class="truncate text-[11px] text-slate-400">
                      {{ p.email }}
                    </p>
                  </div>
                </div>
              </td>
              <td class="max-w-[160px] truncate px-4 py-3 text-slate-600 sm:px-6 dark:text-slate-300">
                {{ p.event_title || '—' }}
              </td>
              <td class="px-4 py-3 sm:px-6">
                <span
                  class="inline-flex max-w-[140px] truncate rounded-full px-2 py-0.5 text-[11px] font-semibold"
                  :class="ticketBadgeClass(p.ticket.ticket_type.name)"
                >
                  {{ p.ticket.ticket_type.name }}
                </span>
                <p class="mt-1 font-mono text-[11px] text-slate-400">
                  {{ p.ticket.ticket_number }}
                </p>
              </td>
              <td
                class="px-4 py-3 text-xs font-semibold sm:px-6"
                :class="paymentDisplay(p).class"
              >
                {{ paymentDisplay(p).label }}
              </td>
              <td class="px-4 py-3 sm:px-6">
                <StatusBadge
                  :status="p.status"
                  size="sm"
                />
              </td>
              <td class="px-4 py-3 text-xs font-semibold capitalize text-slate-600 sm:px-6 dark:text-slate-300">
                {{ p.badge?.status?.replaceAll('_', ' ') || 'Not issued' }}
              </td>
              <td class="whitespace-nowrap px-4 py-3 text-xs text-slate-500 sm:px-6">
                {{ formatDateShort(p.registered_at) }}
              </td>
              <td class="px-4 py-3 text-right sm:px-6">
                <TableRowActions
                  :actions="[
                    { label: 'View details', icon: 'i-lucide-eye', onSelect: () => openDetail(p) },
                    {
                      label: checkInBusyId === p.id ? 'Checking in…' : 'Check in',
                      icon: 'check',
                      disabled: checkInBusyId === p.id || p.status === 'checked_in' || p.status === 'cancelled',
                      onSelect: () => void checkIn(p)
                    },
                    { label: 'Copy email', icon: 'i-lucide-copy', onSelect: () => void copyEmail(p.email) },
                    { label: 'Open event', icon: 'i-lucide-calendar', to: `/organizer/events/${p.event_id}?tab=attendees` }
                  ]"
                />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="border-t border-slate-100 px-4 py-3 sm:px-6 dark:border-slate-800">
        <AdminPagination
          :page="page"
          :last-page="lastPage"
          :from="showingFrom"
          :to="showingTo"
          :total="payload?.total ?? 0"
          noun="attendees"
          @page-change="page = $event"
        />
      </div>
    </section>

    <AppModal
      v-model="detailOpen"
      max-width="lg"
      align="top"
    >
      <div
        v-if="detailParticipant"
        class="space-y-4"
      >
        <header class="space-y-1">
          <p class="text-xs font-semibold uppercase tracking-wide text-primary-600">
            Attendee details
          </p>
          <h2 class="text-xl font-bold text-slate-900 dark:text-white">
            {{ getParticipantFullName(detailParticipant) }}
          </h2>
          <p class="text-sm text-slate-500">
            {{ detailParticipant.email }}
          </p>
        </header>
        <dl class="grid gap-3 rounded-xl border border-slate-200/80 bg-slate-50/80 p-4 text-sm dark:border-slate-700 dark:bg-slate-800/40">
          <div class="flex justify-between gap-4">
            <dt class="text-slate-500">
              Event
            </dt>
            <dd class="font-medium text-slate-900 dark:text-white">
              {{ detailParticipant.event_title || '—' }}
            </dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt class="text-slate-500">
              Phone
            </dt>
            <dd class="font-medium text-slate-900 dark:text-white">
              {{ detailParticipant.phone || '—' }}
            </dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt class="text-slate-500">
              Badge
            </dt>
            <dd class="font-medium capitalize text-slate-900 dark:text-white">
              {{ detailParticipant.badge?.status?.replaceAll('_', ' ') || 'Not issued' }}
            </dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt class="text-slate-500">
              Ticket
            </dt>
            <dd class="font-medium text-slate-900 dark:text-white">
              {{ detailParticipant.ticket.ticket_type.name }}
            </dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt class="text-slate-500">
              Ticket number
            </dt>
            <dd class="font-mono text-xs font-medium">
              {{ detailParticipant.ticket.ticket_number }}
            </dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt class="text-slate-500">
              Payment
            </dt>
            <dd class="font-medium">
              {{ paymentDisplay(detailParticipant).label }}
            </dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt class="text-slate-500">
              Status
            </dt>
            <dd class="font-medium">
              {{ getStatusLabel(detailParticipant.status) }}
            </dd>
          </div>
        </dl>
        <div class="flex flex-wrap justify-end gap-2">
          <AppButton
            color="neutral"
            size="sm"
            @click="detailOpen = false"
          >
            Close
          </AppButton>
          <AppButton
            size="sm"
            :disabled="detailParticipant.status === 'checked_in' || detailParticipant.status === 'cancelled'"
            @click="checkIn(detailParticipant)"
          >
            Check in
          </AppButton>
        </div>
      </div>
    </AppModal>

    <TicketCheckInScanner
      v-model="scanOpen"
      :event-id="selectedEvent === 'all' ? undefined : selectedEvent"
      :loading="scanBusy"
      @confirm="onScanConfirm"
    />
  </div>
</template>
