<script setup lang="ts">
import { getEventListingImageUrl } from '~/utils/eventImage'
import EventCreateModal from '~/components/events/EventCreateModal.vue'
import type { EventCreateInput } from '~/types'

definePageMeta({
  layout: 'organizer',
  middleware: 'organizer'
})

const { user } = useAuth()
const eventsStore = useEventsStore()
const notifications = useNotifications()
const router = useRouter()

const showCreateModal = ref(false)
const savingCreate = ref(false)

async function handleCreateEventSubmit(payload: EventCreateInput) {
  try {
    savingCreate.value = true
    const event = await eventsStore.createEvent(payload)
    notifications.success('Event created successfully')
    showCreateModal.value = false
    await router.push(`/organizer/events/${event.id}`)
  }
  catch {
    notifications.error('Failed to create event')
  }
  finally {
    savingCreate.value = false
  }
}
const { formatMoney } = useDisplayMoney()
const workspace = useOrganizerWorkspaceStore()
const config = useRuntimeConfig()

if (import.meta.client) {
  void workspace.fetchProfile().catch(() => {})
  void workspace.refreshDashboardSummary().catch(() => {})
}

const dash = computed(() => workspace.dashboard)
const loading = computed(() => workspace.loadingDashboard)

const revenueSeries = computed(() =>
  (dash.value?.series || []).map(p => ({ date: p.date, value: p.revenue }))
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

const upcomingTable = useClientTablePage(upcomingRows, 8)

watch(() => upcomingRows.value.map(event => event.id).join('|'), () => {
  upcomingTable.reset()
})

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
          :loading="loading"
          @click="workspace.refreshDashboardSummary()"
        >
          Refresh
        </AppButton>
        <AppButton
          type="button"
          icon="i-lucide-plus"
          @click="showCreateModal = true"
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
          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <NuxtLink
              v-for="row in [
                { k: 'draft', label: 'Drafts', hint: 'Not visible publicly', icon: 'edit_document', to: '/organizer/events' },
                { k: 'published', label: 'Published', hint: 'Live on the platform', icon: 'public', to: '/organizer/events' },
                { k: 'archived', label: 'Closed', hint: 'Completed, archived, cancelled', icon: 'inventory_2', to: '/organizer/events' }
              ]"
              :key="row.k"
              :to="row.to"
              class="rounded-xl border border-primary-500/10 bg-white p-4 shadow-sm transition hover:border-primary-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-primary-700"
            >
              <div class="flex items-start gap-3">
                <div class="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary-500/10 text-primary-500">
                  <AppLucideIcon
                    :name="row.icon"
                    class="text-xl"
                  />
                </div>
                <div class="min-w-0 flex-1 text-right">
                  <p class="text-sm font-medium text-slate-500 dark:text-slate-400">
                    {{ row.label }}
                  </p>
                  <div
                    v-if="loading && !dash"
                    class="ml-auto mt-1.5 h-6 w-10 animate-pulse rounded bg-slate-100 dark:bg-slate-800"
                  />
                  <p
                    v-else
                    class="mt-0.5 text-xl font-bold tracking-tight text-slate-900 dark:text-white"
                  >
                    {{ row.k === 'draft' ? eventBuckets.draft : row.k === 'published' ? eventBuckets.published : eventBuckets.archived }}
                  </p>
                  <p class="mt-2 text-xs text-slate-400">
                    {{ row.hint }}
                  </p>
                </div>
              </div>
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
            <div
              v-if="loading && !dash"
              class="space-y-3"
            >
              <div
                v-for="n in 2"
                :key="n"
                class="h-16 animate-pulse rounded-xl bg-white dark:bg-slate-900"
              />
            </div>
            <p
              v-else-if="!dash?.pending_actions.length"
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
      >
        <div class="overflow-x-auto">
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
              v-for="event in upcomingTable.rows"
              :key="event.id"
            >
              <td class="px-4 py-2">
                <div class="flex items-center gap-3">
                  <div class="size-10 shrink-0 overflow-hidden rounded-lg">
                    <EventImage
                      :src="event.coverUrl"
                      :alt="event.title"
                      compact
                    />
                  </div>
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
        <div
          v-if="upcomingTable.lastPage > 1"
          class="border-t border-slate-100 px-4 py-3 dark:border-slate-800"
        >
          <AdminPagination
            :page="upcomingTable.page"
            :last-page="upcomingTable.lastPage"
            :from="upcomingTable.from"
            :to="upcomingTable.to"
            :total="upcomingTable.total"
            noun="events"
            @page-change="upcomingTable.onPageChange"
          />
        </div>
      </div>
    </section>

    <EventCreateModal
      v-model="showCreateModal"
      :loading="savingCreate"
      @created="handleCreateEventSubmit"
    />
  </div>
</template>
