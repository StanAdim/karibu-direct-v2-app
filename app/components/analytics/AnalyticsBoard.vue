<script setup lang="ts">
import type { AnalyticsAudience, ExportLaunchContext } from '~/types'

const props = defineProps<{
  audience: AnalyticsAudience
  heading: string
  description: string
  lockedEventId?: string
}>()

const notifications = useNotifications()
const dash = useAnalyticsDashboard(props.audience)
const {
  snapshot,
  table,
  loading,
  tableLoading,
  error,
  upgradeHref,
  query,
  page,
  refresh,
  downloadExport,
  kpis,
  breakdown,
  ranking
} = dash

const subscriptionHoldError = computed(() =>
  Boolean(upgradeHref.value)
  && /active (organizer )?subscription is required/i.test(error.value || '')
)

if (props.lockedEventId) {
  query.event_id = props.lockedEventId
}

const lastPage = computed(() => {
  const total = table.value?.total ?? 0
  return Math.max(1, Math.ceil(total / (table.value?.size || 10)))
})

watch(
  () => [query.days, query.event_id, query.registration_status, query.participation_type, query.group_by],
  () => {
    page.value = 1
    void refresh()
  }
)

watch(page, () => {
  void dash.loadEventTable()
})

onMounted(() => {
  void refresh()
})

const overviewKeys = computed(() => {
  const keys = ['events_total', 'events_upcoming', 'events_ongoing', 'events_completed']
  if (props.audience === 'admin') {
    keys.push('organisers_registered', 'organisers_active', 'events_created')
  }
  return keys
})

const audienceKeys = ['registrations', 'unique_attendees', 'checkout_conversion']
const attendanceKeys = ['checkins', 'no_shows']
const engagementKeys = ['feedback', 'session_participation', 'workshop_registrations', 'networking_scans']
const financeKeys = computed(() => {
  const keys = ['revenue', 'outstanding', 'refunds', 'payment_success_rate']
  if (props.audience === 'admin') keys.push('platform_fees')
  return keys
})

async function onExport(format: 'csv' | 'xlsx') {
  try {
    await downloadExport(format)
    notifications.success({ title: 'Export started', description: `Downloading ${format.toUpperCase()} report.` })
  }
  catch {
    notifications.error({ title: 'Export failed', description: 'Could not download the report.' })
  }
}

function isoDay(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

const exportContext = computed<ExportLaunchContext>(() => {
  const to = new Date()
  const from = new Date()
  from.setDate(to.getDate() - Number(query.days || 30))
  const related = ['revenue_daily', 'registrations_daily', 'event_attendance', 'payment_reconciliation', 'outstanding_payments']
  if (props.audience === 'admin') related.push('platform_usage', 'organiser_activity')
  return {
    dataset: 'event_performance',
    relatedDatasets: related,
    title: 'Export analytics report',
    name: `${props.heading} ${isoDay(to)}`,
    eventId: query.event_id ?? null,
    dateRange: { from: isoDay(from), to: isoDay(to) }
  }
})

function printReport() {
  window.print()
}

const activitySeries = computed(() => snapshot.value?.series.activity ?? [])
const capturedNotes = computed(() => (snapshot.value?.unsupported ?? []).map(item => item.note))

const selectClass = 'w-full min-w-[11.5rem] sm:w-auto sm:min-w-[13rem]'

const eventModel = computed({
  get: () => query.event_id || 'all',
  set: (value: string | null) => {
    query.event_id = !value || value === 'all' ? undefined : value
  }
})

const daysModel = computed({
  get: () => String(query.days ?? 90),
  set: (value: string | null) => {
    query.days = Number(value || 90)
  }
})

const groupByModel = computed({
  get: () => query.group_by || 'day',
  set: (value: string | null) => {
    query.group_by = (value === 'week' || value === 'month' ? value : 'day')
  }
})

const statusModel = computed({
  get: () => query.registration_status || 'all',
  set: (value: string | null) => {
    query.registration_status = !value || value === 'all' ? undefined : value
  }
})

const participationModel = computed({
  get: () => query.participation_type || 'all',
  set: (value: string | null) => {
    query.participation_type = !value || value === 'all' ? undefined : value
  }
})

const eventOptions = computed(() => [
  { label: 'All events', value: 'all' },
  ...(snapshot.value?.events || []).map(event => ({
    label: event.name,
    value: event.id
  }))
])

const daysOptions = [
  { label: 'Last 7 days', value: '7' },
  { label: 'Last 30 days', value: '30' },
  { label: 'Last 90 days', value: '90' },
  { label: 'Last 12 months', value: '365' }
]

const groupByOptions = [
  { label: 'Daily', value: 'day' },
  { label: 'Weekly', value: 'week' },
  { label: 'Monthly', value: 'month' }
]

const statusOptions = [
  { label: 'All registration statuses', value: 'all' },
  { label: 'Confirmed', value: 'confirmed' },
  { label: 'Pending', value: 'pending' },
  { label: 'Waitlisted', value: 'waitlisted' },
  { label: 'Cancelled', value: 'cancelled' },
  { label: 'Checked in', value: 'checked_in' }
]

const { options: sessionTypeOptions } = useReferenceCatalog('session_type')
const participationOptions = computed(() => [
  { label: 'All session types', value: 'all' },
  ...sessionTypeOptions.value.map(o => ({ label: o.label, value: o.value }))
])
</script>

<template>
  <div
    :class="audience === 'admin' ? 'space-y-4 pb-6 print:space-y-4' : 'space-y-8 pb-16 print:space-y-6'"
  >
    <div class="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between print:block">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
          {{ heading }}
        </h1>
        <p class="mt-1 max-w-2xl text-sm font-medium text-slate-500 dark:text-slate-400">
          {{ description }}
        </p>
      </div>
      <div class="flex flex-wrap items-end gap-2 print:hidden">
        <AppSingleSelect
          v-if="audience === 'organizer' && !lockedEventId"
          v-model="eventModel"
          :class="selectClass"
          hide-label
          label="Event"
          placeholder="All events"
          :options="eventOptions"
          :show-selected-chip="false"
          searchable
          search-placeholder="Search events…"
        />
        <AppSingleSelect
          v-model="daysModel"
          :class="selectClass"
          hide-label
          label="Date range"
          placeholder="Last 90 days"
          :options="daysOptions"
          :show-selected-chip="false"
        />
        <AppSingleSelect
          v-model="groupByModel"
          :class="selectClass"
          hide-label
          label="Grouping"
          placeholder="Daily"
          :options="groupByOptions"
          :show-selected-chip="false"
        />
        <AppSingleSelect
          v-model="statusModel"
          :class="selectClass"
          hide-label
          label="Registration status"
          placeholder="All registration statuses"
          :options="statusOptions"
          :show-selected-chip="false"
        />
        <AppSingleSelect
          v-model="participationModel"
          :class="selectClass"
          hide-label
          label="Session type"
          placeholder="All session types"
          :options="participationOptions"
          :show-selected-chip="false"
        />
        <button
          type="button"
          class="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-800 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          @click="onExport('csv')"
        >
          CSV
        </button>
        <button
          type="button"
          class="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-800 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          @click="onExport('xlsx')"
        >
          Excel
        </button>
        <ExportButton :context="exportContext" label="Full report" size="md" />
        <button
          type="button"
          class="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white shadow-md dark:bg-white dark:text-slate-900"
          @click="printReport"
        >
          Print / PDF
        </button>
      </div>
    </div>

    <div
      v-if="error"
      class="flex flex-col gap-3 rounded-2xl border px-4 py-3 text-sm font-medium sm:flex-row sm:items-center sm:justify-between"
      :class="subscriptionHoldError
        ? 'border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-100'
        : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200'"
    >
      <p>{{ error }}</p>
      <NuxtLink
        v-if="upgradeHref"
        :to="upgradeHref"
        class="inline-flex shrink-0 items-center justify-center rounded-xl px-4 py-2 text-sm font-bold"
        :class="subscriptionHoldError
          ? 'bg-amber-800 text-white dark:bg-amber-200 dark:text-amber-950'
          : 'bg-rose-800 text-white dark:bg-rose-200 dark:text-rose-950'"
      >
        {{ subscriptionHoldError ? 'View subscription' : 'View plans' }}
      </NuxtLink>
    </div>

    <div
      v-if="loading && !snapshot"
      class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      <div
        v-for="n in 8"
        :key="n"
        class="h-28 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800"
      />
    </div>

    <template v-if="snapshot">
    <section>
      <h2 class="mb-3 text-sm font-bold uppercase tracking-wide text-slate-500">
        Overview
      </h2>
      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AnalyticsKpiCard
          v-for="kpi in kpis(overviewKeys)"
          :key="kpi.key"
          :kpi="kpi"
          :loading="loading"
        />
      </div>
    </section>

    <section>
      <h2 class="mb-3 text-sm font-bold uppercase tracking-wide text-slate-500">
        Registrations & audience
      </h2>
      <div class="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <AnalyticsKpiCard
          v-for="kpi in kpis(audienceKeys)"
          :key="kpi.key"
          :kpi="kpi"
          :loading="loading"
        />
      </div>
      <div class="grid gap-4 lg:grid-cols-2">
        <AnalyticsLineChart
          title="Registration, attendance and revenue"
          subtitle="Compared with the selected grouping"
          :series="activitySeries"
          :keys="[
            { key: 'registrations', label: 'Registrations', color: '#2563eb' },
            { key: 'checkins', label: 'Check-ins', color: '#0f766e' },
            { key: 'revenue', label: 'Revenue', color: '#d97706' }
          ]"
        />
        <AnalyticsDonutChart
          title="Registration status"
          :slices="breakdown('registration_status')"
        />
      </div>
    </section>

    <section class="grid gap-4 lg:grid-cols-2">
      <AnalyticsDonutChart
        title="Ticket categories"
        :slices="breakdown('ticket_categories')"
      />
      <AnalyticsBarList
        title="Ticket mix"
        subtitle="Non-cancelled registrations by ticket type"
        :slices="breakdown('ticket_categories')"
      />
    </section>

    <section>
      <h2 class="mb-3 text-sm font-bold uppercase tracking-wide text-slate-500">
        Attendance
      </h2>
      <div class="mb-4 grid gap-4 sm:grid-cols-2">
        <AnalyticsKpiCard
          v-for="kpi in kpis(attendanceKeys)"
          :key="kpi.key"
          :kpi="kpi"
          :loading="loading"
        />
      </div>
      <div class="grid gap-4 lg:grid-cols-2">
        <AnalyticsDonutChart
          title="Attendance vs no-shows"
          :slices="breakdown('attendance')"
        />
        <AnalyticsLineChart
          title="Check-in trend"
          :series="activitySeries"
          :keys="[{ key: 'checkins', label: 'Check-ins', color: '#0f766e' }]"
        />
      </div>
    </section>

    <section>
      <h2 class="mb-3 text-sm font-bold uppercase tracking-wide text-slate-500">
        Sessions & engagement
      </h2>
      <div class="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AnalyticsKpiCard
          v-for="kpi in kpis(engagementKeys)"
          :key="kpi.key"
          :kpi="kpi"
          :loading="loading"
        />
      </div>
      <div class="grid gap-4 lg:grid-cols-2">
        <AnalyticsBarList
          title="Session types"
          :slices="breakdown('session_types')"
        />
        <AnalyticsRankTable
          title="Popular sessions"
          :rows="ranking('top_sessions')"
          :columns="[
            { key: 'event', label: 'Event' },
            { key: 'type', label: 'Type' },
            { key: 'confirmed', label: 'Seats' },
            { key: 'checkins', label: 'Check-ins' },
            { key: 'capacity_utilization', label: 'Capacity %' }
          ]"
        />
      </div>
    </section>

    <section>
      <h2 class="mb-3 text-sm font-bold uppercase tracking-wide text-slate-500">
        Financial performance
      </h2>
      <p class="mb-3 text-xs font-medium text-slate-500">
        Revenue is recognized from successful payment captures, not ticket list prices.
      </p>
      <div class="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <AnalyticsKpiCard
          v-for="kpi in kpis(financeKeys)"
          :key="kpi.key"
          :kpi="kpi"
          :loading="loading"
        />
      </div>
      <AnalyticsLineChart
        v-if="audience === 'admin'"
        class="mb-4"
        title="Revenue vs platform fees"
        subtitle="Successful payments against fees on paid orders, for the selected grouping"
        :series="activitySeries"
        :keys="[
          { key: 'revenue', label: 'Revenue', color: '#1a6cf2' },
          { key: 'fees', label: 'Fees', color: '#7daef9' }
        ]"
        empty-label="No settled payments in this window."
      />
      <div class="grid gap-4 lg:grid-cols-2">
        <AnalyticsDonutChart
          title="Payment attempts"
          :slices="breakdown('payment_status')"
        />
        <AnalyticsBarList
          title="Revenue by ticket category"
          subtitle="Paid order line totals"
          :slices="breakdown('revenue_by_ticket')"
        />
      </div>
    </section>

    <section>
      <h2 class="mb-3 text-sm font-bold uppercase tracking-wide text-slate-500">
        Geography
      </h2>
      <div class="grid gap-4 lg:grid-cols-3">
        <AnalyticsBarList
          title="Attendees by region"
          subtitle="From profile locations only"
          :slices="breakdown('attendees_by_region')"
        />
        <AnalyticsBarList
          title="Attendees by district"
          :slices="breakdown('attendees_by_district')"
        />
        <AnalyticsBarList
          title="Events by venue"
          subtitle="City and country from event venue records"
          :slices="breakdown('events_by_location')"
        />
      </div>
    </section>

    <section>
      <h2 class="mb-3 text-sm font-bold uppercase tracking-wide text-slate-500">
        Event performance
      </h2>
      <div class="grid gap-4 lg:grid-cols-2">
        <AnalyticsRankTable
          title="Top events by registrations"
          :currency="snapshot?.currency || 'TZS'"
          :rows="ranking('top_events')"
          :columns="[
            { key: 'registrations', label: 'Registrations' },
            { key: 'checkins', label: 'Check-ins' },
            { key: 'attendance_rate', label: 'Attendance %' },
            { key: 'revenue', label: 'Revenue', money: true }
          ]"
        />
        <AnalyticsRankTable
          title="Most engaging events"
          :rows="ranking('most_engaging_events')"
          :columns="[
            { key: 'feedback_count', label: 'Feedback' },
            { key: 'feedback_avg', label: 'Avg rating' },
            { key: 'registrations', label: 'Registrations' }
          ]"
        />
      </div>
    </section>

    <AnalyticsRankTable
      v-if="audience === 'admin'"
      title="Organiser performance"
      :currency="snapshot?.currency || 'TZS'"
      :rows="ranking('top_organisers')"
      :columns="[
        { key: 'events', label: 'Events' },
        { key: 'registrations', label: 'Registrations' },
        { key: 'checkins', label: 'Check-ins' },
        { key: 'revenue', label: 'Revenue', money: true }
      ]"
    />

    <section>
      <div class="mb-3 flex items-center justify-between">
        <h2 class="text-sm font-bold uppercase tracking-wide text-slate-500">
          Detailed event table
        </h2>
        <p class="text-xs font-semibold text-slate-400">
          Page {{ page }} of {{ lastPage }}
        </p>
      </div>
      <AnalyticsRankTable
        title="All events in scope"
        :currency="snapshot?.currency || 'TZS'"
        :rows="table?.rows || []"
        :loading="tableLoading"
        :columns="[
          { key: 'status', label: 'Status' },
          { key: 'registrations', label: 'Registrations' },
          { key: 'confirmed', label: 'Confirmed' },
          { key: 'checkins', label: 'Check-ins' },
          { key: 'attendance_rate', label: 'Attendance %' },
          { key: 'capacity_utilization', label: 'Capacity %' },
          { key: 'revenue', label: 'Revenue', money: true }
        ]"
      />
      <div class="mt-3 flex justify-end gap-2 print:hidden">
        <button
          type="button"
          class="rounded-lg px-3 py-1.5 text-sm font-bold text-slate-600 enabled:hover:bg-slate-100 disabled:opacity-40 dark:text-slate-300"
          :disabled="page <= 1"
          @click="page = Math.max(1, page - 1)"
        >
          Previous
        </button>
        <button
          type="button"
          class="rounded-lg px-3 py-1.5 text-sm font-bold text-slate-600 enabled:hover:bg-slate-100 disabled:opacity-40 dark:text-slate-300"
          :disabled="page >= lastPage"
          @click="page = Math.min(lastPage, page + 1)"
        >
          Next
        </button>
      </div>
    </section>

    <p class="text-xs leading-relaxed text-slate-400">
      Metrics are calculated from live registrations, check-ins, session records, payments and profiles.
      Not shown because they are not captured:
      {{ capturedNotes.join(' ') }}
    </p>
    </template>
  </div>
</template>
