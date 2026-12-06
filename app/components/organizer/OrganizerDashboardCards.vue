<script setup lang="ts">
import type { OrganizerDashboardSummary } from '~/stores/organizerWorkspace'

const props = defineProps<{
  summary: OrganizerDashboardSummary | null
  loading?: boolean
}>()

const { formatMoney } = useDisplayMoney()

const cards = computed(() => {
  const s = props.summary
  const trend = s?.revenueTrendPercent
  return [
    {
      id: 'events',
      label: 'Total events',
      value: s ? String(s.totalEvents) : '—',
      helper: s ? `${s.publishedEvents} published · ${s.draftEvents} drafts` : 'All statuses',
      icon: 'event',
      to: '/organizer/events',
      trend: null as null | { value: string; isNegative?: boolean }
    },
    {
      id: 'upcoming',
      label: 'Upcoming',
      value: s ? String(s.upcomingEvents) : '—',
      helper: s ? `${s.liveEvents} live now` : 'Scheduled ahead',
      icon: 'event_upcoming',
      to: '/organizer/events',
      trend: null
    },
    {
      id: 'tickets',
      label: 'Tickets sold',
      value: s ? s.ticketsSold.toLocaleString() : '—',
      helper: s ? `${s.checkedIn.toLocaleString()} checked in` : 'Across your events',
      icon: 'i-lucide-ticket',
      to: '/organizer/ticket-sales',
      trend: null
    },
    {
      id: 'revenue',
      label: 'Revenue',
      value: s ? formatMoney(s.revenue, s.currency) : '—',
      helper: 'Successful ticket payments',
      icon: 'monetization_on',
      to: '/organizer/payments',
      trend: trend == null
        ? null
        : { value: `${trend > 0 ? '+' : ''}${trend.toFixed(1)}%`, isNegative: trend < 0 }
    },
    {
      id: 'checkins',
      label: 'Pending check-ins',
      value: s ? String(s.pendingCheckIns) : '—',
      helper: 'Confirmed tickets not scanned',
      icon: 'how_to_reg',
      to: '/organizer/participants',
      trend: null
    },
    {
      id: 'org',
      label: 'Organization',
      value: s?.orgStatusLabel ?? '—',
      helper: s?.organizationName || 'Workspace',
      icon: 'shield',
      to: '/organizer/organization',
      trend: null
    }
  ]
})
</script>

<template>
  <section>
    <div
      v-if="loading"
      class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3"
    >
      <div
        v-for="n in 6"
        :key="n"
        class="animate-pulse rounded-xl border border-primary-500/10 bg-white p-4 dark:bg-slate-900"
      >
        <div class="flex items-start gap-3">
          <div class="size-11 shrink-0 rounded-xl bg-slate-100 dark:bg-slate-800" />
          <div class="flex-1 space-y-2 pt-0.5">
            <div class="ml-auto h-4 w-24 rounded bg-slate-100 dark:bg-slate-800" />
            <div class="ml-auto h-6 w-12 rounded bg-slate-100 dark:bg-slate-800" />
            <div class="ml-auto h-3 w-32 rounded bg-slate-100 dark:bg-slate-800" />
          </div>
        </div>
      </div>
    </div>
    <div
      v-else
      class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3"
    >
      <NuxtLink
        v-for="metric in cards"
        :key="metric.id"
        :to="metric.to"
        class="rounded-xl border border-primary-500/10 bg-white p-4 shadow-sm transition hover:border-primary-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-primary-700"
      >
        <div class="flex items-start gap-3">
          <div class="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary-500/10 text-primary-500">
            <AppLucideIcon
              :name="metric.icon"
              class="text-xl"
            />
          </div>
          <div class="min-w-0 flex-1 text-right">
            <div class="flex items-start justify-end gap-2">
              <span
                v-if="metric.trend"
                class="rounded-full px-2 py-1 text-xs font-bold"
                :class="metric.trend.isNegative ? 'bg-red-500/10 text-red-500' : 'bg-emerald-500/10 text-emerald-500'"
              >
                {{ metric.trend.value }}
              </span>
              <p class="text-sm font-medium text-slate-500 dark:text-slate-400">
                {{ metric.label }}
              </p>
            </div>
            <p class="mt-0.5 truncate text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              {{ metric.value }}
            </p>
            <p class="mt-2 text-xs text-slate-400">
              {{ metric.helper }}
            </p>
          </div>
        </div>
      </NuxtLink>
    </div>
  </section>
</template>
