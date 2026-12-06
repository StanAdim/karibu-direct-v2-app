<script setup lang="ts">
import RecentActivityCard from '~/components/dashboard/RecentActivityCard.vue'
import AppButton from '~/components/ui/AppButton.vue'
import { getEventListingImageUrl } from '~/utils/eventImage'
import { watch } from 'vue'
import type { Event } from '~/types'

definePageMeta({
  layout: 'attendee',
  middleware: 'attendee',
})

const { user } = useAuth()
const usersStore = useUsersStore()
const eventsStore = useEventsStore()
const registrationStore = useRegistrationStore()
const api = useApi()
const config = useRuntimeConfig()

const firstName = computed(() => user.value?.first_name || 'there')

const dashboardReady = ref(false)

type ApiAttendeeStat = {
  title: string
  value: string
  trend: unknown | null
  subtitle: string | null
}

type AttendeeStatsResponse = {
  success?: boolean
  data?: {
    role?: string
    stats?: ApiAttendeeStat[]
  }
}

type DashboardStat = {
  title: string
  value: string
  materialIcon: string
  variant: 'blue' | 'purple' | 'amber' | 'slate'
  trend?: { value: string; direction: 'up' | 'down' }
  subtitle?: string
}

const defaultStats: DashboardStat[] = [
  { title: 'Total Tickets', value: '0', materialIcon: 'i-lucide-ticket', variant: 'blue' },
  { title: 'Saved Events', value: '0', materialIcon: 'favorite', variant: 'purple' },
  { title: 'Attended', value: '0', materialIcon: 'event_available', variant: 'amber', subtitle: 'Checked in' },
  { title: 'Rewards Points', value: '0', materialIcon: 'military_tech', variant: 'slate', subtitle: 'Rewards' },
]

const stats = ref<DashboardStat[]>([...defaultStats])

function categoryChips(ev: Event): string[] {
  const out: string[] = []
  for (const c of ev.categories ?? []) {
    if (typeof c === 'string' && c.trim()) out.push(c.trim())
    else if (c && typeof c === 'object' && 'name' in c && typeof (c as { name?: unknown }).name === 'string') {
      const name = (c as { name: string }).name.trim()
      if (name) out.push(name)
    }
  }
  return out
}

const upcomingEvents = computed(() => {
  return eventsStore.events.slice(0, 4).map((event) => {
    const startDate = new Date(event.start_date)
    const endDate = new Date(event.end_date)
    const location = event.venue?.type === 'virtual'
      ? 'Online'
      : [event.venue?.name, event.venue?.city].filter(Boolean).join(', ')

    return {
      id: event.id,
      title: event.title,
      date: startDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toUpperCase(),
      chips: categoryChips(event).slice(0, 3),
      location: location || '—',
      time: `${startDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })} – ${endDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })}`,
      isSaved: Boolean(event.is_saved) || eventsStore.isEventSaved(event.id),
      image: getEventListingImageUrl(
        event,
        String(config.public.apiBase ?? ''),
        `${config.public.appBase}/images/defaults/events-0.png`,
      ),
    }
  })
})

type RecentActivityItem = {
  id: string | number
  title: string
  description?: string
  timeAgo?: string
  color?: 'blue' | 'emerald' | 'amber'
}

const recentActivity = ref<RecentActivityItem[]>([])

function mergeTicketCountIntoStats(): void {
  const n = registrationStore.userTickets.length
  stats.value = stats.value.map(s =>
    s.title === 'Total Tickets' ? { ...s, value: String(n) } : s,
  )
}

async function loadAttendeeStats(): Promise<void> {
  try {
    const response = await api.get<AttendeeStatsResponse>('/registrations/stats')
    const apiStats = response?.data?.stats ?? []

    stats.value = defaultStats.map((baseStat) => {
      const matched = apiStats.find(item => item.title === baseStat.title)
      if (!matched) return baseStat

      const trend = matched.trend
      const normalizedTrend = (
        trend
        && typeof trend === 'object'
        && 'value' in trend
        && 'direction' in trend
        && ((trend as { direction: string }).direction === 'up' || (trend as { direction: string }).direction === 'down')
      )
        ? {
            value: String((trend as { value: unknown }).value ?? ''),
            direction: (trend as { direction: 'up' | 'down' }).direction,
          }
        : undefined

      return {
        ...baseStat,
        value: String(matched.value ?? baseStat.value),
        trend: normalizedTrend,
        subtitle: matched.subtitle ?? baseStat.subtitle,
      }
    })
  }
  catch {
    stats.value = [...defaultStats]
  }
}

async function loadRecentActivity(): Promise<void> {
  const userId = user.value?.id
  if (!userId) return

  try {
    const logs = await usersStore.fetchUserActivityLogs(userId)
    recentActivity.value = logs.slice(0, 4).map((log, index) => {
      const baseId = log.id ?? log.timestamp ?? log.created_at ?? index
      const status = (log.status as string | undefined)?.toLowerCase()

      return {
        id: baseId,
        title: (log.title as string) || (log.action as string) || 'Activity',
        description: (log.details as string) || (log.description as string) || (log.entity_name as string) || '',
        timeAgo: (log.timestamp as string) || (log.created_at as string) || '',
        color: status === 'success' ? 'emerald' : 'amber',
      }
    })
  }
  catch {
    recentActivity.value = []
  }
}

async function loadUpcomingEvents(): Promise<void> {
  try {
    eventsStore.setPage(1)
    eventsStore.setPerPage(8)
    await eventsStore.fetchEvents({
      status: 'published',
      visibility: 'public',
      start_date: new Date().toISOString(),
      sort_by: 'date',
    })
    await eventsStore.fetchMySavedEvents()
  }
  catch {
    /* leave grid empty */
  }
}

async function toggleEventSaved(eventId: string, isSaved: boolean): Promise<void> {
  await eventsStore.toggleSavedEvent(eventId, !isSaved)
}

async function bootstrapDashboard(): Promise<void> {
  dashboardReady.value = false
  try {
    await Promise.all([
      loadAttendeeStats(),
      registrationStore.fetchUserRegistrations().catch(() => {}),
      loadUpcomingEvents(),
      loadRecentActivity(),
    ])
    mergeTicketCountIntoStats()
  }
  finally {
    dashboardReady.value = true
  }
}

onNuxtReady(() => {
  if (user.value?.id) {
    void bootstrapDashboard()
    return
  }

  const stop = watch(user, (u) => {
    if (u?.id) {
      stop()
      void bootstrapDashboard()
    }
  })
})
</script>

<template>
  <div class="space-y-5 pb-6">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div class="flex flex-col gap-0.5">
        <p class="text-sm font-medium text-slate-500 dark:text-slate-400">
          Welcome back, {{ firstName }}
        </p>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900 dark:text-white md:text-3xl">
          Dashboard
        </h1>
        <p class="max-w-xl text-sm text-slate-500 dark:text-slate-400">
          Discover what&apos;s next, open your passes, and stay on top of check-in.
        </p>
      </div>
      <div class="flex flex-wrap gap-2 shrink-0">
        <AppButton to="/attendee/events" icon="explore" color="primary">
          Explore events
        </AppButton>
        <AppButton to="/attendee/tickets" icon="i-lucide-ticket" color="neutral">
          My tickets
        </AppButton>
      </div>
    </div>

    <div v-if="!dashboardReady" class="grid grid-cols-2 sm:grid-cols-4 gap-3">
      <div v-for="n in 4" :key="n" class="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 animate-pulse">
        <div class="flex items-start gap-3">
          <div class="size-11 shrink-0 rounded-xl bg-slate-200 dark:bg-slate-800" />
          <div class="flex-1 space-y-2 pt-0.5">
            <div class="h-4 bg-slate-200 dark:bg-slate-800 rounded w-2/3" />
            <div class="h-7 bg-slate-200 dark:bg-slate-800 rounded w-1/3" />
          </div>
        </div>
      </div>
    </div>
    <div v-else class="grid grid-cols-2 sm:grid-cols-4 gap-3">
      <StatsCard
        v-for="stat in stats"
        :key="stat.title"
        :title="stat.title"
        :value="stat.value"
        :material-icon="stat.materialIcon"
        :variant="stat.variant"
        :trend="stat.trend"
        :subtitle="stat.subtitle"
      />
    </div>

    <div class="grid gap-5 lg:grid-cols-3">
      <section class="lg:col-span-2 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 class="text-base font-bold text-slate-900 dark:text-white">
              Upcoming on the calendar
            </h2>
            <p class="text-xs text-slate-500 dark:text-slate-400">
              Starting soon — curated from published public events.
            </p>
          </div>
          <NuxtLink
            to="/attendee/events"
            class="text-sm font-semibold text-primary-600 dark:text-primary-400 hover:underline inline-flex items-center gap-1"
          >
            Explore
            <AppLucideIcon name="arrow_forward" class="text-base" />
          </NuxtLink>
        </div>

        <div v-if="!dashboardReady" class="grid gap-3 sm:grid-cols-2">
          <div v-for="n in 4" :key="n" class="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden animate-pulse">
            <div class="aspect-[16/10] bg-slate-200 dark:bg-slate-800" />
            <div class="p-3 space-y-2">
              <div class="h-4 bg-slate-200 dark:bg-slate-800 rounded w-3/4" />
              <div class="h-3 bg-slate-200 dark:bg-slate-800 rounded w-1/2" />
            </div>
          </div>
        </div>

        <div v-else class="grid gap-3 sm:grid-cols-2">
          <article
            v-for="event in upcomingEvents"
            :key="event.id"
            class="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden hover:shadow-md hover:-translate-y-px transition-all duration-200 flex flex-col"
          >
            <NuxtLink :to="`/attendee/events/${event.id}`" class="flex flex-col flex-1">
              <div class="relative aspect-[16/10] overflow-hidden shrink-0">
                <img
                  :src="event.image"
                  :alt="event.title"
                  class="h-full w-full object-cover transition-transform duration-500 hover:scale-[1.03]"
                >
                <span class="absolute left-2.5 top-2.5 rounded-md bg-white/95 dark:bg-slate-900/95 px-2 py-0.5 text-[10px] font-black text-slate-800 dark:text-slate-100 shadow-sm">
                  {{ event.date }}
                </span>
                <button
                  type="button"
                  class="absolute right-2.5 top-2.5 rounded-full bg-white/95 dark:bg-slate-900/95 p-1.5 shadow-md hover:bg-white dark:hover:bg-slate-800 transition-colors z-[1]"
                  :class="event.isSaved ? 'text-primary-500' : 'text-slate-500 hover:text-primary-500'"
                  :disabled="eventsStore.isSavingEvent(event.id)"
                  :aria-label="event.isSaved ? 'Unsave event' : 'Save event'"
                  @click.prevent.stop="toggleEventSaved(event.id, event.isSaved)"
                >
                  <AppLucideIcon :name="event.isSaved ? 'favorite' : 'favorite_border'" class="text-base" />
                </button>
              </div>
              <div class="p-3 flex flex-col flex-1 gap-1">
                <div v-if="event.chips.length" class="flex flex-wrap gap-1">
                  <span
                    v-for="(label, idx) in event.chips"
                    :key="`${label}-${idx}`"
                    class="text-[10px] font-bold uppercase tracking-wide rounded-full bg-primary-500/10 text-primary-700 dark:text-primary-300 px-1.5 py-0.5"
                  >
                    {{ label }}
                  </span>
                </div>
                <h3 class="text-sm font-bold text-slate-900 dark:text-white line-clamp-2 leading-snug">
                  {{ event.title }}
                </h3>
                <p class="flex items-center gap-1 text-xs text-slate-600 dark:text-slate-400">
                  <AppLucideIcon name="location_on" class="text-sm shrink-0 text-primary-500" />
                  <span class="line-clamp-1">{{ event.location }}</span>
                </p>
                <p class="flex items-center gap-1 text-xs text-slate-600 dark:text-slate-400 mb-2">
                  <AppLucideIcon name="schedule" class="text-sm shrink-0 text-primary-500" />
                  {{ event.time }}
                </p>
                <span class="mt-auto inline-flex items-center justify-center rounded-lg bg-primary-500 text-white text-sm font-bold px-3 py-2 w-full hover:bg-primary-600 transition-colors">
                  View event
                </span>
              </div>
            </NuxtLink>
          </article>
        </div>

        <div
          v-if="dashboardReady && upcomingEvents.length === 0"
          class="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 p-6 text-center"
        >
          <AppLucideIcon name="event_available" class="text-3xl text-slate-400 mx-auto" />
          <p class="mt-2 font-semibold text-slate-800 dark:text-slate-200">
            No upcoming events in this feed
          </p>
          <p class="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
            Widen your search on the events page or check back soon.
          </p>
          <AppButton to="/attendee/events" class="mt-3" color="primary" size="sm">
            Find events
          </AppButton>
        </div>
      </section>

      <aside class="space-y-4">
        <RecentActivityCard
          :items="recentActivity"
          :max-items="4"
          title="Recent activity"
          view-all-to="/attendee/profile/activity"
          view-all-label="View all activity"
          empty-label="No recent activity yet."
        />

        <div
          v-if="user?.primary_role?.name !== 'Organizer'"
          class="rounded-xl border border-primary-500/20 bg-white dark:bg-slate-900 p-4 shadow-sm"
        >
          <div class="flex items-center gap-2.5 mb-1.5">
            <div class="size-9 rounded-lg bg-primary-500/10 flex items-center justify-center text-primary-600">
              <AppLucideIcon name="business_center" class="text-xl" />
            </div>
            <h3 class="text-sm font-bold text-slate-900 dark:text-white">
              Host your own events
            </h3>
          </div>
          <p class="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Apply to become a verified organizer and unlock the organizer dashboard.
          </p>
          <NuxtLink
            to="/attendee/organizer/application"
            class="mt-3 inline-flex items-center justify-center rounded-lg bg-primary-500 text-white font-semibold px-3 py-2 text-sm w-full hover:bg-primary-600 transition-colors"
          >
            Become an organizer
          </NuxtLink>
        </div>

        <div class="relative rounded-xl bg-gradient-to-br from-primary-500 to-primary-700 overflow-hidden p-4 text-white shadow-md">
          <div class="absolute bottom-0 right-0 w-24 h-24 opacity-15 pointer-events-none" aria-hidden="true">
            <AppLucideIcon name="star" class="text-[96px]" />
          </div>
          <h3 class="text-base font-bold relative z-10">
            Pro perks
          </h3>
          <p class="mt-1 text-xs text-white/90 relative z-10 leading-relaxed">
            Early access and member pricing are rolling out — stay tuned on this dashboard.
          </p>
          <span class="mt-3 inline-flex items-center rounded-lg bg-white/15 backdrop-blur-sm text-white font-semibold px-3 py-1.5 text-xs relative z-10 border border-white/20">
            Coming soon
          </span>
        </div>
      </aside>
    </div>
  </div>
</template>
