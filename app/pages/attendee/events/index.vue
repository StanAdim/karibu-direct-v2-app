<script setup lang="ts">
import type { Event, EventExploreSortBy } from '~/types'
import { useLocalStorage } from '@vueuse/core'
import AppButton from '~/components/ui/AppButton.vue'
import AppModal from '~/components/common/AppModal.vue'
import AttendeeExploreEventCard from '~/components/attendee/events/AttendeeExploreEventCard.vue'
import AttendeeExploreFiltersPanel from '~/components/attendee/events/AttendeeExploreFiltersPanel.vue'

definePageMeta({
  layout: 'attendee',
  middleware: 'attendee',
})

useHead({
  title: 'Explore events',
})

const eventsStore = useEventsStore()

const {
  filters,
  exploreScope,
  ticketKind,
  loadError,
  hasRefinements,
  activeFilterChips,
  loadExplore,
  exploreMore,
  clearAllFilters,
} = useAttendeeExploreEventsFilters()

const filtersOpen = ref(false)
const viewMode = useLocalStorage<'grid' | 'list'>('attendee-explore-view', 'grid')

const sortSelectOptions = [
  { value: 'relevancy', label: 'Relevancy' },
  { value: 'date', label: 'Date' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
]

const sortSelectModel = computed({
  get(): string | null {
    return filters.sort_by
  },
  set(v: string | null) {
    filters.sort_by = (v ?? 'relevancy') as EventExploreSortBy
  },
})

const displayEvents = computed(() => eventsStore.events)
const totalCount = computed(() => eventsStore.pagination.total)
const showingCount = computed(() => displayEvents.value.length)
const initialLoading = computed(() => eventsStore.loading && displayEvents.value.length === 0)
const refreshing = computed(() => eventsStore.loading && displayEvents.value.length > 0)

function scopeTabClass(active: boolean): string {
  return active
    ? 'bg-primary-500 text-white shadow-md shadow-primary-500/25'
    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
}

function ticketKindTabClass(active: boolean): string {
  return active
    ? 'border-primary-500 bg-primary-500/10 text-primary-700 dark:text-primary-300'
    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-primary-500/40'
}

async function toggleEventSaved(ev: Event): Promise<void> {
  await eventsStore.toggleSavedEvent(ev.id, !(Boolean(ev.is_saved) || eventsStore.isEventSaved(ev.id)))
}

onMounted(() => {
  void Promise.all([
    loadExplore(true),
    eventsStore.fetchMySavedEvents(),
  ])
})
</script>

<template>
  <div class="space-y-5 pb-10">
    <header class="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
      <div>
        <h1 class="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
          Explore events
        </h1>
        <p class="mt-1 text-sm text-slate-600 dark:text-slate-400 max-w-xl">
          Find public events, save the ones you like, and get tickets in a few taps.
        </p>
      </div>
      <AppButton to="/attendee/saved" color="neutral" size="sm" icon="favorite">
        Saved
      </AppButton>
    </header>

    <div
      class="sticky top-0 z-20 -mx-3 px-3 sm:-mx-4 sm:px-4 lg:mx-0 lg:px-0 py-2 bg-slate-50/90 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200/70 dark:border-slate-800 lg:border-0 lg:bg-transparent lg:backdrop-blur-none lg:static lg:p-0"
    >
      <div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm p-3 sm:p-4 space-y-3">
        <div class="flex gap-2">
          <div class="relative flex-1 min-w-0">
            <AppLucideIcon name="search" class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              v-model="filters.search"
              type="search"
              placeholder="Search events, organizers, cities…"
              class="w-full rounded-xl bg-slate-100 dark:bg-slate-800 border-0 py-2.5 pl-10 pr-3 text-sm placeholder:text-slate-400 focus:ring-2 focus:ring-primary-500/25 outline-none"
              aria-label="Search events"
            >
          </div>
          <button
            type="button"
            class="lg:hidden shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200"
            :class="hasRefinements ? 'border-primary-500 bg-primary-500/10 text-primary-700 dark:text-primary-300' : ''"
            aria-label="Open filters"
            @click="filtersOpen = true"
          >
            <AppLucideIcon name="tune" class="text-base" />
            Filters
            <span
              v-if="activeFilterChips.length"
              class="min-w-5 h-5 px-1 rounded-full bg-primary-500 text-white text-[10px] leading-5 text-center"
            >
              {{ activeFilterChips.length }}
            </span>
          </button>
        </div>

        <div class="flex items-center justify-between gap-3 overflow-x-auto no-scrollbar pb-0.5">
          <div class="flex gap-2 shrink-0" role="tablist" aria-label="When">
            <button
              type="button"
              role="tab"
              :aria-selected="exploreScope === 'all'"
              :class="['shrink-0 rounded-full px-4 py-2 text-xs font-bold transition-all', scopeTabClass(exploreScope === 'all')]"
              @click="exploreScope = 'all'"
            >
              All
            </button>
            <button
              type="button"
              role="tab"
              :aria-selected="exploreScope === 'upcoming'"
              :class="['shrink-0 rounded-full px-4 py-2 text-xs font-bold transition-all', scopeTabClass(exploreScope === 'upcoming')]"
              @click="exploreScope = 'upcoming'"
            >
              Upcoming
            </button>
            <button
              type="button"
              role="tab"
              :aria-selected="exploreScope === 'live'"
              :class="['shrink-0 rounded-full px-4 py-2 text-xs font-bold transition-all', scopeTabClass(exploreScope === 'live')]"
              @click="exploreScope = 'live'"
            >
              Live now
            </button>
          </div>

          <div class="flex gap-2 shrink-0 justify-end" role="group" aria-label="Ticket type">
            <button
              type="button"
              :class="['shrink-0 rounded-xl border px-3 py-2 text-xs font-bold transition-colors', ticketKindTabClass(ticketKind === 'all')]"
              @click="ticketKind = 'all'"
            >
              All tickets
            </button>
            <button
              type="button"
              :class="['shrink-0 rounded-xl border px-3 py-2 text-xs font-bold transition-colors', ticketKindTabClass(ticketKind === 'free')]"
              @click="ticketKind = 'free'"
            >
              Free
            </button>
            <button
              type="button"
              :class="['shrink-0 rounded-xl border px-3 py-2 text-xs font-bold transition-colors', ticketKindTabClass(ticketKind === 'paid')]"
              @click="ticketKind = 'paid'"
            >
              Paid
            </button>
          </div>
        </div>

        <div v-if="hasRefinements" class="flex flex-wrap gap-2 items-center">
          <span class="text-[11px] font-bold uppercase tracking-wide text-slate-400">Active</span>
          <button
            v-for="chip in activeFilterChips"
            :key="chip.id"
            type="button"
            class="inline-flex items-center gap-1 rounded-full bg-primary-500/15 text-primary-700 dark:text-primary-300 pl-3 pr-2 py-1 text-xs font-semibold max-w-[16rem]"
            :aria-label="`Remove filter ${chip.label}`"
            @click="chip.clear()"
          >
            <span class="truncate">{{ chip.label }}</span>
            <AppLucideIcon name="close" class="text-sm shrink-0 opacity-70" />
          </button>
          <button
            type="button"
            class="ml-auto text-xs font-bold text-primary-600 dark:text-primary-400 hover:underline"
            @click="clearAllFilters"
          >
            Clear all
          </button>
        </div>
      </div>
    </div>

    <div class="flex flex-col lg:flex-row gap-5 lg:gap-6">
      <aside class="hidden lg:block lg:w-72 shrink-0 lg:sticky lg:top-24 lg:self-start">
        <div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm p-4">
          <div class="flex items-center justify-between mb-4">
            <h2 class="text-sm font-bold text-slate-900 dark:text-white">
              Filters
            </h2>
            <button
              v-if="hasRefinements"
              type="button"
              class="text-xs font-semibold text-primary-600 dark:text-primary-400 hover:underline"
              @click="clearAllFilters"
            >
              Reset
            </button>
          </div>
          <AttendeeExploreFiltersPanel v-model:filters="filters" />
        </div>
      </aside>

      <main class="flex-1 min-w-0 space-y-4" :aria-busy="eventsStore.loading">
        <div class="flex flex-col sm:flex-row sm:items-center gap-3">
          <p class="text-sm text-slate-600 dark:text-slate-400 flex-1 min-w-0">
            <template v-if="initialLoading">
              Searching events…
            </template>
            <template v-else>
              Showing
              <span class="font-semibold text-slate-800 dark:text-slate-200">{{ showingCount }}</span>
              <template v-if="totalCount > 0">
                of
                <span class="font-semibold text-slate-800 dark:text-slate-200">{{ totalCount }}</span>
              </template>
              {{ showingCount === 1 ? 'event' : 'events' }}
            </template>
          </p>
          <div class="flex items-center gap-2">
            <div class="flex-1 sm:flex-none sm:w-44 min-w-0">
              <AppSingleSelect
                v-model="sortSelectModel"
                placeholder="Sort"
                hide-label
                :options="sortSelectOptions"
                :show-selected-chip="false"
              />
            </div>
            <div class="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 p-0.5 bg-white dark:bg-slate-900" role="group" aria-label="Result layout">
              <button
                type="button"
                class="rounded-lg p-2 transition-colors"
                :class="viewMode === 'grid' ? 'bg-primary-500 text-white' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'"
                aria-label="Grid view"
                :aria-pressed="viewMode === 'grid'"
                @click="viewMode = 'grid'"
              >
                <AppLucideIcon name="grid_view" class="text-base" />
              </button>
              <button
                type="button"
                class="rounded-lg p-2 transition-colors"
                :class="viewMode === 'list' ? 'bg-primary-500 text-white' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'"
                aria-label="List view"
                :aria-pressed="viewMode === 'list'"
                @click="viewMode = 'list'"
              >
                <AppLucideIcon name="i-lucide-list" class="text-base" />
              </button>
            </div>
          </div>
        </div>

        <div
          v-if="loadError"
          class="rounded-2xl border border-red-200 dark:border-red-900/40 bg-red-50 dark:bg-red-950/30 p-4 flex flex-col sm:flex-row sm:items-center gap-3"
          role="alert"
        >
          <div class="flex items-start gap-2 text-red-800 dark:text-red-200 text-sm">
            <AppLucideIcon name="error" class="text-lg shrink-0" />
            <span>{{ loadError }}</span>
          </div>
          <AppButton class="sm:ml-auto shrink-0" color="neutral" @click="loadExplore(true)">
            Retry
          </AppButton>
        </div>

        <div
          v-if="initialLoading"
          :class="viewMode === 'list' ? 'grid gap-3' : 'grid gap-4 sm:grid-cols-2 xl:grid-cols-3'"
        >
          <div
            v-for="n in 6"
            :key="n"
            class="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden animate-pulse"
            :class="viewMode === 'list' ? 'flex' : ''"
          >
            <div :class="viewMode === 'list' ? 'w-56 shrink-0 aspect-[16/10] sm:aspect-auto bg-slate-200 dark:bg-slate-800' : 'aspect-[16/10] bg-slate-200 dark:bg-slate-800'" />
            <div class="p-4 space-y-3 flex-1">
              <div class="h-4 bg-slate-200 dark:bg-slate-800 rounded w-3/4" />
              <div class="h-3 bg-slate-200 dark:bg-slate-800 rounded w-1/2" />
              <div class="h-8 bg-slate-200 dark:bg-slate-800 rounded-xl w-full" />
            </div>
          </div>
        </div>

        <div
          v-else-if="displayEvents.length === 0"
          class="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-sm py-14 px-4 text-center"
        >
          <AppLucideIcon name="event_busy" class="text-5xl text-slate-300 dark:text-slate-600 mx-auto" />
          <p class="mt-4 text-slate-800 dark:text-slate-100 font-semibold text-lg">
            <template v-if="hasRefinements">
              No events match your filters
            </template>
            <template v-else>
              No events to show yet
            </template>
          </p>
          <p class="mt-2 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            <template v-if="exploreScope === 'live'">
              Nothing is live right now. Try
              <button type="button" class="text-primary-600 font-semibold hover:underline" @click="exploreScope = 'all'">
                all events
              </button>
              or upcoming.
            </template>
            <template v-else-if="hasRefinements">
              Widen search, drop a category, or reset ticket price filters.
            </template>
            <template v-else>
              Check back soon — new public events appear here as organizers publish them.
            </template>
          </p>
          <div class="mt-6 flex justify-center gap-3 flex-wrap">
            <AppButton v-if="hasRefinements" color="primary" @click="clearAllFilters">
              Reset filters
            </AppButton>
            <AppButton color="neutral" @click="loadExplore(true)">
              Refresh
            </AppButton>
          </div>
        </div>

        <div
          v-else
          :class="viewMode === 'list' ? 'grid gap-3' : 'grid gap-4 sm:grid-cols-2 xl:grid-cols-3'"
        >
          <AttendeeExploreEventCard
            v-for="event in displayEvents"
            :key="event.id"
            :event="event"
            :variant="viewMode"
            :saving="eventsStore.isSavingEvent(event.id)"
            @toggle-saved="toggleEventSaved"
          />
        </div>

        <div v-if="refreshing" class="flex justify-center py-2">
          <LoadingState text="Updating results…" />
        </div>

        <div
          v-if="displayEvents.length > 0"
          class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm p-4 text-center space-y-3"
        >
          <p class="text-sm text-slate-600 dark:text-slate-400">
            <template v-if="eventsStore.hasMorePages">
              Showing {{ showingCount }} of {{ totalCount || showingCount }} events
            </template>
            <template v-else>
              You’ve reached the end of this list
            </template>
          </p>
          <div v-if="eventsStore.hasMorePages" class="flex justify-center">
            <AppButton
              icon="arrow_forward"
              icon-position="right"
              color="primary"
              :disabled="eventsStore.loading"
              @click="exploreMore"
            >
              Load more
            </AppButton>
          </div>
        </div>
      </main>
    </div>

    <AppModal v-model="filtersOpen" max-width="sm" align="top">
      <div class="space-y-4 pr-6">
        <div class="flex items-center justify-between gap-2">
          <h2 class="text-base font-bold text-slate-900 dark:text-white">
            Filters
          </h2>
          <button
            type="button"
            class="text-xs font-semibold text-primary-600 dark:text-primary-400 hover:underline"
            @click="clearAllFilters"
          >
            Reset all
          </button>
        </div>
        <AttendeeExploreFiltersPanel v-model:filters="filters" show-sort />
        <AppButton block color="primary" @click="filtersOpen = false">
          Show results
        </AppButton>
      </div>
    </AppModal>
  </div>
</template>
