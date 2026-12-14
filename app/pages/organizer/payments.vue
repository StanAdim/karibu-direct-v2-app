<script setup lang="ts">
import { useDebounceFn } from '@vueuse/core'
import { format } from 'date-fns'
import type { ExportLaunchContext, OrganizerTxStatus, OrganizerTxType } from '~/types'

definePageMeta({
  layout: 'organizer',
  middleware: ['organizer', 'org-permission'],
  orgPermission: 'org.finance.view'
})

const notifications = useNotifications()
const { formatMoney } = useDisplayMoney()
const store = useOrganizerFinanceStore()
const { primary } = useOrganizerPayoutMethods()
const methodsPanel = ref<{ openAdd: () => void } | null>(null)

const searchQuery = ref('')
const rangePreset = ref<'30' | '90' | '365'>('30')
const filterType = ref<'all' | OrganizerTxType>('all')
const filterStatus = ref<'all' | OrganizerTxStatus>('all')
const selectedEvent = ref('all')
const page = ref(1)
const perPage = 10

const rangeModel = computed({
  get: () => rangePreset.value,
  set: (value: string | null) => {
    rangePreset.value = value === '90' || value === '365' ? value : '30'
  }
})
const typeModel = computed({
  get: () => filterType.value,
  set: (value: string | null) => {
    filterType.value = value === 'SALE' || value === 'REFUND' ? value : 'all'
  }
})
const statusModel = computed({
  get: () => filterStatus.value,
  set: (value: string | null) => {
    filterStatus.value = value === 'completed' || value === 'pending' || value === 'failed' ? value : 'all'
  }
})
const eventModel = computed({
  get: () => selectedEvent.value,
  set: (value: string | null) => {
    selectedEvent.value = value || 'all'
  }
})

const rangeOptions = [
  { label: 'Last 30 days', value: '30' },
  { label: 'Last 90 days', value: '90' },
  { label: 'Last 12 months', value: '365' }
]
const typeOptions = [
  { label: 'All types', value: 'all' },
  { label: 'Incoming', value: 'SALE' },
  { label: 'Refunds', value: 'REFUND' }
]
const statusOptions = [
  { label: 'All statuses', value: 'all' },
  { label: 'Completed', value: 'completed' },
  { label: 'Pending', value: 'pending' },
  { label: 'Failed', value: 'failed' }
]

const finances = computed(() => store.finances)
const summary = computed(() => finances.value?.summary)
const currency = computed(() => summary.value?.currency || 'TZS')
const eventOptions = computed(() => [
  { label: 'All events', value: 'all' },
  ...(finances.value?.events || []).map(e => ({ label: e.title, value: e.id }))
])

async function load() {
  await store.fetchFinances({
    page: page.value,
    size: perPage,
    tx_type: filterType.value,
    status: filterStatus.value,
    search: searchQuery.value || undefined,
    days: Number(rangePreset.value),
    event_id: selectedEvent.value
  })
}

watch([filterType, filterStatus, rangePreset, selectedEvent], () => {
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

const hasActiveFilters = computed(() =>
  Boolean(searchQuery.value)
  || filterType.value !== 'all'
  || filterStatus.value !== 'all'
  || selectedEvent.value !== 'all'
  || rangePreset.value !== '30'
)

function clearFilters(): void {
  searchQuery.value = ''
  filterType.value = 'all'
  filterStatus.value = 'all'
  selectedEvent.value = 'all'
  rangePreset.value = '30'
}

function scrollToMethods(): void {
  document.getElementById('payout-methods')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

const lastPage = computed(() => Math.max(1, Math.ceil((finances.value?.total ?? 0) / perPage)))
const showingFrom = computed(() => {
  const total = finances.value?.total ?? 0
  if (!total) return 0
  return (page.value - 1) * perPage + 1
})
const showingTo = computed(() => Math.min(page.value * perPage, finances.value?.total ?? 0))

const feePercent = computed(() => {
  const fees = summary.value?.platform_fees ?? 0
  const rev = summary.value?.total_revenue ?? 0
  if (rev <= 0) return 0
  return Math.min(100, (fees / rev) * 100)
})

function formatTxDate(iso: string): { date: string, time: string } {
  try {
    const d = new Date(iso)
    return { date: format(d, 'MMM d, yyyy'), time: format(d, 'h:mm a') }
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

const PAYMENT_STATUS_FOR_EXPORT: Record<string, string> = {
  completed: 'success',
  pending: 'pending',
  failed: 'failed'
}

const exportContext = computed<ExportLaunchContext>(() => {
  const to = new Date()
  const from = new Date()
  from.setDate(to.getDate() - Number(rangePreset.value))
  return {
    dataset: 'payments',
    relatedDatasets: ['orders', 'ticket_sales', 'payment_reconciliation', 'outstanding_payments', 'revenue_daily'],
    title: 'Export payments',
    name: `Payments ${format(to, 'yyyy-MM-dd')}`,
    search: searchQuery.value || null,
    dateRange: { from: format(from, 'yyyy-MM-dd'), to: format(to, 'yyyy-MM-dd') },
    filters: {
      event_id: selectedEvent.value === 'all' ? undefined : selectedEvent.value,
      status: filterStatus.value === 'all' ? undefined : [PAYMENT_STATUS_FOR_EXPORT[filterStatus.value]]
    },
    eventOptions: (finances.value?.events || []).map(e => ({ label: e.title, value: e.id }))
  }
})

function nextSettlementLabel(): string {
  const dates = finances.value?.next_settlement_dates || []
  if (!dates.length) return 'Tuesday and Friday'
  try {
    return dates
      .map(d => format(new Date(`${d}T00:00:00Z`), 'EEE d MMM'))
      .join(' · ')
  }
  catch {
    return dates.join(', ')
  }
}
</script>

<template>
  <div class="space-y-6 pb-6">
    <OrganizerWorkspaceHeader
      eyebrow="Financial overview"
      title="Payments"
      description="Monitor incoming ticket revenue, refunds, and how funds settle to your payout method."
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
        <AppButton
          color="neutral"
          size="sm"
          icon="account_balance"
          @click="scrollToMethods"
        >
          Payout methods
        </AppButton>
        <AppButton
          size="sm"
          icon="payments"
          to="/organizer/payouts"
        >
          Request payout
        </AppButton>
      </template>
    </OrganizerWorkspaceHeader>

    <div
      v-if="store.financesError"
      role="alert"
      class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/35 dark:text-red-100"
    >
      <span>{{ store.financesError }}</span>
      <AppButton
        color="neutral"
        size="sm"
        :loading="store.financesLoading"
        @click="load"
      >
        Try again
      </AppButton>
    </div>

    <section class="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <article class="rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-slate-800 p-6 text-slate-50 shadow-lg lg:col-span-2">
        <div class="flex items-start justify-between gap-4">
          <div>
            <p class="text-xs font-semibold uppercase tracking-[0.16em] text-sky-300">
              Available balance
            </p>
            <p class="mt-3 text-4xl font-extrabold tracking-tight">
              {{ store.financesLoading && !summary ? '—' : formatMoney(summary?.available_balance ?? 0, currency) }}
            </p>
          </div>
          <span class="rounded-full bg-slate-800/70 px-3 py-1 text-[11px] font-semibold text-slate-200">
            Lifetime net
          </span>
        </div>
        <div class="mt-6 grid gap-4 sm:grid-cols-2">
          <div class="rounded-xl bg-slate-900/60 p-4 ring-1 ring-slate-800">
            <p class="text-xs font-medium uppercase tracking-wide text-slate-400">
              Pending
            </p>
            <p class="mt-2 text-lg font-semibold">
              {{ formatMoney(summary?.pending_amount ?? 0, currency) }}
            </p>
            <p class="mt-1 text-[11px] text-slate-500">
              {{ summary?.pending_count ?? 0 }} open checkouts
            </p>
          </div>
          <div class="rounded-xl bg-slate-900/60 p-4 ring-1 ring-slate-800">
            <p class="text-xs font-medium uppercase tracking-wide text-slate-400">
              Captured this window
            </p>
            <p class="mt-2 text-lg font-semibold">
              {{ formatMoney(summary?.total_revenue ?? 0, currency) }}
            </p>
            <p class="mt-1 text-[11px] text-slate-500">
              {{ feePercent.toFixed(1) }}% fees · {{ formatMoney(summary?.refunded_amount ?? 0, currency) }} refunded
            </p>
          </div>
        </div>
        <div
          v-if="!primary && (summary?.available_balance ?? 0) > 0"
          class="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-3"
        >
          <p class="text-xs text-amber-100">
            You have funds ready but no payout method. Add one so settlements know where to go.
          </p>
          <AppButton
            size="sm"
            icon="add"
            @click="methodsPanel?.openAdd()"
          >
            Add method
          </AppButton>
        </div>
        <p class="mt-4 text-[11px] text-slate-500">
          Next settlement windows: {{ nextSettlementLabel() }}.
          <template v-if="primary">
            Payouts are prepared for <span class="font-semibold text-slate-300">{{ primary.name }}</span> after fees.
          </template>
          <template v-else>
            Payouts are prepared from available balance after fees.
          </template>
        </p>
      </article>

      <aside>
        <OrganizerPayoutMethodsPanel ref="methodsPanel" />
      </aside>
    </section>

    <section class="rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div class="flex flex-col gap-3 border-b border-slate-100 px-4 py-4 sm:px-6 dark:border-slate-800">
        <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 class="text-base font-semibold text-slate-900 dark:text-white">
              Transaction history
            </h2>
            <p class="mt-0.5 text-xs text-slate-500">
              Incoming sales and outgoing refunds.
            </p>
          </div>
          <ExportButton :context="exportContext" />
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <AppSearchInput
            v-model="searchQuery"
            class="min-w-[12rem] flex-1"
            placeholder="Search event, customer, or reference"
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
            class="min-w-[11rem]"
            hide-label
            label="Event"
            :options="eventOptions"
            :show-selected-chip="false"
          />
          <AppSingleSelect
            v-model="typeModel"
            class="min-w-[9rem]"
            hide-label
            label="Type"
            :options="typeOptions"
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
          <AppButton
            v-if="hasActiveFilters"
            color="neutral"
            size="sm"
            icon="close"
            @click="clearFilters"
          >
            Clear
          </AppButton>
        </div>
      </div>

      <div class="overflow-x-auto">
        <table class="min-w-full text-left text-sm">
          <thead class="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:bg-slate-800/80 dark:text-slate-400">
            <tr>
              <th class="px-4 py-3 sm:px-6">
                Transaction
              </th>
              <th class="px-4 py-3 sm:px-6">
                Date
              </th>
              <th class="px-4 py-3 sm:px-6">
                Direction
              </th>
              <th class="px-4 py-3 text-right sm:px-6">
                Amount
              </th>
              <th class="px-4 py-3 text-right sm:px-6">
                Status
              </th>
              <th class="px-4 py-3 text-right sm:px-6">
                Action
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-if="store.financesLoading && !finances?.transactions.length">
              <td
                colspan="6"
                class="px-4 py-10"
              >
                <LoadingState text="Loading payments..." />
              </td>
            </tr>
            <tr v-else-if="!finances?.transactions.length">
              <td
                colspan="6"
                class="px-4 py-10"
              >
                <EmptyState
                  icon="i-lucide-credit-card"
                  :title="hasActiveFilters ? 'No payments match these filters' : 'No payments in this window'"
                  :description="hasActiveFilters
                    ? 'Try a wider date range or clear the filters.'
                    : 'Ticket checkouts and refunds for your events will show here.'"
                />
                <div
                  v-if="hasActiveFilters"
                  class="mt-3 flex justify-center"
                >
                  <AppButton
                    color="neutral"
                    size="sm"
                    @click="clearFilters"
                  >
                    Clear filters
                  </AppButton>
                </div>
              </td>
            </tr>
            <tr
              v-for="tx in finances?.transactions || []"
              v-else
              :key="tx.payment_id"
              class="hover:bg-slate-50 dark:hover:bg-slate-800/60"
            >
              <td class="px-4 py-3 sm:px-6">
                <p class="font-medium text-slate-900 dark:text-white">
                  {{ tx.event_title || tx.entity }}
                </p>
                <p class="text-[11px] text-slate-400">
                  {{ tx.customer }} · {{ tx.id }}
                </p>
                <p
                  v-if="tx.method"
                  class="mt-0.5 inline-flex items-center gap-1 text-[11px] text-slate-400"
                >
                  <AppLucideIcon
                    name="credit_card"
                    class="text-[12px]"
                  />
                  {{ tx.method }}
                </p>
              </td>
              <td class="px-4 py-3 text-slate-600 sm:px-6 dark:text-slate-300">
                <p class="font-medium">
                  {{ formatTxDate(tx.date).date }}
                </p>
                <p class="text-[11px] text-slate-400">
                  {{ formatTxDate(tx.date).time }}
                </p>
              </td>
              <td class="px-4 py-3 sm:px-6">
                <span
                  class="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold"
                  :class="tx.type === 'SALE'
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200'
                    : 'bg-amber-50 text-amber-700 dark:bg-amber-900/40 dark:text-amber-200'"
                >
                  <AppLucideIcon
                    :name="tx.type === 'SALE' ? 'arrow_downward' : 'arrow_upward'"
                    class="mr-0.5 text-[14px]"
                  />
                  {{ tx.type === 'SALE' ? 'Incoming' : 'Refund' }}
                </span>
              </td>
              <td class="px-4 py-3 text-right font-semibold sm:px-6">
                <span :class="tx.type === 'SALE' ? 'text-emerald-600 dark:text-emerald-300' : 'text-amber-600 dark:text-amber-300'">
                  {{ formatMoney(tx.amount, tx.currency) }}
                </span>
              </td>
              <td class="px-4 py-3 text-right sm:px-6">
                <StatusBadge
                  :status="tx.status"
                  size="sm"
                />
              </td>
              <td class="px-4 py-3 text-right sm:px-6">
                <TableRowActions
                  :actions="[
                    { label: 'Copy reference', icon: 'i-lucide-copy', onSelect: () => copyText(tx.id, 'Reference') },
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
          noun="transactions"
          @page-change="page = $event"
        />
      </div>
    </section>
  </div>
</template>
