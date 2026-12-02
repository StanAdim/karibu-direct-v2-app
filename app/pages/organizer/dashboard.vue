<script setup lang="ts">
import RecentActivityCard from '~/components/dashboard/RecentActivityCard.vue'
import { formatMoney } from '~/utils/money'
import { getEventListingImageUrl } from '~/utils/eventImage'

definePageMeta({
  layout: 'organizer',
  middleware: 'organizer'
})

const { user } = useAuth()
const workspace = useOrganizerWorkspaceStore()
const config = useRuntimeConfig()

onMounted(async () => {
  try {
    await workspace.fetchProfile()
  }
  catch {
    /* profile optional */
  }
  await workspace.refreshDashboardSummary()
})

const dash = computed(() => workspace.dashboard)
const loading = computed(() => workspace.loadingDashboard)

const revenueSeries = computed(() =>
  (dash.value?.series || []).map(p => ({ date: p.date, value: p.revenue }))
)

const recentActivity = computed(() =>
  (dash.value?.activity || []).map(item => ({
    id: item.id,
    title: item.title,
    description: item.description,
    timeAgo: item.at,
    color: 'amber' as const
  }))
)

const upcomingRows = computed(() =>
  (dash.value?.upcoming || []).map((e) => {
    const start = new Date(e.start_date)
    return {
      ...e,
      date: Number.isNaN(start.getTime())
        ? '—'
        : start.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }),
      time: Number.isNaN(start.getTime())
        ? ''
        : start.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }),
      coverUrl: getEventListingImageUrl(
        e,
        String(config.public.apiBase ?? ''),
        `${config.public.appBase}/images/defaults/events-0.png`
      )
    }
  })
)

function capacityProgress(sold: number, capacity: number) {
  if (capacity <= 0) return 0
  return Math.min(100, Math.round((sold / capacity) * 100))
}

const eventBuckets = computed(() => ({
  draft: dash.value?.draft_events ?? 0,
  published: dash.value?.published_events ?? 0,
  archived: dash.value?.archived_events ?? 0
}))
</script>

<template>
  <div class="space-y-5">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div class="flex flex-col gap-1">
        <p class="text-sm font-medium text-slate-500 dark:text-slate-400">
          Welcome back, {{ user?.first_name || 'Organizer' }}
        </p>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900 dark:text-white md:text-3xl">
          Overview
        </h1>
        <p
          v-if="dash?.organization_name"
          class="text-sm font-medium text-slate-500"
        >
          {{ dash.organization_name }}
        </p>
      </div>
      <div class="flex flex-wrap gap-2">
        <AppButton
          color="neutral"
          type="button"
          icon="i-lucide-refresh-cw"
          :disabled="loading"
          @click="workspace.refreshDashboardSummary()"
        >
          Refresh
        </AppButton>
        <AppButton
          to="/organizer/events/create"
          icon="i-lucide-plus"
        >
          Create event
        </AppButton>
      </div>
    </div>

    <OrganizerDashboardCards
      :summary="workspace.dashboardSummary"
      :loading="loading && !workspace.dashboardSummary"
    />

    <section class="grid grid-cols-1 gap-5 lg:grid-cols-3">
      <div class="space-y-4 lg:col-span-2">
        <OrganizerAnalyticsChart
          title="Sales performance"
          subtitle="Ticket payments over the last 14 days"
          :series="revenueSeries"
        />

        <article class="rounded-xl border border-primary-500/10 bg-white p-4 shadow-sm dark:bg-slate-900">
          <div class="mb-3 flex items-center justify-between gap-3">
            <h2 class="text-lg font-bold text-slate-900 dark:text-white">
              Event pipeline
            </h2>
            <NuxtLink
              to="/organizer/events/create"
              class="text-sm font-bold text-primary-500 hover:underline"
            >
              Create event
            </NuxtLink>
          </div>
          <div class="grid gap-3 sm:grid-cols-3">
            <NuxtLink
              v-for="row in [
                { k: 'draft', label: 'Drafts', hint: 'Not visible publicly', to: '/organizer/events' },
                { k: 'published', label: 'Published', hint: 'Live on the platform', to: '/organizer/events' },
                { k: 'archived', label: 'Closed', hint: 'Completed, archived, cancelled', to: '/organizer/events' }
              ]"
              :key="row.k"
              :to="row.to"
              class="rounded-xl border border-slate-100 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-800/40"
            >
              <p class="text-xs font-bold uppercase tracking-wide text-slate-500">
                {{ row.label }}
              </p>
              <p class="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                {{ row.k === 'draft' ? eventBuckets.draft : row.k === 'published' ? eventBuckets.published : eventBuckets.archived }}
              </p>
              <p class="mt-2 text-xs text-slate-500">
                {{ row.hint }}
              </p>
            </NuxtLink>
          </div>
        </article>
      </div>

      <div class="space-y-4">
        <article class="rounded-xl border border-primary-100 bg-primary-50/70 p-4 shadow-sm dark:border-primary-900/40 dark:bg-primary-950/20">
          <h2 class="text-lg font-bold text-slate-900 dark:text-white">
            Needs attention
          </h2>
          <p class="mt-1 text-xs font-medium text-slate-500">
            Operational items for your workspace
          </p>
          <div class="mt-4 space-y-3">
            <p
              v-if="!dash?.pending_actions.length && !loading"
              class="rounded-xl bg-white p-4 text-sm font-medium text-slate-500 dark:bg-slate-900"
            >
              Nothing pending right now.
            </p>
            <NuxtLink
              v-for="action in dash?.pending_actions || []"
              :key="action.key"
              :to="action.href"
              class="flex items-center gap-3 rounded-xl border border-slate-100 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"
            >
              <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-600 dark:bg-primary-950/60 dark:text-primary-400">
                <AppLucideIcon
                  :name="action.icon"
                  :size="18"
                />
              </div>
              <div class="min-w-0 flex-1">
                <p class="text-sm font-bold text-slate-900 dark:text-white">
                  {{ action.title }}
                </p>
                <p class="text-xs font-semibold text-primary-600">
                  Review
                </p>
              </div>
              <span class="text-lg font-bold tabular-nums">{{ action.count }}</span>
            </NuxtLink>
          </div>
        </article>

        <RecentActivityCard
          :items="recentActivity"
          title="Recent activity"
          view-all-to="/organizer/profile/activity"
          view-all-label="View all logs"
          empty-label="No recent activity for your workspace yet."
        />
      </div>
    </section>

    <section class="overflow-hidden rounded-xl border border-primary-500/10 bg-white shadow-sm dark:bg-slate-900">
      <div class="flex items-center justify-between gap-3 border-b border-slate-100 p-4 dark:border-slate-800">
        <h2 class="text-lg font-bold text-slate-900 dark:text-white">
          Upcoming events
        </h2>
        <NuxtLink
          to="/organizer/events"
          class="shrink-0 text-sm font-bold text-primary-500 hover:underline"
        >
          View all
        </NuxtLink>
      </div>
      <div
        v-if="loading && !upcomingRows.length"
        class="p-8 text-center text-sm text-slate-500"
      >
        Loading events…
      </div>
      <div
        v-else-if="!upcomingRows.length"
        class="p-8 text-center text-sm text-slate-500"
      >
        No upcoming events yet.
        <NuxtLink
          to="/organizer/events/create"
          class="ml-1 font-semibold text-primary-500 hover:underline"
        >
          Create one
        </NuxtLink>
      </div>
      <div
        v-else
        class="overflow-x-auto"
      >
        <table class="w-full min-w-[720px] text-left">
          <thead>
            <tr class="bg-slate-50 dark:bg-slate-800/50">
              <th class="px-4 py-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                Event
              </th>
              <th class="px-4 py-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                Date
              </th>
              <th class="px-4 py-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                Capacity
              </th>
              <th class="px-4 py-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                Revenue
              </th>
              <th class="px-4 py-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                Status
              </th>
              <th class="px-4 py-2 text-right text-xs font-bold uppercase tracking-wider text-slate-500">
                Action
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr
              v-for="event in upcomingRows"
              :key="event.id"
            >
              <td class="px-4 py-2">
                <div class="flex items-center gap-3">
                  <div
                    class="size-10 shrink-0 rounded-lg bg-slate-100 bg-cover bg-center"
                    :style="{ backgroundImage: `url('${event.coverUrl}')` }"
                  />
                  <div>
                    <p class="text-sm font-bold text-slate-900 dark:text-white">
                      {{ event.title }}
                    </p>
                    <p class="text-xs text-slate-500">
                      {{ event.venue_label }}
                    </p>
                  </div>
                </div>
              </td>
              <td class="px-4 py-2">
                <p class="text-sm font-medium text-slate-900 dark:text-white">
                  {{ event.date }}
                </p>
                <p class="text-xs text-slate-500">
                  {{ event.time }}
                </p>
              </td>
              <td class="px-4 py-2">
                <div class="h-2 w-full max-w-[100px] overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    class="h-full bg-primary-500"
                    :style="{ width: `${capacityProgress(event.registered_count, event.capacity)}%` }"
                  />
                </div>
                <p class="mt-1 text-[10px] font-bold text-slate-500">
                  {{ event.registered_count }} / {{ event.capacity || '∞' }} sold
                </p>
              </td>
              <td class="px-4 py-2 text-sm font-bold text-slate-900 dark:text-white">
                {{ formatMoney(event.revenue, dash?.currency) }}
              </td>
              <td class="px-4 py-2">
                <span
                  class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold"
                  :class="event.selling_fast
                    ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300'
                    : event.status === 'published'
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                      : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'"
                >
                  <span
                    class="size-1.5 rounded-full"
                    :class="event.selling_fast ? 'bg-amber-500' : event.status === 'published' ? 'bg-emerald-500' : 'bg-slate-400'"
                  />
                  {{ event.selling_fast ? 'Selling fast' : event.status === 'published' ? 'On sale' : event.status }}
                </span>
              </td>
              <td class="px-4 py-2 text-right">
                <TableRowActions
                  :actions="[
                    { label: 'Manage', icon: 'i-lucide-settings', to: `/organizer/events/${event.id}` },
                    { label: 'Attendees', icon: 'i-lucide-users', to: `/organizer/events/${event.id}?tab=attendees` },
                    { label: 'Analytics', icon: 'i-lucide-chart-line', to: `/organizer/events/${event.id}?tab=analytics` }
                  ]"
                />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>
