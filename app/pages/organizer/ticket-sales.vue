<script setup lang="ts">
import { useDebounceFn } from '@vueuse/core'
import { format } from 'date-fns'
import type { ExportLaunchContext } from '~/types'

definePageMeta({
  layout: 'organizer',
  middleware: ['organizer', 'org-permission'],
  orgPermission: 'org.finance.view'
})

const notifications = useNotifications()
const { formatMoney } = useDisplayMoney()
const store = useOrganizerFinanceStore()

const searchQuery = ref('')
const rangePreset = ref<'7' | '30' | '90'>('30')
const selectedEvent = ref('all')
const selectedTicketType = ref('all')
const page = ref(1)
const perPage = 10

const rangeModel = computed({
  get: () => rangePreset.value,
  set: (value: string | null) => {
    rangePreset.value = value === '7' || value === '90' ? value : '30'
  }
})
const eventModel = computed({
  get: () => selectedEvent.value,
  set: (value: string | null) => {
    selectedEvent.value = value || 'all'
  }
})
const ticketModel = computed({
  get: () => selectedTicketType.value,
  set: (value: string | null) => {
    selectedTicketType.value = value || 'all'
  }
})

const rangeOptions = [
  { label: 'Last 7 days', value: '7' },
  { label: 'Last 30 days', value: '30' },
  { label: 'Last 90 days', value: '90' }
]

const finances = computed(() => store.finances)
const summary = computed(() => finances.value?.summary)
const currency = computed(() => summary.value?.currency || 'TZS')

const eventOptions = computed(() => [
  { label: 'All events', value: 'all' },
  ...(finances.value?.events || []).map(e => ({ label: e.title, value: e.id }))
])

const ticketOptions = computed(() => [
  { label: 'All ticket types', value: 'all' },
  ...(finances.value?.ticket_types || []).map(t => ({ label: t.name, value: t.id }))
])

async function load() {
  await store.fetchFinances({
    page: page.value,
    size: perPage,
    tx_type: 'SALE',
    search: searchQuery.value || undefined,
    days: Number(rangePreset.value),
    event_id: selectedEvent.value,
    ticket_type_id: selectedTicketType.value
  })
}

watch([rangePreset, selectedEvent, selectedTicketType], () => {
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

const lastPage = computed(() => Math.max(1, Math.ceil((finances.value?.total ?? 0) / perPage)))
const showingFrom = computed(() => {
  const total = finances.value?.total ?? 0
  if (!total) return 0
  return (page.value - 1) * perPage + 1
})
const showingTo = computed(() => Math.min(page.value * perPage, finances.value?.total ?? 0))

const revenueSeries = computed(() =>
  (summary.value?.series || []).map(p => ({ date: p.date, value: p.revenue }))
)

function formatTxDate(iso: string): { date: string, time: string } {
  try {
    const d = new Date(iso)
    return {
      date: format(d, 'MMM d, yyyy'),
      time: format(d, 'h:mm a')
    }
  }
  catch {
    return { date: iso, time: '' }
  }
}

function copyText(value: string, label: string): void {
  void navigator.clipboard.writeText(value).then(
    () => notifications.success(`${label} copied`),
    () => notifications.error(`Could not copy ${label.toLowerCase()}`)
  )
}

const exportContext = computed<ExportLaunchContext>(() => {
  const to = new Date()
  const from = new Date()
  from.setDate(to.getDate() - Number(rangePreset.value))
  return {
    dataset: 'ticket_sales',
    relatedDatasets: ['orders', 'payments', 'revenue_daily', 'registrations_daily', 'outstanding_payments'],
    title: 'Export ticket sales',
    name: `Ticket sales ${format(to, 'yyyy-MM-dd')}`,
    search: searchQuery.value || null,
    dateRange: { from: format(from, 'yyyy-MM-dd'), to: format(to, 'yyyy-MM-dd') },
    filters: {
      event_id: selectedEvent.value === 'all' ? undefined : selectedEvent.value,
      ticket_type_id: selectedTicketType.value === 'all' ? undefined : selectedTicketType.value
    },
    eventOptions: (finances.value?.events || []).map(e => ({ label: e.title, value: e.id }))
  }
})

function ticketBadgeClass(name: string): string {
  const n = name.toLowerCase()
  if (n.includes('vip')) return 'bg-fuchsia-100 text-fuchsia-800 dark:bg-fuchsia-950/40 dark:text-fuchsia-200'
  if (n.includes('early')) return 'bg-primary-500/15 text-primary-800 dark:text-primary-200'
  return 'bg-sky-50 text-sky-800 dark:bg-sky-950/40 dark:text-sky-200'
}
</script>

<template>
  <div class="space-y-6 pb-6">
    <OrganizerWorkspaceHeader
      eyebrow="Sales"
      title="Ticket sales"
      description="Live ticket payments across your events. Filter by window, event, or ticket type."
    >
      <template #actions>
        <AppButton
          color="neutral"
          size="sm"
          icon="refresh"
          :loading="store.financesLoading"
          @click="load"
        >
          Refresh
        </AppButton>
        <ExportButton :context="exportContext" color="primary" />
      </template>
    </OrganizerWorkspaceHeader>

    <div
      v-if="store.financesError"
      class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/35 dark:text-red-100"
    >
      {{ store.financesError }}
    </div>

    <section class="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <OrganizerMetricCard
        label="Gross revenue"
        icon="monetization_on"
        :value="store.financesLoading && !summary ? '—' : formatMoney(summary?.total_revenue ?? 0, currency)"
        helper="Successful captures in this window"
        :loading="store.financesLoading && !summary"
      />
      <OrganizerMetricCard
        label="Net after fees"
        icon="account_balance"
        :value="store.financesLoading && !summary ? '—' : formatMoney(summary?.net_revenue ?? 0, currency)"
        :helper="`${formatMoney(summary?.platform_fees ?? 0, currency)} platform fees`"
        :loading="store.financesLoading && !summary"
      />
      <OrganizerMetricCard
        label="Tickets sold"
        icon="i-lucide-ticket"
        :value="store.financesLoading && !summary ? '—' : (summary?.tickets_sold ?? 0).toLocaleString()"
        :helper="`${summary?.failed_count ?? 0} failed payments`"
        :loading="store.financesLoading && !summary"
      />
    </section>

    <section class="grid grid-cols-1 gap-5 lg:grid-cols-3">
      <OrganizerAnalyticsChart
        class="lg:col-span-2"
        title="Revenue trend"
        subtitle="Successful ticket payments in the selected window"
        :series="revenueSeries"
      />
      <article class="rounded-xl border border-primary-500/10 bg-white p-4 shadow-sm dark:bg-slate-900">
        <h2 class="text-sm font-bold text-slate-900 dark:text-white">
          By ticket type
        </h2>
        <p class="mt-1 text-xs text-slate-500">
          Registrations in this window
        </p>
        <ul
          v-if="(finances?.ticket_types || []).length"
          class="mt-4 space-y-3"
        >
          <li
            v-for="slice in finances?.ticket_types"
            :key="slice.id"
            class="flex items-center justify-between gap-3 text-sm"
          >
            <span class="truncate font-medium text-slate-700 dark:text-slate-200">
              {{ slice.name }}
            </span>
            <span class="shrink-0 font-semibold text-slate-900 dark:text-white">
              {{ slice.tickets.toLocaleString() }}
            </span>
          </li>
        </ul>
        <p
          v-else
          class="mt-6 text-sm text-slate-500"
        >
          No ticket mix yet.
        </p>
      </article>
    </section>

    <section class="rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div class="flex flex-col gap-3 border-b border-slate-100 px-4 py-4 sm:px-6 dark:border-slate-800">
        <div class="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 class="text-base font-semibold text-slate-900 dark:text-white">
              Transactions
            </h2>
            <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Incoming ticket payments only.
            </p>
          </div>
          <div class="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-2 lg:max-w-3xl">
            <AppSearchInput
              v-model="searchQuery"
              class="min-w-[12rem] flex-1"
              placeholder="Search customer, event, or reference"
            />
            <AppSingleSelect
              v-model="rangeModel"
              class="min-w-[10rem]"
              hide-label
              label="Range"
              :options="rangeOptions"
              :show-selected-chip="false"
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
              class="min-w-[12rem]"
              hide-label
              label="Ticket type"
              :options="ticketOptions"
              :show-selected-chip="false"
            />
          </div>
        </div>
      </div>

      <div class="overflow-x-auto">
        <table class="min-w-full text-left text-sm">
          <thead class="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:bg-slate-800/80 dark:text-slate-400">
            <tr>
              <th class="px-4 py-3 sm:px-6">
                Date
              </th>
              <th class="px-4 py-3 sm:px-6">
                Customer
              </th>
              <th class="px-4 py-3 sm:px-6">
                Event
              </th>
              <th class="px-4 py-3 sm:px-6">
                Ticket
              </th>
              <th class="px-4 py-3 sm:px-6">
                Method
              </th>
              <th class="px-4 py-3 text-right sm:px-6">
                Amount
              </th>
              <th class="px-4 py-3 text-right sm:px-6">
                Action
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-if="store.financesLoading && !finances?.transactions.length">
              <td
                colspan="7"
                class="px-4 py-10"
              >
                <LoadingState text="Loading ticket sales..." />
              </td>
            </tr>
            <tr v-else-if="!finances?.transactions.length">
              <td
                colspan="7"
                class="px-4 py-10"
              >
                <EmptyState
                  icon="i-lucide-ticket"
                  title="No ticket sales yet"
                  description="Completed checkouts for your events will appear here."
                >
                  <template #actions>
                    <AppButton
                      to="/organizer/events"
                      size="sm"
                    >
                      Open events
                    </AppButton>
                  </template>
                </EmptyState>
              </td>
            </tr>
            <tr
              v-for="tx in finances?.transactions || []"
              v-else
              :key="tx.payment_id"
              class="hover:bg-slate-50 dark:hover:bg-slate-800/60"
            >
              <td class="whitespace-nowrap px-4 py-3 sm:px-6">
                <p class="font-medium text-slate-800 dark:text-slate-100">
                  {{ formatTxDate(tx.date).date }}
                </p>
                <p class="text-[11px] text-slate-400">
                  {{ formatTxDate(tx.date).time }}
                </p>
              </td>
              <td class="px-4 py-3 sm:px-6">
                <div class="flex items-center gap-3">
                  <div class="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-100">
                    {{ tx.entity_initials }}
                  </div>
                  <div class="min-w-0">
                    <p class="truncate font-medium text-slate-900 dark:text-white">
                      {{ tx.customer }}
                    </p>
                    <p class="truncate text-[11px] text-slate-400">
                      {{ tx.customer_email || tx.id }}
                    </p>
                  </div>
                </div>
              </td>
              <td class="max-w-[180px] truncate px-4 py-3 text-slate-600 sm:px-6 dark:text-slate-300">
                {{ tx.event_title || tx.entity }}
              </td>
              <td class="px-4 py-3 sm:px-6">
                <span
                  v-if="tx.ticket_type"
                  class="inline-flex max-w-[140px] truncate rounded-full px-2 py-0.5 text-[11px] font-semibold"
                  :class="ticketBadgeClass(tx.ticket_type)"
                >
                  {{ tx.ticket_type }}
                </span>
                <span
                  v-else
                  class="text-slate-400"
                >—</span>
              </td>
              <td class="px-4 py-3 capitalize text-slate-600 sm:px-6 dark:text-slate-300">
                {{ tx.method || '—' }}
              </td>
              <td class="px-4 py-3 text-right font-semibold text-slate-900 sm:px-6 dark:text-white">
                {{ formatMoney(tx.amount, tx.currency) }}
              </td>
              <td class="px-4 py-3 text-right sm:px-6">
                <TableRowActions
                  :actions="[
                    { label: 'Copy email', icon: 'i-lucide-copy', disabled: !tx.customer_email, onSelect: () => copyText(tx.customer_email || '', 'Email') },
                    { label: 'Copy reference', icon: 'i-lucide-hash', onSelect: () => copyText(tx.id, 'Reference') },
                    { label: 'Open event', icon: 'i-lucide-calendar', to: tx.event_id ? `/organizer/events/${tx.event_id}` : undefined, disabled: !tx.event_id }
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
          :total="finances?.total ?? 0"
          noun="sales"
          @page-change="page = $event"
        />
      </div>
    </section>
  </div>
</template>
