<script setup lang="ts">
import RecentActivityCard from '~/components/dashboard/RecentActivityCard.vue'

definePageMeta({
  layout: 'admin',
  middleware: 'admin'
})

const adminStore = useAdminStore()
const { formatMoney } = useDisplayMoney()
const regionalView = ref<'map' | 'list'>('list')

const overview = computed(() => adminStore.overview)
const loading = computed(() => adminStore.overviewLoading)

onMounted(() => {
  void adminStore.fetchOverview()
  void adminStore.fetchHealth()
})

function sparklinePath(values: number[], w = 120, h = 40): string {
  if (!values.length) return ''
  const min = Math.min(...values)
  const max = Math.max(...values)
  const pad = 2
  const range = max - min || 1
  return values
    .map((v, i) => {
      const x = pad + (i / (values.length - 1 || 1)) * (w - pad * 2)
      const y = h - pad - ((v - min) / range) * (h - pad * 2)
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`
    })
    .join(' ')
}

const revenueSparkPath = computed(() =>
  sparklinePath(overview.value.series.map(p => p.revenue))
)

const CHART_W = 520
const CHART_H = 200
const CHART_PAD = 8

const loginSeries = computed(() => overview.value.login_series ?? [])

// Shared y-scale so both lines are comparable (unique users can never exceed logins).
const loginMax = computed(() =>
  Math.max(...loginSeries.value.map(p => Math.max(p.logins, p.unique_users)), 1)
)

function loginChartPaths(key: 'logins' | 'unique_users'): { line: string; area: string } {
  const values = loginSeries.value.map(p => p[key])
  if (!values.length) return { line: '', area: '' }
  const pts = values.map((v, i) => {
    const x = CHART_PAD + (i / (values.length - 1 || 1)) * (CHART_W - CHART_PAD * 2)
    const y = CHART_H - CHART_PAD - (v / loginMax.value) * (CHART_H - CHART_PAD * 2)
    return { x, y }
  })
  const line = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
  const last = pts[pts.length - 1]!
  const first = pts[0]!
  const area = `${line} L ${last.x.toFixed(1)} ${CHART_H} L ${first.x.toFixed(1)} ${CHART_H} Z`
  return { line, area }
}

const loginsChart = computed(() => loginChartPaths('logins'))
const uniqueUsersChart = computed(() => loginChartPaths('unique_users'))

const loginsEmpty = computed(() =>
  loginSeries.value.every(p => p.logins === 0 && p.unique_users === 0)
)

const loginStats = computed(() => {
  const series = loginSeries.value
  const total = series.reduce((sum, p) => sum + p.logins, 0)
  const failed = series.reduce((sum, p) => sum + p.failed, 0)
  const today = series[series.length - 1]
  const peak = series.reduce<typeof series[number] | null>(
    (best, p) => (!best || p.logins > best.logins ? p : best),
    null
  )
  return {
    total,
    failed,
    today: today?.logins ?? 0,
    peakDate: peak && peak.logins > 0 ? peak.date : null,
    peakLogins: peak?.logins ?? 0
  }
})

const topRegions = computed(() => overview.value.regions)
const featuredRegion = computed(() => topRegions.value[0] || null)

const platformActivityItems = computed(() =>
  overview.value.activity.map(item => ({
    id: item.id,
    title: item.title,
    description: item.description,
    timeAgo: item.at,
    color: 'amber' as const
  }))
)

function trendLabel(n: number | null): string | null {
  if (n == null) return null
  const sign = n > 0 ? '+' : ''
  return `${sign}${n.toFixed(1)}%`
}
</script>

<template>
  <div class="space-y-4">
    <header class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
          System overview
        </h1>
        <p class="mt-1 text-sm font-medium text-slate-500 dark:text-slate-400 sm:text-base">
          Live platform performance from payments, users, and events.
        </p>
      </div>
      <AppButton
        color="neutral"
        type="button"
        icon="i-lucide-refresh-cw"
        :loading="loading"
        @click="adminStore.fetchOverview()"
      >
        Refresh
      </AppButton>
    </header>

    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div class="flex items-start justify-between gap-3">
          <p class="text-sm font-semibold text-slate-500 dark:text-slate-400">
            Total revenue
          </p>
          <span
            v-if="trendLabel(overview.revenue_trend_percent)"
            class="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400"
          >
            {{ trendLabel(overview.revenue_trend_percent) }} this month
          </span>
        </div>
        <p class="mt-3 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          {{ loading ? '—' : formatMoney(overview.total_revenue, overview.currency) }}
        </p>
        <div class="mt-4 h-10 w-full">
          <svg
            class="h-full w-full text-primary-500"
            preserveAspectRatio="none"
            viewBox="0 0 120 40"
          >
            <path
              :d="revenueSparkPath"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              vector-effect="non-scaling-stroke"
            />
          </svg>
        </div>
      </div>

      <div class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div class="flex items-start justify-between gap-3">
          <p class="text-sm font-semibold text-slate-500 dark:text-slate-400">
            Active users
          </p>
          <AppLucideIcon
            name="i-lucide-trending-up"
            :size="20"
            class="text-primary-500"
          />
        </div>
        <p class="mt-3 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          {{ loading ? '—' : overview.active_users.toLocaleString() }}
        </p>
        <p class="mt-2 text-xs font-medium text-slate-500 dark:text-slate-400">
          {{ overview.users_active_hint || 'Active accounts' }}
        </p>
      </div>

      <div class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div class="flex items-start justify-between gap-3">
          <p class="text-sm font-semibold text-slate-500 dark:text-slate-400">
            Total events
          </p>
          <AppLucideIcon
            name="i-lucide-ticket"
            :size="20"
            class="text-primary-500"
          />
        </div>
        <p class="mt-3 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          {{ loading ? '—' : overview.total_events.toLocaleString() }}
        </p>
        <p class="mt-2 text-xs font-medium text-slate-500 dark:text-slate-400">
          {{ overview.live_events.toLocaleString() }} live now
        </p>
      </div>

      <div class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div class="flex items-start justify-between gap-3">
          <p class="text-sm font-semibold text-slate-500 dark:text-slate-400">
            Avg. ticket price
          </p>
          <AppLucideIcon
            name="i-lucide-wallet"
            :size="20"
            class="text-primary-500"
          />
        </div>
        <p class="mt-3 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          {{ loading ? '—' : formatMoney(overview.avg_ticket_price, overview.currency) }}
        </p>
        <p class="mt-2 text-xs font-medium text-slate-500 dark:text-slate-400">
          {{ overview.tickets_sold.toLocaleString() }} tickets sold
        </p>
      </div>
    </div>

    <div class="grid gap-4 xl:grid-cols-5">
      <div class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 xl:col-span-3">
        <div class="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 class="text-lg font-bold text-slate-900 dark:text-white">
              User logins over time
            </h2>
            <p class="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
              Successful sign-ins per day, last 14 days
            </p>
          </div>
          <div class="flex items-center gap-4 text-xs font-semibold">
            <span class="flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <span class="h-2 w-6 rounded-full bg-primary-600" />
              Logins
            </span>
            <span class="flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <span class="h-2 w-6 rounded-full bg-primary-200 dark:bg-primary-800" />
              Unique users
            </span>
          </div>
        </div>

        <dl class="mb-4 grid grid-cols-3 gap-3">
          <div class="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/60">
            <dt class="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Today
            </dt>
            <dd class="text-lg font-bold text-slate-900 dark:text-white">
              {{ loading ? '—' : loginStats.today.toLocaleString() }}
            </dd>
          </div>
          <div class="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/60">
            <dt class="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              14-day total
            </dt>
            <dd class="text-lg font-bold text-slate-900 dark:text-white">
              {{ loading ? '—' : loginStats.total.toLocaleString() }}
            </dd>
            <p
              v-if="!loading && loginStats.failed"
              class="text-[11px] font-medium text-rose-600 dark:text-rose-400"
            >
              {{ loginStats.failed.toLocaleString() }} failed attempts
            </p>
          </div>
          <div class="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/60">
            <dt class="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Peak day
            </dt>
            <dd class="text-lg font-bold text-slate-900 dark:text-white">
              {{ loading || !loginStats.peakDate ? '—' : loginStats.peakLogins.toLocaleString() }}
            </dd>
            <p
              v-if="!loading && loginStats.peakDate"
              class="text-[11px] font-medium text-slate-500 dark:text-slate-400"
            >
              {{ loginStats.peakDate }}
            </p>
          </div>
        </dl>

        <div class="relative h-64 w-full overflow-hidden rounded-xl bg-gradient-to-b from-slate-50 to-white dark:from-slate-800/50 dark:to-slate-900">
          <p
            v-if="!loading && loginsEmpty"
            class="flex h-full items-center justify-center text-sm text-slate-500"
          >
            No sign-ins recorded in the last 14 days.
          </p>
          <svg
            v-else
            class="absolute inset-0 h-full w-full"
            viewBox="0 0 520 220"
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient
                id="adminLoginFill"
                x1="0"
                x2="0"
                y1="0"
                y2="1"
              >
                <stop
                  offset="0%"
                  stop-color="#1a6cf2"
                  stop-opacity="0.35"
                />
                <stop
                  offset="100%"
                  stop-color="#1a6cf2"
                  stop-opacity="0.02"
                />
              </linearGradient>
              <linearGradient
                id="adminUniqueFill"
                x1="0"
                x2="0"
                y1="0"
                y2="1"
              >
                <stop
                  offset="0%"
                  stop-color="#7daef9"
                  stop-opacity="0.45"
                />
                <stop
                  offset="100%"
                  stop-color="#7daef9"
                  stop-opacity="0.02"
                />
              </linearGradient>
            </defs>
            <path
              :d="loginsChart.area"
              fill="url(#adminLoginFill)"
            />
            <path
              :d="uniqueUsersChart.area"
              fill="url(#adminUniqueFill)"
            />
            <path
              :d="loginsChart.line"
              fill="none"
              stroke="#1a6cf2"
              stroke-width="2.5"
              vector-effect="non-scaling-stroke"
            />
            <path
              :d="uniqueUsersChart.line"
              fill="none"
              stroke="#7daef9"
              stroke-width="2.5"
              vector-effect="non-scaling-stroke"
            />
          </svg>
          <div
            v-if="loginSeries.length"
            class="pointer-events-none absolute inset-x-0 bottom-0 flex justify-between border-t border-slate-200/60 px-4 pb-2 pt-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:border-slate-700"
          >
            <span>{{ loginSeries[0]?.date }}</span>
            <span>{{ loginSeries[loginSeries.length - 1]?.date }}</span>
          </div>
        </div>
      </div>

      <div class="flex flex-col rounded-2xl border border-primary-100 bg-primary-50/80 p-4 shadow-sm dark:border-primary-900/40 dark:bg-primary-950/20 xl:col-span-2">
        <h2 class="text-lg font-bold text-slate-900 dark:text-white">
          Pending actions
        </h2>
        <p class="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
          Items needing your attention
        </p>
        <div class="mt-4 flex flex-1 flex-col gap-3">
          <div
            v-for="action in overview.pending_actions"
            :key="action.key"
            class="flex items-center gap-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-600 dark:bg-primary-950/60 dark:text-primary-400">
              <AppLucideIcon
                :name="action.icon"
                :size="20"
              />
            </div>
            <div class="min-w-0 flex-1">
              <p class="text-sm font-bold text-slate-900 dark:text-white">
                {{ action.title }}
              </p>
              <NuxtLink
                :to="action.href"
                class="mt-1 inline-flex text-xs font-bold text-primary-600 hover:text-primary-700 dark:text-primary-400"
              >
                Review all
              </NuxtLink>
            </div>
          </div>
        </div>
        <div class="mt-4 grid grid-cols-2 gap-2">
          <NuxtLink
            to="/admin/events"
            class="flex items-center justify-center rounded-xl border-2 border-primary-200 bg-white py-2 text-center text-sm font-semibold text-primary-700 transition hover:bg-primary-50 dark:border-primary-800 dark:bg-slate-900 dark:text-primary-300"
          >
            Moderate events
          </NuxtLink>
          <NuxtLink
            to="/admin/health"
            class="flex items-center justify-center rounded-xl border-2 border-slate-200 bg-white py-2 text-center text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            {{ adminStore.health?.status === 'healthy' ? 'Health OK' : 'Check health' }}
          </NuxtLink>
        </div>
      </div>
    </div>

    <div class="grid gap-4 lg:grid-cols-2">
      <div class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <h2 class="text-lg font-bold text-slate-900 dark:text-white">
            Regional distribution
          </h2>
          <div class="inline-flex rounded-full bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              :class="[
                'rounded-full px-4 py-1.5 text-xs font-bold transition-colors',
                regionalView === 'map'
                  ? 'bg-white text-primary-600 shadow-sm dark:bg-slate-900 dark:text-primary-400'
                  : 'text-slate-500 dark:text-slate-400'
              ]"
              @click="regionalView = 'map'"
            >
              Map
            </button>
            <button
              type="button"
              :class="[
                'rounded-full px-4 py-1.5 text-xs font-bold transition-colors',
                regionalView === 'list'
                  ? 'bg-white text-primary-600 shadow-sm dark:bg-slate-900 dark:text-primary-400'
                  : 'text-slate-500 dark:text-slate-400'
              ]"
              @click="regionalView = 'list'"
            >
              List
            </button>
          </div>
        </div>

        <p
          v-if="!topRegions.length"
          class="mt-4 text-center text-sm text-slate-500"
        >
          Publish events with a city to see regional volume.
        </p>

        <div
          v-else-if="regionalView === 'map'"
          class="relative mt-4 h-56 overflow-hidden rounded-2xl bg-gradient-to-br from-slate-100 via-slate-50 to-primary-50 dark:from-slate-800 dark:via-slate-900 dark:to-slate-800"
        >
          <div class="absolute left-4 top-4 max-w-[240px] rounded-xl border border-slate-200/80 bg-white/95 p-3 shadow-lg backdrop-blur-sm dark:border-slate-700 dark:bg-slate-900/95">
            <p class="text-[10px] font-bold uppercase tracking-wider text-primary-600">
              Top region
            </p>
            <p class="mt-1 text-sm font-bold text-slate-900 dark:text-white">
              {{ featuredRegion?.name }}
            </p>
            <p class="text-xs font-semibold text-slate-500">
              {{ featuredRegion?.tickets.toLocaleString() }} published events
            </p>
          </div>
        </div>

        <ul
          v-if="topRegions.length"
          class="mt-4 space-y-2"
          :class="regionalView === 'map' ? 'border-t border-slate-100 pt-4 dark:border-slate-800' : ''"
        >
          <li
            v-for="r in topRegions"
            :key="r.name"
            class="flex items-center justify-between rounded-xl border border-slate-100 px-4 py-3 dark:border-slate-800"
          >
            <span class="font-semibold text-slate-800 dark:text-slate-200">{{ r.name }}</span>
            <span class="text-sm font-bold text-primary-600 dark:text-primary-400">{{ r.tickets.toLocaleString() }}</span>
          </li>
        </ul>
      </div>

      <RecentActivityCard
        :items="platformActivityItems"
        title="Platform activity"
        view-all-to="/admin/activity"
        view-all-label="Full audit log"
        empty-label="No recent platform activity yet."
      />
    </div>
  </div>
</template>
