<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { refDebounced } from '@vueuse/core'
import type { Participant, TicketScanConfirmation } from '~/types'
import { getParticipantFullName, getStatusLabel } from '~/types'
import AppButton from '~/components/ui/AppButton.vue'
import AppAvatar from '~/components/common/AppAvatar.vue'
import AppModal from '~/components/common/AppModal.vue'

const props = withDefaults(
  defineProps<{
    participants: Participant[]
    eventId: string
    /** Shown in hero (e.g. event title). */
    eventTitle?: string
    eventCapacity?: number
    eventRegistered?: number
    loadingRegistrations?: boolean
    registrationsError?: string
    canEdit?: boolean
    canIssueBadges?: boolean
    canPrintBadges?: boolean
    canRevokeBadges?: boolean
  }>(),
  {
    eventTitle: '',
    eventCapacity: undefined,
    eventRegistered: undefined,
    loadingRegistrations: false,
    registrationsError: '',
    canEdit: true,
    canIssueBadges: false,
    canPrintBadges: false,
    canRevokeBadges: false
  }
)

const emit = defineEmits<{
  refresh: []
}>()

const notifications = useNotifications()
const registrationStore = useRegistrationStore()
const badges = useBadgeStore()
const badgeBusy = ref(false)
const printableBadgeStatuses = new Set(['issued', 'printed', 'reprinted'])

const searchQuery = ref('')
const debouncedSearch = refDebounced(searchQuery, 280)
const selectedTicketTypeId = ref<string>('all')
const selectedPayment = ref<'all' | 'paid' | 'pending' | 'other'>('all')
const selectedCheckIn = ref<'all' | 'checked_in' | 'not_checked_in'>('all')
const currentPage = ref(1)
const pageSize = 10
const detailParticipant = ref<Participant | null>(null)
const detailOpen = computed({
  get: () => detailParticipant.value != null,
  set: (v: boolean) => {
    if (!v)
      detailParticipant.value = null
  }
})
const checkInBusyId = ref<string | null>(null)
const scanOpen = ref(false)
const scanBusy = ref(false)

const paymentFilterOptions = [
  { value: 'all', label: 'Any status' },
  { value: 'paid', label: 'Paid' },
  { value: 'pending', label: 'Pending' },
  { value: 'other', label: 'Other' }
]

const checkInFilterOptions = [
  { value: 'all', label: 'All' },
  { value: 'checked_in', label: 'Checked in' },
  { value: 'not_checked_in', label: 'Not checked in' }
]

const ticketTypeOptions = computed(() => {
  const map = new Map<string, string>()
  for (const p of props.participants) {
    const id = p.ticket.ticket_type.id
    if (!map.has(id)) {
      map.set(id, p.ticket.ticket_type.name)
    }
  }
  return [
    { value: 'all', label: 'All Categories' },
    ...[...map.entries()].map(([value, label]) => ({ value, label }))
  ]
})

function matchesPayment(p: Participant): boolean {
  if (selectedPayment.value === 'all') return true
  const ps = p.ticket.payment_status
  if (selectedPayment.value === 'paid') {
    return ps === 'completed' || ps === 'free'
  }
  if (selectedPayment.value === 'pending') {
    return ps === 'pending'
  }
  return ps !== 'completed' && ps !== 'free' && ps !== 'pending'
}

function matchesCheckIn(p: Participant): boolean {
  if (selectedCheckIn.value === 'all')
    return true
  if (selectedCheckIn.value === 'checked_in')
    return p.status === 'checked_in'
  return p.status !== 'checked_in'
}

const filteredParticipants = computed(() => {
  const q = debouncedSearch.value.trim().toLowerCase()
  return props.participants.filter((p) => {
    const orderRef = (p.registration_id || p.ticket.ticket_number || '').toLowerCase()
    const confirm = (p.confirmation_code || '').toLowerCase()
    const matchesSearch =
      !q
      || getParticipantFullName(p).toLowerCase().includes(q)
      || p.email.toLowerCase().includes(q)
      || (p.phone && p.phone.toLowerCase().includes(q))
      || p.ticket.ticket_number.toLowerCase().includes(q)
      || orderRef.includes(q)
      || confirm.includes(q)

    const matchesTicket =
      selectedTicketTypeId.value === 'all'
      || p.ticket.ticket_type.id === selectedTicketTypeId.value

    return matchesSearch && matchesTicket && matchesPayment(p) && matchesCheckIn(p)
  })
})

const totalPages = computed(() =>
  Math.max(1, Math.ceil(filteredParticipants.value.length / pageSize))
)

const paginatedParticipants = computed(() => {
  const start = (currentPage.value - 1) * pageSize
  return filteredParticipants.value.slice(start, start + pageSize)
})

watch(
  () => filteredParticipants.value.length,
  () => {
    if (currentPage.value > totalPages.value) {
      currentPage.value = totalPages.value
    }
  }
)

watch(
  [searchQuery, selectedTicketTypeId, selectedPayment, selectedCheckIn],
  () => {
    currentPage.value = 1
  }
)

const stats = computed(() => {
  const total = props.participants.length
  const checkedIn = props.participants.filter(p => p.status === 'checked_in').length
  const rate = total ? Math.round((checkedIn / total) * 100) : 0
  return { total, checkedIn, rate }
})

const vipParticipants = computed(() =>
  props.participants.filter(p => /vip/i.test(p.ticket.ticket_type.name))
)

const vipRemaining = computed(() =>
  vipParticipants.value.filter(p => p.status !== 'checked_in').length
)

const vipTotalSold = computed(() => vipParticipants.value.length)

const revenueTotal = computed(() =>
  props.participants.reduce((sum, p) => {
    const ps = p.ticket.payment_status
    if (ps === 'completed' || ps === 'free') {
      return sum + (Number(p.ticket.price) || 0)
    }
    return sum
  }, 0)
)

const currencyStore = useCurrencyStore()

const primaryCurrency = computed(() => {
  const p = props.participants[0]
  return p?.ticket.currency?.toUpperCase() || 'TZS'
})

function formatCompactRevenue(amount: number, currency: string): string {
  const source = (currency || 'TZS').toUpperCase()
  const display = currencyStore.displayCurrency || 'TZS'
  const converted = currencyStore.convert(amount, source, display)
  const code = source === display || converted.isEstimate ? display : source
  const value = source === display || converted.isEstimate ? converted.amount : amount
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: code,
    notation: 'compact',
    maximumFractionDigits: code === 'TZS' ? 0 : 1
  }).format(value)
}

const goalReached = computed(() => {
  const cap = props.eventCapacity
  const reg = props.eventRegistered
  if (cap == null || reg == null || cap <= 0) return false
  return reg >= cap * 0.95
})

function ticketBadgeClass(name: string): string {
  const n = name.toLowerCase()
  if (n.includes('vip')) {
    return 'bg-[#fad8fd] text-[#28132e] dark:bg-fuchsia-950/40 dark:text-fuchsia-200'
  }
  if (n.includes('early')) {
    return 'bg-primary-500/15 text-[#001a40] dark:bg-primary-400/20 dark:text-primary-200'
  }
  return 'bg-[#e8efff] text-slate-600 dark:bg-slate-800 dark:text-slate-300'
}

function paymentDisplay(p: Participant): { dot: string; label: string; labelClass: string } {
  const ps = p.ticket.payment_status
  if (ps === 'completed' || ps === 'free') {
    return { dot: 'bg-emerald-500', label: 'Paid', labelClass: 'text-emerald-600 dark:text-emerald-400' }
  }
  if (ps === 'pending') {
    return { dot: 'bg-amber-500', label: 'Pending', labelClass: 'text-amber-600 dark:text-amber-400' }
  }
  if (ps === 'failed') {
    return { dot: 'bg-red-500', label: 'Failed', labelClass: 'text-red-600 dark:text-red-400' }
  }
  if (ps === 'refunded') {
    return { dot: 'bg-slate-400', label: 'Refunded', labelClass: 'text-slate-500 dark:text-slate-400' }
  }
  return { dot: 'bg-slate-400', label: ps, labelClass: 'text-slate-600 dark:text-slate-400' }
}

function isCheckedIn(p: Participant): boolean {
  return p.status === 'checked_in'
}

function badgeStatusLabel(p: Participant): string {
  return p.badge?.status ? p.badge.status.replaceAll('_', ' ') : 'Not issued'
}

function canPrintParticipant(p: Participant): boolean {
  return p.status === 'confirmed' || p.status === 'checked_in'
}

async function printBadges(rows: Participant[]) {
  const ids = rows
    .filter(p => p.registration_id && canPrintParticipant(p))
    .map(p => p.registration_id as string)
  if (!ids.length) {
    notifications.error('Choose confirmed participants before printing badges')
    return
  }
  const needsIssue = rows.some(p =>
    p.registration_id
    && ids.includes(p.registration_id)
    && !printableBadgeStatuses.has(p.badge?.status || '')
  )
  badgeBusy.value = true
  try {
    if (needsIssue) {
      if (!props.canIssueBadges) {
        notifications.error('Issue the badge before printing it')
        return
      }
      await badges.issue(props.eventId, { registration_ids: ids })
    }
    if (!props.canPrintBadges) {
      notifications.success('Badges issued for these participants')
      emit('refresh')
      return
    }
    await badges.printPdf(props.eventId, { registration_ids: ids })
    notifications.success('Badge file opened')
    emit('refresh')
  }
  catch {
    notifications.error(badges.error || 'Could not print badges')
  }
  finally {
    badgeBusy.value = false
  }
}

async function revokeBadge(p: Participant) {
  if (!p.badge?.id)
    return
  const reason = window.prompt('Why is this badge being revoked?')
  if (!reason || reason.trim().length < 3)
    return
  badgeBusy.value = true
  try {
    await badges.revoke(props.eventId, [p.badge.id], reason.trim())
    notifications.success('Badge revoked')
    emit('refresh')
  }
  catch {
    notifications.error(badges.error || 'Could not revoke the badge')
  }
  finally {
    badgeBusy.value = false
  }
}

function rowActions(p: Participant) {
  const actions = [
    { label: 'View details', icon: 'i-lucide-eye', onSelect: () => openDetail(p) },
    {
      label: checkInBusyId.value === p.id ? 'Checking in…' : 'Manual check-in',
      icon: 'i-lucide-check',
      disabled: checkInBusyId.value === p.id || p.status === 'checked_in',
      onSelect: () => void manualCheckIn(p)
    }
  ]
  if ((props.canPrintBadges || props.canIssueBadges) && canPrintParticipant(p) && p.badge?.status !== 'revoked') {
    actions.push({
      label: badgeBusy.value ? 'Preparing badge…' : 'Print badge',
      icon: 'i-lucide-id-card',
      disabled: badgeBusy.value,
      onSelect: () => void printBadges([p])
    })
  }
  if (props.canRevokeBadges && p.badge?.id && p.badge.status !== 'revoked' && p.badge.status !== 'replaced') {
    actions.push({
      label: 'Revoke badge',
      icon: 'i-lucide-ban',
      disabled: badgeBusy.value,
      onSelect: () => void revokeBadge(p)
    })
  }
  actions.push(
    { label: 'Resend ticket info', icon: 'i-lucide-mail', onSelect: () => resendTicketInfo(p) },
    { label: 'Copy email', icon: 'i-lucide-copy', onSelect: () => void copyEmail(p.email) }
  )
  return actions
}

function participantDisplayId(p: Participant): string {
  const raw = p.ticket.ticket_number || p.id
  const short = raw.slice(-6).toUpperCase()
  return `#${short}`
}

function goPage(p: number) {
  currentPage.value = Math.min(Math.max(1, p), totalPages.value)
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

function exportCsv() {
  const rows = filteredParticipants.value
  const headers = [
    'Name',
    'Email',
    'Phone',
    'Ticket Type',
    'Ticket Number',
    'Registration Id',
    'Confirmation Code',
    'Payment Status',
    'Participant Status',
    'Badge',
    'Check-in Status',
    'Registration Date',
    'Ticket Qty'
  ]
  const lines = [
    headers.join(','),
    ...rows.map((p) => {
      const pay = paymentDisplay(p)
      const cells = [
        `"${getParticipantFullName(p).replace(/"/g, '""')}"`,
        `"${p.email.replace(/"/g, '""')}"`,
        `"${(p.phone || '').replace(/"/g, '""')}"`,
        `"${p.ticket.ticket_type.name.replace(/"/g, '""')}"`,
        `"${p.ticket.ticket_number.replace(/"/g, '""')}"`,
        `"${(p.registration_id || '').replace(/"/g, '""')}"`,
        `"${(p.confirmation_code || '').replace(/"/g, '""')}"`,
        `"${pay.label}"`,
        `"${getStatusLabel(p.status)}"`,
        `"${badgeStatusLabel(p)}"`,
        `"${isCheckedIn(p) ? 'Checked in' : 'Not checked in'}"`,
        `"${formatWhen(p.registered_at)}"`,
        `"1"`
      ]
      return cells.join(',')
    })
  ]
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `attendees-${props.eventId}-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(url)
  notifications.success('CSV exported')
}

function formatWhen(iso: string): string {
  try {
    return new Date(iso).toLocaleString()
  }
  catch {
    return iso
  }
}

function formatDateShort(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
  }
  catch {
    return iso
  }
}

function openDetail(p: Participant) {
  detailParticipant.value = p
}

async function onScanConfirm(payload: TicketScanConfirmation) {
  scanBusy.value = true
  try {
    await registrationStore.checkIn({ qr_token: payload.code })
    notifications.success(payload.attendeeName ? `${payload.attendeeName} checked in` : 'Checked in')
    scanOpen.value = false
    emit('refresh')
  }
  catch {
    notifications.error('Check-in failed')
  }
  finally {
    scanBusy.value = false
  }
}

async function manualCheckIn(p: Participant) {
  if (p.status === 'checked_in') {
    notifications.info('Already checked in')
    return
  }
  checkInBusyId.value = p.id
  try {
    await registrationStore.checkIn({
      ticket_number: p.ticket.ticket_number,
      confirmation_code: p.confirmation_code,
    })
    notifications.success('Checked in')
    emit('refresh')
  }
  catch {
    notifications.error('Check-in failed')
  }
  finally {
    checkInBusyId.value = null
  }
}

function resendTicketInfo(p: Participant) {
  notifications.info({
    title: 'Resend ticket',
    description: `Ticket ${p.ticket.ticket_number}. Email delivery depends on your configured notifications and payment provider.`
  })
}

function orderReference(p: Participant): string {
  return p.confirmation_code || p.registration_id || p.ticket.ticket_number
}
</script>

<template>
  <div class="space-y-8 text-[#0a1120] dark:text-slate-100">
    <!-- Hero -->
    <section class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div class="space-y-2">
        <h2 class="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
          {{ eventTitle || 'Attendee list' }}
        </h2>
        <p class="font-medium text-slate-600 dark:text-slate-400">
          Manage your guest list and track real-time check-ins.
        </p>
      </div>
      <AppButton
        v-if="canEdit"
        icon="qr_code_scanner"
        class="shrink-0"
        @click="scanOpen = true"
      >
        Scan ticket
      </AppButton>
    </section>

    <div
      v-if="registrationsError"
      class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/35 dark:text-red-100"
    >
      <p>{{ registrationsError }}</p>
      <AppButton
        size="sm"
        color="neutral"
        class="mt-3"
        icon="refresh"
        @click="emit('refresh')"
      >
        Retry load
      </AppButton>
    </div>

    <div
      v-if="loadingRegistrations && participants.length === 0"
      class="py-16"
    >
      <LoadingState text="Loading attendee registrations..." />
    </div>

    <EmptyState
      v-else-if="participants.length === 0"
      icon="i-lucide-users"
      title="No ticket holders yet"
      description="When attendees complete a booking for this event, they appear here automatically."
    >
      <template #actions>
        <AppButton
          icon="refresh"
          color="neutral"
          @click="emit('refresh')"
        >
          Refresh list
        </AppButton>
      </template>
    </EmptyState>

    <template v-else>
    <!-- Search + export row -->
    <div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
      <div class="relative max-w-xl flex-1">
        <AppLucideIcon name="search" class="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          v-model="searchQuery"
          type="search"
          placeholder="Search attendees, tickets, or orders..."
          class="w-full rounded-full border-0 bg-[#e8efff]/90 py-2.5 pl-12 pr-4 text-sm text-slate-900 shadow-inner outline-none ring-1 ring-slate-200/60 placeholder:text-slate-500/70 focus:ring-2 focus:ring-primary-500/20 dark:bg-slate-800/90 dark:text-white dark:ring-slate-700 dark:placeholder:text-slate-500"
          autocomplete="off"
        >
      </div>
      <AppButton
        icon="refresh"
        color="neutral"
        class="shrink-0 self-start !rounded-full !px-5 !py-2.5 !text-sm"
        :loading="loadingRegistrations"
        @click="emit('refresh')"
      >
        Refresh
      </AppButton>
      <AppButton
        v-if="canPrintBadges || canIssueBadges"
        icon="i-lucide-id-card"
        color="neutral"
        class="shrink-0 self-start !rounded-full !px-5 !py-2.5 !text-sm"
        :loading="badgeBusy"
        @click="printBadges(filteredParticipants)"
      >
        Print badges
      </AppButton>
      <AppButton
        icon="download"
        class="shrink-0 self-start !rounded-full !px-6 !py-2.5 !text-sm !font-bold !shadow-xl !shadow-primary-500/20"
        @click="exportCsv"
      >
        Export CSV
      </AppButton>
    </div>

    <!-- Filters -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div class="flex flex-wrap items-center gap-3">
        <AppSingleSelect
          v-model="selectedTicketTypeId"
          class="min-w-[11rem]"
          hide-label
          label="Ticket"
          :options="ticketTypeOptions"
          :show-selected-chip="false"
        />
        <AppSingleSelect
          v-model="selectedPayment"
          class="min-w-[10rem]"
          hide-label
          label="Status"
          :options="paymentFilterOptions"
          :show-selected-chip="false"
        />
        <AppSingleSelect
          v-model="selectedCheckIn"
          class="min-w-[10rem]"
          hide-label
          label="Check-in"
          :options="checkInFilterOptions"
          :show-selected-chip="false"
        />
      </div>
      <p class="text-sm font-medium text-slate-600 dark:text-slate-400">
        Showing <span class="font-bold text-slate-900 dark:text-white">{{ filteredParticipants.length.toLocaleString() }}</span>
        attendees
      </p>
    </div>

    <!-- Table -->
    <div
      class="overflow-hidden rounded-3xl border border-slate-200/60 bg-white shadow-2xl shadow-primary-500/5 dark:border-slate-800 dark:bg-slate-900"
    >
      <div class="overflow-x-auto">
        <table class="w-full border-collapse text-left">
          <thead class="sticky top-0 z-20 bg-[#e8efff]/95 backdrop-blur-sm dark:bg-slate-800/95">
            <tr>
              <th class="px-6 py-4 text-xs font-extrabold uppercase tracking-widest text-slate-500 dark:text-slate-400 sm:px-8">
                Name
              </th>
              <th class="min-w-[140px] px-4 py-4 text-xs font-extrabold uppercase tracking-widest text-slate-500 dark:text-slate-400 sm:px-6">
                Email
              </th>
              <th class="min-w-[100px] px-4 py-4 text-xs font-extrabold uppercase tracking-widest text-slate-500 dark:text-slate-400 sm:px-6">
                Phone
              </th>
              <th class="min-w-[100px] px-4 py-4 text-xs font-extrabold uppercase tracking-widest text-slate-500 dark:text-slate-400 sm:px-6">
                Ticket
              </th>
              <th class="min-w-[120px] px-4 py-4 text-xs font-extrabold uppercase tracking-widest text-slate-500 dark:text-slate-400 sm:px-6">
                Order ref.
              </th>
              <th class="min-w-[100px] px-4 py-4 text-xs font-extrabold uppercase tracking-widest text-slate-500 dark:text-slate-400 sm:px-6">
                Registered
              </th>
              <th class="min-w-[90px] px-4 py-4 text-xs font-extrabold uppercase tracking-widest text-slate-500 dark:text-slate-400 sm:px-6">
                Payment
              </th>
              <th class="min-w-[100px] px-4 py-4 text-xs font-extrabold uppercase tracking-widest text-slate-500 dark:text-slate-400 sm:px-6">
                Status
              </th>
              <th class="min-w-[100px] px-4 py-4 text-xs font-extrabold uppercase tracking-widest text-slate-500 dark:text-slate-400 sm:px-6">
                Badge
              </th>
              <th
                class="min-w-[72px] px-4 py-4 text-center text-xs font-extrabold uppercase tracking-widest text-slate-500 dark:text-slate-400 sm:px-6"
              >
                In
              </th>
              <th
                class="min-w-[72px] px-6 py-4 text-right text-xs font-extrabold uppercase tracking-widest text-slate-500 dark:text-slate-400 sm:px-8"
              >
                Action
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <template v-if="filteredParticipants.length === 0">
              <tr>
                <td
                  colspan="11"
                  class="px-8 py-14 text-center text-sm text-slate-500 dark:text-slate-400"
                >
                  No attendees match your filters.
                </td>
              </tr>
            </template>
            <template v-else>
              <tr
                v-for="p in paginatedParticipants"
                :key="p.id"
                class="group transition-colors hover:bg-primary-500/5"
              >
                <td class="px-6 py-4 sm:px-8">
                  <div class="flex items-center gap-3">
                    <AppAvatar
                      :src="p.user?.avatar ?? null"
                      :alt="getParticipantFullName(p)"
                      size="md"
                      class="shrink-0"
                    />
                    <div class="min-w-0">
                      <p class="text-sm font-bold text-slate-900 dark:text-white">
                        {{ getParticipantFullName(p) }}
                      </p>
                      <p class="text-xs text-slate-500 dark:text-slate-400">
                        {{ participantDisplayId(p) }}
                      </p>
                    </div>
                  </div>
                </td>
                <td class="max-w-[180px] truncate px-4 py-4 text-sm text-slate-600 dark:text-slate-400 sm:px-6">
                  {{ p.email }}
                </td>
                <td class="max-w-[120px] truncate px-4 py-4 text-sm text-slate-600 dark:text-slate-400 sm:px-6">
                  {{ p.phone || '—' }}
                </td>
                <td class="px-4 py-4 sm:px-6">
                  <span
                    class="inline-block max-w-[140px] truncate rounded-full px-3 py-1 text-[10px] font-extrabold uppercase tracking-tight"
                    :class="ticketBadgeClass(p.ticket.ticket_type.name)"
                  >
                    {{ p.ticket.ticket_type.name }}
                  </span>
                </td>
                <td class="max-w-[140px] truncate px-4 py-4 font-mono text-xs text-slate-700 dark:text-slate-300 sm:px-6">
                  {{ orderReference(p) }}
                </td>
                <td class="whitespace-nowrap px-4 py-4 text-xs text-slate-600 dark:text-slate-400 sm:px-6">
                  {{ formatDateShort(p.registered_at) }}
                </td>
                <td class="px-4 py-4 sm:px-6">
                  <div class="flex items-center gap-2">
                    <div
                      class="h-2 w-2 shrink-0 rounded-full"
                      :class="paymentDisplay(p).dot"
                    />
                    <span
                      class="text-xs font-semibold sm:text-sm"
                      :class="paymentDisplay(p).labelClass"
                    >
                      {{ paymentDisplay(p).label }}
                    </span>
                  </div>
                </td>
                <td class="px-4 py-4 text-xs font-semibold text-slate-700 dark:text-slate-300 sm:px-6">
                  {{ getStatusLabel(p.status) }}
                </td>
                <td class="px-4 py-4 text-xs font-semibold capitalize text-slate-700 dark:text-slate-300 sm:px-6">
                  {{ badgeStatusLabel(p) }}
                </td>
                <td class="px-4 py-4 text-center sm:px-6">
                  <div class="flex justify-center">
                    <AppLucideIcon
                      v-if="isCheckedIn(p)"
                      name="check_circle"
                      class="text-2xl text-emerald-500"
                    />
                    <AppLucideIcon
                      v-else
                      name="circle"
                      class="text-2xl text-slate-300 dark:text-slate-600"
                    />
                  </div>
                </td>
                <td class="px-6 py-4 text-right sm:px-8">
                  <TableRowActions :actions="rowActions(p)" />
                </td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>

      <div
        v-if="filteredParticipants.length > 0"
        class="flex flex-col gap-4 border-t border-slate-200/60 bg-[#e8efff]/30 px-6 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-8 dark:border-slate-800 dark:bg-slate-800/30"
      >
        <span class="text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">
          Page {{ currentPage }} of {{ totalPages }}
        </span>
        <div class="flex gap-2">
          <button
            type="button"
            class="rounded-xl border border-slate-200/80 p-2 transition-colors hover:bg-[#e8efff] disabled:cursor-not-allowed disabled:opacity-30 dark:border-slate-700 dark:hover:bg-slate-800"
            :disabled="currentPage <= 1"
            aria-label="Previous page"
            @click="goPage(currentPage - 1)"
          >
            <AppLucideIcon name="chevron_left" />
          </button>
          <button
            type="button"
            class="rounded-xl border border-slate-200/80 p-2 transition-colors hover:bg-[#e8efff] disabled:cursor-not-allowed disabled:opacity-30 dark:border-slate-700 dark:hover:bg-slate-800"
            :disabled="currentPage >= totalPages"
            aria-label="Next page"
            @click="goPage(currentPage + 1)"
          >
            <AppLucideIcon name="chevron_right" />
          </button>
        </div>
      </div>
    </div>

    <!-- Stats bento -->
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div
        class="rounded-3xl border border-slate-200/60 bg-white p-6 shadow-xl shadow-primary-500/5 dark:border-slate-800 dark:bg-slate-900"
      >
        <p class="mb-2 text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">
          Check-in rate
        </p>
        <div class="flex flex-wrap items-baseline gap-2">
          <h4 class="text-3xl font-extrabold text-primary-500">
            {{ stats.rate }}%
          </h4>
          <span class="text-xs font-bold text-emerald-600 dark:text-emerald-400">
            {{ stats.checkedIn }} of {{ stats.total }} in
          </span>
        </div>
      </div>

      <div
        class="rounded-3xl border border-slate-200/60 bg-white p-6 shadow-xl shadow-primary-500/5 dark:border-slate-800 dark:bg-slate-900"
      >
        <p class="mb-2 text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">
          VIP remaining
        </p>
        <div class="flex flex-wrap items-baseline gap-2">
          <h4 class="text-3xl font-extrabold text-[#7b2f86] dark:text-fuchsia-300">
            {{ vipTotalSold ? vipRemaining : '—' }}
          </h4>
          <span class="text-xs font-bold text-slate-500 dark:text-slate-400">
            <template v-if="vipTotalSold">
              of {{ vipTotalSold }} VIP
            </template>
            <template v-else>
              No VIP tickets
            </template>
          </span>
        </div>
      </div>

      <div
        class="rounded-3xl border border-slate-200/60 bg-white p-6 shadow-xl shadow-primary-500/5 dark:border-slate-800 dark:bg-slate-900"
      >
        <p class="mb-2 text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">
          Revenue
        </p>
        <div class="flex flex-wrap items-baseline gap-2">
          <h4 class="text-3xl font-extrabold text-slate-900 dark:text-white">
            {{ formatCompactRevenue(revenueTotal, primaryCurrency) }}
          </h4>
          <span
            class="text-xs font-bold"
            :class="goalReached ? 'text-primary-500' : 'text-slate-500 dark:text-slate-400'"
          >
            {{ goalReached ? 'Goal reached' : 'Paid registrations' }}
          </span>
        </div>
      </div>

      <button
        v-if="canEdit"
        type="button"
        class="flex flex-col justify-center rounded-3xl bg-primary-500 p-6 text-left text-white shadow-xl shadow-primary-500/20"
        @click="scanOpen = true"
      >
        <p class="mb-1 text-xs font-bold uppercase tracking-widest text-white/80">
          Door
        </p>
        <p class="text-sm font-bold">
          Scan a ticket QR
        </p>
        <p class="mt-2 text-xs text-white/80">
          Verify the pass, then check the guest in.
        </p>
      </button>
    </div>

    </template>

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
          <p class="text-sm text-slate-500 dark:text-slate-400">
            {{ detailParticipant.email }}
          </p>
        </header>
        <dl class="grid gap-3 rounded-xl border border-slate-200/80 bg-slate-50/80 p-4 text-sm dark:border-slate-700 dark:bg-slate-800/40">
          <div class="flex justify-between gap-4">
            <dt class="text-slate-500 dark:text-slate-400">
              Phone
            </dt>
            <dd class="font-medium text-slate-900 dark:text-white">
              {{ detailParticipant.phone || '—' }}
            </dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt class="text-slate-500 dark:text-slate-400">
              Ticket
            </dt>
            <dd class="font-medium text-slate-900 dark:text-white">
              {{ detailParticipant.ticket.ticket_type.name }}
            </dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt class="text-slate-500 dark:text-slate-400">
              Ticket number
            </dt>
            <dd class="font-mono text-xs font-medium text-slate-900 dark:text-white">
              {{ detailParticipant.ticket.ticket_number }}
            </dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt class="text-slate-500 dark:text-slate-400">
              Order reference
            </dt>
            <dd class="font-mono text-xs font-medium text-slate-900 dark:text-white">
              {{ orderReference(detailParticipant) }}
            </dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt class="text-slate-500 dark:text-slate-400">
              Payment
            </dt>
            <dd class="font-medium text-slate-900 dark:text-white">
              {{ paymentDisplay(detailParticipant).label }}
            </dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt class="text-slate-500 dark:text-slate-400">
              Status
            </dt>
            <dd class="font-medium text-slate-900 dark:text-white">
              {{ getStatusLabel(detailParticipant.status) }}
            </dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt class="text-slate-500 dark:text-slate-400">
              Registered
            </dt>
            <dd class="font-medium text-slate-900 dark:text-white">
              {{ formatWhen(detailParticipant.registered_at) }}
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
            v-if="canEdit"
            size="sm"
            :disabled="detailParticipant.status === 'checked_in'"
            @click="manualCheckIn(detailParticipant)"
          >
            Check in
          </AppButton>
        </div>
      </div>
    </AppModal>

    <TicketCheckInScanner
      v-model="scanOpen"
      :event-id="eventId"
      :loading="scanBusy"
      @confirm="onScanConfirm"
    />
  </div>
</template>
