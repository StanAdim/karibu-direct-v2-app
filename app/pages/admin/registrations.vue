<script setup lang="ts">
import { useDebounceFn } from '@vueuse/core'
import { format, formatDistanceToNow } from 'date-fns'
import type { AdminRegistrationRow, ExportLaunchContext } from '~/types'

definePageMeta({
  layout: 'admin',
  middleware: 'admin'
})

const store = useAdminStore()
const notifications = useNotifications()
const adminHeaderSearch = useState<string>('adminHeaderSearch', () => '')
const router = useRouter()

const status = ref('')
const page = ref(1)
const size = ref(15)
const selected = ref<AdminRegistrationRow | null>(null)
const syncLoading = ref(false)

const data = computed(() => store.registrations)
const items = computed(() => data.value?.items || [])
const loading = computed(() => store.registrationsLoading)

const statusTabs = [
  { label: 'All', value: '' },
  { label: 'Confirmed', value: 'confirmed' },
  { label: 'Pending', value: 'pending' },
  { label: 'Checked in', value: 'checked_in' },
  { label: 'Waitlisted', value: 'waitlisted' },
  { label: 'Cancelled', value: 'cancelled' }
] as const

const sizeOptions = [
  { value: '15', label: '15 / page' },
  { value: '25', label: '25 / page' },
  { value: '50', label: '50 / page' },
  { value: '100', label: '100 / page' }
]

const sizeModel = computed({
  get: () => String(size.value),
  set: (value: string | null) => {
    const next = Number(value)
    size.value = Number.isFinite(next) && next > 0 ? next : 15
  }
})

const activeStatusLabel = computed(() =>
  statusTabs.find(tab => tab.value === status.value)?.label || 'All'
)

const uniqueEventsOnPage = computed(() => {
  const ids = new Set(items.value.map(row => row.event_id).filter(Boolean))
  return ids.size
})

const hasActiveFilters = computed(() =>
  Boolean(status.value || adminHeaderSearch.value.trim())
)

const exportContext = computed<ExportLaunchContext>(() => ({
  dataset: 'registrations',
  relatedDatasets: ['participants', 'checkins', 'issued_tickets', 'ticket_types', 'badges', 'registrations_daily'],
  title: 'Export registrations',
  name: `Registrations ${new Date().toISOString().slice(0, 10)}`,
  search: adminHeaderSearch.value.trim() || null,
  filters: { status: status.value ? [status.value] : undefined }
}))

const detailOpen = computed({
  get: () => selected.value != null,
  set: (open: boolean) => {
    if (!open) selected.value = null
  }
})

const lastPage = computed(() => {
  const total = data.value?.total ?? 0
  return Math.max(1, Math.ceil(total / size.value))
})

const skeletonRows = Array.from({ length: 6 }, (_, i) => i)

async function load(opts?: { silent?: boolean }) {
  if (!opts?.silent) syncLoading.value = true
  try {
    await store.fetchRegistrations({
      page: page.value,
      size: size.value,
      status: status.value || undefined,
      search: adminHeaderSearch.value || undefined
    })
  }
  finally {
    syncLoading.value = false
  }
}

function filterByStatus(next: string) {
  status.value = status.value === next ? '' : next
}

function clearFilters() {
  status.value = ''
  adminHeaderSearch.value = ''
  page.value = 1
}

function openRow(row: AdminRegistrationRow) {
  selected.value = row
}

function goToEvent(eventId: string) {
  void router.push(`/admin/events/${eventId}`)
}

function copyText(value: string, label: string) {
  if (!value || value === '—') {
    notifications.info(`No ${label.toLowerCase()} to copy`)
    return
  }
  void navigator.clipboard.writeText(value).then(
    () => notifications.success(`${label} copied`),
    () => notifications.error(`Could not copy ${label.toLowerCase()}`)
  )
}

function statusLabel(s: string) {
  return s.replace(/_/g, ' ')
}

function statusClass(s: string) {
  if (s === 'confirmed' || s === 'checked_in') {
    return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
  }
  if (s === 'pending' || s === 'waitlisted') {
    return 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
  }
  if (s === 'cancelled') {
    return 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
  }
  return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
}

function statusIcon(s: string) {
  if (s === 'confirmed') return { icon: 'i-lucide-check-circle', wrap: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400' }
  if (s === 'checked_in') return { icon: 'i-lucide-scan-line', wrap: 'bg-sky-100 text-sky-600 dark:bg-sky-950/50 dark:text-sky-400' }
  if (s === 'pending') return { icon: 'i-lucide-clock', wrap: 'bg-amber-100 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400' }
  if (s === 'waitlisted') return { icon: 'i-lucide-list-ordered', wrap: 'bg-orange-100 text-orange-600 dark:bg-orange-950/50 dark:text-orange-400' }
  if (s === 'cancelled') return { icon: 'i-lucide-x-circle', wrap: 'bg-rose-100 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400' }
  return { icon: 'i-lucide-ticket', wrap: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' }
}

function formatWhen(iso: string) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return format(d, 'MMM d, yyyy · h:mm a')
}

function formatRelative(iso: string) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return formatDistanceToNow(d, { addSuffix: true })
}

function rowActions(row: AdminRegistrationRow) {
  return [
    { label: 'View details', icon: 'i-lucide-panel-right', onSelect: () => openRow(row) },
    { label: 'Open event', icon: 'i-lucide-calendar-days', onSelect: () => goToEvent(row.event_id) },
    { label: 'Copy ticket', icon: 'i-lucide-ticket', onSelect: () => copyText(row.ticket_number, 'Ticket number') },
    { label: 'Copy email', icon: 'i-lucide-mail', onSelect: () => copyText(row.attendee_email, 'Email') }
  ]
}

watch([status, size], () => {
  page.value = 1
  void load()
})

watch(page, () => {
  void load()
})

watch(adminHeaderSearch, useDebounceFn(() => {
  page.value = 1
  void load()
}, 350))

onMounted(() => {
  void load()
})
</script>

<template>
  <div class="space-y-4 pb-6">
    <div class="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
          Registrations
        </h1>
        <p class="mt-1 max-w-2xl text-sm font-medium text-slate-500 dark:text-slate-400">
          Platform-wide ticket ledger. Search by ticket number, attendee, or event — open a row for details and quick actions.
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <AppButton
          v-if="hasActiveFilters"
          color="neutral"
          type="button"
          icon="i-lucide-filter-x"
          @click="clearFilters"
        >
          Clear filters
        </AppButton>
        <AppButton
          color="neutral"
          type="button"
          icon="i-lucide-refresh-cw"
          :loading="syncLoading"
          @click="load()"
        >
          Refresh
        </AppButton>
        <ExportButton :context="exportContext" />
      </div>
    </div>

    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <AdminStatCard
        label="In this view"
        :value="data?.total ?? 0"
        :loading="loading && !items.length"
        icon="i-lucide-ticket"
        :hint="status ? `${activeStatusLabel} filter` : 'All statuses'"
        hint-icon="i-lucide-filter"
        clickable
        @click="status = ''"
      />
      <AdminStatCard
        label="Confirmed"
        :value="data?.confirmed ?? 0"
        :loading="loading && !items.length"
        icon="i-lucide-check-circle"
        icon-wrap="bg-emerald-100 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400"
        hint="Ready to attend"
        hint-icon="i-lucide-badge-check"
        clickable
        @click="filterByStatus('confirmed')"
      />
      <AdminStatCard
        label="Pending"
        :value="data?.pending ?? 0"
        :loading="loading && !items.length"
        icon="i-lucide-clock"
        icon-wrap="bg-amber-100 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400"
        hint="Awaiting confirmation"
        hint-icon="i-lucide-hourglass"
        clickable
        @click="filterByStatus('pending')"
      />
      <AdminStatCard
        label="Checked in"
        :value="data?.checked_in ?? 0"
        :loading="loading && !items.length"
        icon="i-lucide-scan-line"
        icon-wrap="bg-sky-100 text-sky-600 dark:bg-sky-950/50 dark:text-sky-400"
        hint="Scanned at the door"
        hint-icon="i-lucide-badge-check"
        clickable
        @click="filterByStatus('checked_in')"
      />
    </div>

    <div class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5">
      <div class="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
        <div class="flex flex-wrap gap-2">
          <button
            v-for="tab in statusTabs"
            :key="tab.value || 'all'"
            type="button"
            class="rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors"
            :class="status === tab.value
              ? 'border-primary-500 bg-primary-500 text-white shadow-md'
              : 'border-slate-200 bg-white text-slate-700 hover:border-primary-400/50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200'"
            @click="status = tab.value"
          >
            {{ tab.label }}
            <span
              v-if="tab.value === 'confirmed'"
              class="ml-1 opacity-80"
            >{{ data?.confirmed?.toLocaleString() ?? 0 }}</span>
            <span
              v-else-if="tab.value === 'pending'"
              class="ml-1 opacity-80"
            >{{ data?.pending?.toLocaleString() ?? 0 }}</span>
            <span
              v-else-if="tab.value === 'checked_in'"
              class="ml-1 opacity-80"
            >{{ data?.checked_in?.toLocaleString() ?? 0 }}</span>
            <span
              v-else-if="tab.value === 'cancelled'"
              class="ml-1 opacity-80"
            >{{ data?.cancelled?.toLocaleString() ?? 0 }}</span>
          </button>
        </div>
        <div class="flex flex-wrap items-end gap-3">
          <p class="pb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            {{ uniqueEventsOnPage }} event{{ uniqueEventsOnPage === 1 ? '' : 's' }} on this page
            <span v-if="data?.cancelled != null">
              · {{ data.cancelled.toLocaleString() }} cancelled platform-wide
            </span>
          </p>
          <div class="min-w-[9rem]">
            <AppSingleSelect
              v-model="sizeModel"
              label="Rows"
              size="sm"
              placeholder="15 / page"
              :options="sizeOptions"
              :show-selected-chip="false"
            />
          </div>
        </div>
      </div>
      <p
        v-if="adminHeaderSearch.trim()"
        class="mt-3 text-xs font-medium text-amber-700 dark:text-amber-300"
      >
        Searching for “{{ adminHeaderSearch.trim() }}” across ticket numbers, attendees, and events.
      </p>
    </div>

    <div class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <ul class="divide-y divide-slate-100 dark:divide-slate-800 lg:hidden">
        <li
          v-if="loading && !items.length"
          class="space-y-3 px-3 py-4"
        >
          <div
            v-for="n in skeletonRows"
            :key="n"
            class="h-16 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800"
          />
        </li>
        <li
          v-else-if="!items.length"
          class="px-3 py-6"
        >
          <EmptyState
            icon="i-lucide-ticket"
            title="No registrations match"
            :description="hasActiveFilters
              ? 'Try another status, clear the header search, or refresh the ledger.'
              : 'Tickets will appear here as attendees register for events.'"
          >
            <template
              v-if="hasActiveFilters"
              #actions
            >
              <AppButton
                color="neutral"
                icon="i-lucide-filter-x"
                @click="clearFilters"
              >
                Clear filters
              </AppButton>
            </template>
          </EmptyState>
        </li>
        <li
          v-for="row in items"
          v-else
          :key="row.id"
          class="px-3 py-3"
          @click="openRow(row)"
        >
          <div class="flex items-start gap-3">
            <div
              class="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
              :class="statusIcon(row.status).wrap"
            >
              <AppLucideIcon
                :name="statusIcon(row.status).icon"
                :size="16"
              />
            </div>
            <div class="min-w-0 flex-1">
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <p class="truncate text-sm font-bold text-slate-900 dark:text-white">
                    {{ row.attendee_name }}
                  </p>
                  <p class="truncate text-xs text-slate-500">
                    {{ row.attendee_email }}
                  </p>
                </div>
                <span
                  class="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide"
                  :class="statusClass(row.status)"
                >
                  {{ statusLabel(row.status) }}
                </span>
              </div>
              <p class="mt-2 truncate text-sm font-semibold text-slate-700 dark:text-slate-200">
                {{ row.event_title }}
              </p>
              <p class="mt-1 font-mono text-xs text-slate-500">
                {{ row.ticket_number }}
                · {{ row.ticket_type || 'Ticket' }}
                · {{ formatRelative(row.created_at) }}
              </p>
            </div>
          </div>
        </li>
      </ul>

      <div class="hidden overflow-x-auto lg:block">
        <table class="min-w-[980px] w-full text-left text-sm">
          <thead class="bg-slate-50/90 text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:bg-slate-800/50">
            <tr>
              <th class="px-3 py-2">
                Ticket
              </th>
              <th class="px-3 py-2">
                Attendee
              </th>
              <th class="px-3 py-2">
                Event
              </th>
              <th class="px-3 py-2">
                Type
              </th>
              <th class="px-3 py-2">
                Status
              </th>
              <th class="px-3 py-2">
                Issued
              </th>
              <th class="px-3 py-2 text-right">
                More
              </th>
            </tr>
          </thead>
          <tbody>
            <template v-if="loading && !items.length">
              <tr
                v-for="n in skeletonRows"
                :key="`sk-${n}`"
                class="border-t border-slate-100 dark:border-slate-800"
              >
                <td
                  colspan="7"
                  class="px-3 py-2.5"
                >
                  <div class="h-10 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
                </td>
              </tr>
            </template>
            <tr v-else-if="!items.length">
              <td
                colspan="7"
                class="px-3 py-6"
              >
                <EmptyState
                  icon="i-lucide-ticket"
                  title="No registrations match"
                  :description="hasActiveFilters
                    ? 'Try another status, clear the header search, or refresh the ledger.'
                    : 'Tickets will appear here as attendees register for events.'"
                >
                  <template
                    v-if="hasActiveFilters"
                    #actions
                  >
                    <AppButton
                      color="neutral"
                      icon="i-lucide-filter-x"
                      @click="clearFilters"
                    >
                      Clear filters
                    </AppButton>
                  </template>
                </EmptyState>
              </td>
            </tr>
            <tr
              v-for="row in items"
              v-else
              :key="row.id"
              class="cursor-pointer border-t border-slate-100 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50"
              @click="openRow(row)"
            >
              <td class="px-3 py-2.5 align-top">
                <p class="font-mono text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {{ row.ticket_number }}
                </p>
                <p class="mt-0.5 font-mono text-[11px] text-slate-400">
                  {{ row.id.slice(0, 8) }}…
                </p>
              </td>
              <td class="px-3 py-2.5 align-top">
                <p class="font-bold text-slate-900 dark:text-white">
                  {{ row.attendee_name }}
                </p>
                <p class="text-xs text-slate-500">
                  {{ row.attendee_email }}
                </p>
              </td>
              <td class="px-3 py-2.5 align-top">
                <NuxtLink
                  :to="`/admin/events/${row.event_id}`"
                  class="font-semibold text-slate-800 hover:text-primary-600 hover:underline dark:text-slate-200 dark:hover:text-primary-400"
                  @click.stop
                >
                  {{ row.event_title }}
                </NuxtLink>
              </td>
              <td class="px-3 py-2.5 align-top text-slate-600 dark:text-slate-400">
                {{ row.ticket_type || '—' }}
              </td>
              <td class="px-3 py-2.5 align-top">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span
                    class="inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide"
                    :class="statusClass(row.status)"
                  >
                    {{ statusLabel(row.status) }}
                  </span>
                  <span
                    v-if="row.checked_in && row.status !== 'checked_in'"
                    class="inline-flex rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-sky-700 dark:bg-sky-950/40 dark:text-sky-300"
                  >
                    scanned
                  </span>
                </div>
              </td>
              <td class="whitespace-nowrap px-3 py-2.5 align-top">
                <p class="font-semibold text-slate-800 dark:text-slate-100">
                  {{ formatRelative(row.created_at) }}
                </p>
                <p class="text-xs text-slate-500">
                  {{ formatWhen(row.created_at) }}
                </p>
              </td>
              <td
                class="px-3 py-2.5 text-right align-top"
                @click.stop
              >
                <TableRowActions :actions="rowActions(row)" />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <AdminPagination
      :page="page"
      :last-page="lastPage"
      :from="data?.total ? (page - 1) * size + 1 : 0"
      :to="Math.min(page * size, data?.total ?? 0)"
      :total="data?.total ?? 0"
      noun="registrations"
      @page-change="page = $event"
    />

    <AppModal
      v-model="detailOpen"
      max-width="2xl"
      align="top"
    >
      <div
        v-if="selected"
        class="space-y-5 pr-6"
      >
        <div class="flex items-start gap-3">
          <div
            class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
            :class="statusIcon(selected.status).wrap"
          >
            <AppLucideIcon
              :name="statusIcon(selected.status).icon"
              :size="20"
            />
          </div>
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <h2 class="text-xl font-bold text-slate-900 dark:text-white">
                {{ selected.attendee_name }}
              </h2>
              <span
                class="rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide"
                :class="statusClass(selected.status)"
              >
                {{ statusLabel(selected.status) }}
              </span>
              <span
                v-if="selected.checked_in"
                class="rounded-full bg-sky-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-sky-700 dark:bg-sky-950/40 dark:text-sky-300"
              >
                Checked in
              </span>
            </div>
            <p class="mt-1 text-sm text-slate-600 dark:text-slate-300">
              {{ selected.event_title }}
            </p>
            <p class="mt-1 text-xs text-slate-500">
              Issued {{ formatWhen(selected.created_at) }}
              · {{ formatRelative(selected.created_at) }}
            </p>
          </div>
        </div>

        <dl class="grid gap-3 sm:grid-cols-2">
          <div class="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
            <dt class="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Ticket number
            </dt>
            <dd class="mt-1 break-all font-mono text-xs font-semibold text-slate-800 dark:text-slate-200">
              {{ selected.ticket_number }}
            </dd>
          </div>
          <div class="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
            <dt class="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Ticket type
            </dt>
            <dd class="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-200">
              {{ selected.ticket_type || '—' }}
            </dd>
          </div>
          <div class="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
            <dt class="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Attendee email
            </dt>
            <dd class="mt-1 break-all text-sm font-semibold text-slate-800 dark:text-slate-200">
              {{ selected.attendee_email }}
            </dd>
          </div>
          <div class="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
            <dt class="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Registration ID
            </dt>
            <dd class="mt-1 break-all font-mono text-xs text-slate-800 dark:text-slate-200">
              {{ selected.id }}
            </dd>
          </div>
          <div class="rounded-xl bg-slate-50 p-3 sm:col-span-2 dark:bg-slate-800/60">
            <dt class="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Event
            </dt>
            <dd class="mt-1">
              <NuxtLink
                :to="`/admin/events/${selected.event_id}`"
                class="text-sm font-semibold text-primary-600 hover:underline dark:text-primary-400"
              >
                {{ selected.event_title }}
              </NuxtLink>
            </dd>
            <dd class="mt-1 break-all font-mono text-[11px] text-slate-500">
              {{ selected.event_id }}
            </dd>
          </div>
        </dl>

        <div class="flex flex-wrap gap-2">
          <AppButton
            icon="i-lucide-calendar-days"
            :to="`/admin/events/${selected.event_id}`"
          >
            Open event
          </AppButton>
          <AppButton
            color="neutral"
            icon="i-lucide-ticket"
            @click="copyText(selected.ticket_number, 'Ticket number')"
          >
            Copy ticket
          </AppButton>
          <AppButton
            color="neutral"
            icon="i-lucide-mail"
            @click="copyText(selected.attendee_email, 'Email')"
          >
            Copy email
          </AppButton>
          <AppButton
            color="neutral"
            icon="i-lucide-hash"
            @click="copyText(selected.id, 'Registration ID')"
          >
            Copy ID
          </AppButton>
        </div>
      </div>
    </AppModal>
  </div>
</template>
