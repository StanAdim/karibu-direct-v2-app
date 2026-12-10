<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useDebounceFn } from '@vueuse/core'
import type { EventPublicBrowseItem } from '~/types'
import { loginUrlWithRedirect } from '~/utils/authRedirect'
import { getEventListingImageUrl } from '~/utils/eventImage'

definePageMeta({
  layout: 'public'
})

useSeoMeta({
  title: 'Explore events',
  description: 'Search public events by city, date, category, format, and price.'
})

const PAGE_SIZE = 12
const DATE_ANY = 'anytime'
const DATE_TODAY = 'today'
const DATE_WEEKEND = 'weekend'
const VENUE_TYPES = ['physical', 'virtual', 'hybrid'] as const
const PRICE_KEYS = ['free', '20000', '50000', '100000'] as const
const TABS = [
  { key: 'popular' as const, label: 'Popular', hint: 'Recently listed' },
  { key: 'upcoming' as const, label: 'Upcoming', hint: 'From today on' },
  { key: 'nearest' as const, label: 'Next 2 weeks', hint: 'Starting soon' }
]

type BrowseTab = typeof TABS[number]['key']
type WhenFilter = typeof DATE_ANY | typeof DATE_TODAY | typeof DATE_WEEKEND

const route = useRoute()
const router = useRouter()
const config = useRuntimeConfig()
const browseStore = usePublicEventBrowseStore()
const categoryStore = useEventCategoryStore()
const eventsStore = useEventsStore()
const notifications = useNotifications()
const { isAuthenticated } = useAuth()
const { options: locationSelectOptions, loading: regionsLoading } = useLocationRegionOptions()

const searchDraft = ref('')
const filtersOpen = ref(false)
const resultsAnchor = ref<HTMLElement | null>(null)
const unknownCategory = ref('')

function queryValue(key: string): string {
  const raw = route.query[key]
  if (typeof raw === 'string') return raw.trim()
  if (Array.isArray(raw) && typeof raw[0] === 'string') return raw[0].trim()
  return ''
}

const browseTab = computed<BrowseTab>(() => {
  const raw = queryValue('tab')
  return TABS.some(option => option.key === raw) ? raw as BrowseTab : 'popular'
})

const whenFilter = computed<WhenFilter>(() => {
  const raw = queryValue('when')
  if (raw === DATE_TODAY || raw === DATE_WEEKEND) return raw
  return DATE_ANY
})

const formatFilter = computed(() => {
  const raw = queryValue('type').toLowerCase()
  return (VENUE_TYPES as readonly string[]).includes(raw) ? raw : ''
})

const priceFilter = computed(() => {
  const raw = queryValue('price')
  return (PRICE_KEYS as readonly string[]).includes(raw) ? raw : 'any'
})

const locationFilter = computed(() => queryValue('location'))
const searchFilter = computed(() => queryValue('q'))

const explicitCategoryIds = computed(() =>
  queryValue('categories')
    .split(',')
    .map(id => id.trim())
    .filter(Boolean)
)

const categorySlug = computed(() => queryValue('category').toLowerCase())

const slugCategory = computed(() => {
  const slug = categorySlug.value
  if (!slug) return null
  return categoryStore.categories.find((category) => {
    const categorySlugValue = (category.slug || '').trim().toLowerCase()
    return categorySlugValue === slug || category.name.trim().toLowerCase() === slug
  }) ?? null
})

const categoryIds = computed(() => {
  const ids = [...explicitCategoryIds.value]
  if (slugCategory.value && !ids.includes(slugCategory.value.id)) ids.push(slugCategory.value.id)
  return ids
})

const pageNumber = computed(() => {
  const parsed = Number.parseInt(queryValue('page'), 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1
})

const locationModel = computed({
  get: () => locationFilter.value,
  set: (value: string) => patchQuery({ location: value.trim() || undefined })
})

const whenModel = computed({
  get: () => whenFilter.value,
  set: (value: WhenFilter) => patchQuery({ when: value === DATE_ANY ? undefined : value })
})

const formatModel = computed({
  get: () => formatFilter.value,
  set: (value: string) => patchQuery({ type: value || undefined })
})

const priceModel = computed({
  get: () => priceFilter.value,
  set: (value: string) => patchQuery({ price: value === 'any' ? undefined : value })
})

const categoryModel = computed({
  get: () => categoryIds.value,
  set: (ids: string[]) => {
    patchQuery({
      categories: ids.length ? ids.join(',') : undefined,
      category: undefined
    })
  }
})

function patchQuery(
  patch: Record<string, string | undefined>,
  options?: { keepPage?: boolean }
): void {
  const next: Record<string, string> = {}
  for (const [key, value] of Object.entries(route.query)) {
    if (typeof value === 'string' && value.trim()) next[key] = value
  }
  for (const [key, value] of Object.entries(patch)) {
    if (!value) delete next[key]
    else next[key] = value
  }
  if (!options?.keepPage) delete next.page
  void router.replace({ path: '/explore-events', query: next })
}

const pushSearch = useDebounceFn((value: string) => {
  const next = value.trim()
  if (next === searchFilter.value) return
  patchQuery({ q: next || undefined })
}, 300)

watch(searchDraft, value => void pushSearch(value))

watch(searchFilter, (value) => {
  if (searchDraft.value !== value) searchDraft.value = value
}, { immediate: true })

function submitSearch(): void {
  const next = searchDraft.value.trim()
  if (next === searchFilter.value) return
  patchQuery({ q: next || undefined })
}

function clearSearch(): void {
  searchDraft.value = ''
  patchQuery({ q: undefined })
}

function startOfLocalDay(date: Date): Date {
  const copy = new Date(date)
  copy.setHours(0, 0, 0, 0)
  return copy
}

function endOfLocalDay(date: Date): Date {
  const copy = new Date(date)
  copy.setHours(23, 59, 59, 999)
  return copy
}

function weekendRange(): { start_date: string; end_date: string } {
  const today = startOfLocalDay(new Date())
  const day = today.getDay()
  const friday = new Date(today)
  if (day === 0) friday.setDate(friday.getDate() - 2)
  else if (day === 6) friday.setDate(friday.getDate() - 1)
  else friday.setDate(friday.getDate() + ((5 - day + 7) % 7))
  const sunday = endOfLocalDay(friday)
  sunday.setDate(friday.getDate() + 2)
  return {
    start_date: startOfLocalDay(friday).toISOString(),
    end_date: sunday.toISOString()
  }
}

function dateRange(): { start_date?: string; end_date?: string } {
  if (whenFilter.value === DATE_TODAY) {
    const today = new Date()
    return {
      start_date: startOfLocalDay(today).toISOString(),
      end_date: endOfLocalDay(today).toISOString()
    }
  }
  if (whenFilter.value === DATE_WEEKEND) return weekendRange()
  return {}
}

const activeChips = computed(() => {
  const chips: Array<{ id: string; label: string; clear: () => void }> = []
  if (searchFilter.value) {
    chips.push({
      id: 'q',
      label: `“${searchFilter.value}”`,
      clear: clearSearch
    })
  }
  if (locationFilter.value) {
    chips.push({
      id: 'location',
      label: locationFilter.value,
      clear: () => patchQuery({ location: undefined })
    })
  }
  if (whenFilter.value === DATE_TODAY) {
    chips.push({ id: 'when', label: 'Today', clear: () => patchQuery({ when: undefined }) })
  }
  if (whenFilter.value === DATE_WEEKEND) {
    chips.push({ id: 'when', label: 'This weekend', clear: () => patchQuery({ when: undefined }) })
  }
  if (formatFilter.value) {
    const label = formatFilter.value === 'virtual'
      ? 'Online'
      : formatFilter.value === 'hybrid'
        ? 'Hybrid'
        : 'In person'
    chips.push({ id: 'type', label, clear: () => patchQuery({ type: undefined }) })
  }
  if (priceFilter.value === 'free') {
    chips.push({ id: 'price', label: 'Free', clear: () => patchQuery({ price: undefined }) })
  }
  else if (priceFilter.value !== 'any') {
    chips.push({
      id: 'price',
      label: `Under ${Number(priceFilter.value).toLocaleString('en-US')}`,
      clear: () => patchQuery({ price: undefined })
    })
  }
  for (const id of explicitCategoryIds.value) {
    const match = categoryStore.categories.find(category => category.id === id)
    chips.push({
      id: `category-${id}`,
      label: match?.name || 'Category',
      clear: () => patchQuery({
        categories: explicitCategoryIds.value.filter(item => item !== id).join(',') || undefined
      })
    })
  }
  if (categorySlug.value) {
    chips.push({
      id: 'category-slug',
      label: slugCategory.value?.name || categorySlug.value,
      clear: () => patchQuery({ category: undefined })
    })
  }
  return chips
})

const refinementCount = computed(() => activeChips.value.length)

function resetFilters(): void {
  searchDraft.value = ''
  unknownCategory.value = ''
  filtersOpen.value = false
  void router.replace({ path: '/explore-events' })
}

async function loadFromRoute(): Promise<void> {
  unknownCategory.value = ''
  if (categorySlug.value) {
    if (!categoryStore.categories.length) await categoryStore.fetchCategories()
    if (!slugCategory.value) unknownCategory.value = queryValue('category')
  }

  const dates = dateRange()
  const priceMax = priceFilter.value === 'any'
    ? null
    : priceFilter.value === 'free'
      ? 0
      : Number(priceFilter.value)

  await browseStore.fetchBrowse({
    page: pageNumber.value,
    size: PAGE_SIZE,
    browse_tab: browseTab.value,
    ...(categoryIds.value.length ? { category_ids: categoryIds.value } : {}),
    search: searchFilter.value,
    ...(dates.start_date ? { start_date: dates.start_date } : {}),
    ...(dates.end_date ? { end_date: dates.end_date } : {}),
    price_max: priceMax,
    location: locationFilter.value || undefined,
    venue_type: formatFilter.value || undefined
  })
}

watch(() => route.fullPath, () => {
  void loadFromRoute()
}, { immediate: true })

function goToPage(nextPage: number): void {
  if (nextPage < 1 || nextPage > totalPages.value || nextPage === browseStore.pagination.page) return
  patchQuery(
    { page: nextPage > 1 ? String(nextPage) : undefined },
    { keepPage: true }
  )
  resultsAnchor.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

const totalPages = computed(() => Math.max(1, browseStore.pagination.last_page))

const visiblePages = computed<Array<number | 'gap'>>(() => {
  const current = browseStore.pagination.page
  const total = totalPages.value
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1)
  const tokens: Array<number | 'gap'> = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)
  if (start > 2) tokens.push('gap')
  for (let page = start; page <= end; page += 1) tokens.push(page)
  if (end < total - 1) tokens.push('gap')
  tokens.push(total)
  return tokens
})

const resultSummary = computed(() => {
  const total = browseStore.pagination.total
  if (browseStore.loading && total === 0) return 'Looking for events'
  if (total === 0) return 'No events match'
  const perPage = browseStore.pagination.per_page || PAGE_SIZE
  const page = browseStore.pagination.page
  const from = (page - 1) * perPage + 1
  const to = Math.min(page * perPage, total)
  const noun = total === 1 ? 'event' : 'events'
  return `Showing ${from}–${to} of ${total} ${noun}`
})

const initialLoading = computed(() => browseStore.loading && browseStore.items.length === 0 && !browseStore.error)
const refreshing = computed(() => browseStore.loading && browseStore.items.length > 0)

function browseImage(item: EventPublicBrowseItem): string {
  return getEventListingImageUrl(item, String(config.public.apiBase ?? ''))
}

function browseVenueLine(item: EventPublicBrowseItem): string {
  const bits = [item.venue_name, item.venue_city].filter(Boolean)
  return bits.length ? bits.join(', ') : 'Location to be announced'
}

function browseRowDate(evt: EventPublicBrowseItem): string {
  const start = new Date(evt.start_date)
  const end = new Date(evt.end_date)
  const sameDay = start.getFullYear() === end.getFullYear()
    && start.getMonth() === end.getMonth()
    && start.getDate() === end.getDate()
  if (!sameDay) {
    const startLabel = start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    const endLabel = end.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    return `${startLabel} – ${endLabel}`
  }
  return start.toLocaleString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  })
}

const { formatFromSource } = useCurrency()

function browsePriceLabel(item: EventPublicBrowseItem): string {
  const price = item.min_ticket_price
  if (price == null || price === 0) return 'Free'
  return `From ${formatFromSource(Number(price), (item.currency || 'TZS').toUpperCase())}`
}

function categoryBadge(item: EventPublicBrowseItem): string {
  return item.primary_category_name?.trim() || 'Event'
}

async function toggleSaved(eventId: string): Promise<void> {
  if (!isAuthenticated.value) {
    await navigateTo(loginUrlWithRedirect(route.fullPath))
    return
  }
  try {
    await eventsStore.toggleSavedEvent(eventId)
  }
  catch {
    notifications.error({
      title: 'Could not update saved events',
      description: 'Try again in a moment.'
    })
  }
}

onMounted(() => {
  void categoryStore.fetchCategories()
  if (isAuthenticated.value) void eventsStore.fetchMySavedEvents()
})
</script>

<template>
  <div class="public-page-bg min-h-[50vh]">
    <section class="public-container py-6 lg:py-8">
      <PublicMotionReveal class="mb-6 max-w-3xl space-y-2" variant="fade-up">
        <p class="public-eyebrow">
          Discover
        </p>
        <h1 class="public-heading-xl">
          Explore events
        </h1>
        <p class="public-prose-muted">
          Search concerts, workshops, and meetups, then narrow by city, date, format, and price.
        </p>
      </PublicMotionReveal>

      <form class="mb-4" role="search" @submit.prevent="submitSearch">
        <label class="relative block">
          <span class="sr-only">Search events</span>
          <AppLucideIcon
            name="search"
            class="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg text-primary-500"
          />
          <input
            v-model="searchDraft"
            type="search"
            name="q"
            placeholder="Search events, artists, or venues"
            class="public-focus-ring w-full rounded-2xl border border-slate-200 bg-white py-3.5 pl-11 pr-28 text-sm text-slate-800 shadow-sm outline-none placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
          <button
            v-if="searchDraft"
            type="button"
            class="public-focus-ring absolute right-16 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            aria-label="Clear search"
            @click="clearSearch"
          >
            <AppLucideIcon name="close" class="text-base" />
          </button>
          <button
            type="submit"
            class="public-focus-ring absolute right-2 top-1/2 -translate-y-1/2 rounded-xl bg-primary-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-primary-600"
          >
            Search
          </button>
        </label>
      </form>

      <div v-if="activeChips.length || unknownCategory" class="mb-4 flex flex-wrap items-center gap-2">
        <button
          v-for="chip in activeChips"
          :key="chip.id"
          type="button"
          class="public-focus-ring inline-flex max-w-[16rem] items-center gap-1 rounded-full bg-primary-500/10 py-1 pl-3 pr-2 text-xs font-semibold text-primary-700 dark:text-primary-300"
          :aria-label="`Remove ${chip.label}`"
          @click="chip.clear()"
        >
          <span class="truncate">{{ chip.label }}</span>
          <AppLucideIcon name="close" class="shrink-0 text-sm opacity-70" />
        </button>
        <button
          v-if="activeChips.length"
          type="button"
          class="text-xs font-semibold text-slate-500 underline-offset-2 hover:underline dark:text-slate-400"
          @click="resetFilters"
        >
          Clear all
        </button>
        <p v-if="unknownCategory" class="w-full text-sm text-amber-700 dark:text-amber-300">
          No category matches “{{ unknownCategory }}”. Results are not limited to that category.
        </p>
      </div>

      <div class="flex flex-col gap-6 lg:flex-row">
        <aside class="hidden w-72 shrink-0 lg:block">
          <div class="public-card-surface sticky top-24 p-5 lg:top-28">
            <div class="mb-5 flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
              <h2 class="text-base font-bold text-slate-900 dark:text-white">
                Filters
              </h2>
              <button
                type="button"
                class="text-xs font-semibold text-primary-600 hover:underline disabled:cursor-not-allowed disabled:opacity-40 dark:text-primary-300"
                :disabled="refinementCount === 0 && browseTab === 'popular'"
                @click="resetFilters"
              >
                Reset
              </button>
            </div>
            <PublicExploreFilters
              v-model:location="locationModel"
              v-model:when="whenModel"
              v-model:format="formatModel"
              v-model:price="priceModel"
              v-model:category-ids="categoryModel"
              :location-options="locationSelectOptions"
              :locations-loading="regionsLoading"
            />
          </div>
        </aside>

        <div class="min-w-0 flex-1">
          <div ref="resultsAnchor" class="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p class="text-sm font-medium text-slate-600 dark:text-slate-300" aria-live="polite">
              {{ resultSummary }}
              <span v-if="refreshing" class="text-slate-400"> · Updating</span>
            </p>
            <div class="flex items-center gap-2">
              <button
                type="button"
                class="public-focus-ring inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 lg:hidden dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                :class="refinementCount ? 'border-primary-500 text-primary-700 dark:text-primary-300' : ''"
                @click="filtersOpen = true"
              >
                <AppLucideIcon name="tune" class="text-base" />
                Filters
                <span
                  v-if="refinementCount"
                  class="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary-500 px-1 text-[10px] leading-none text-white"
                >
                  {{ refinementCount }}
                </span>
              </button>
              <div
                class="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900 sm:flex-none"
                role="tablist"
                aria-label="Sort events"
              >
                <button
                  v-for="option in TABS"
                  :key="option.key"
                  type="button"
                  role="tab"
                  class="public-focus-ring shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold transition"
                  :class="browseTab === option.key
                    ? 'bg-primary-500 text-white'
                    : 'text-slate-500 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'"
                  :aria-selected="browseTab === option.key"
                  :title="option.hint"
                  @click="patchQuery({ tab: option.key === 'popular' ? undefined : option.key })"
                >
                  {{ option.label }}
                </button>
              </div>
            </div>
          </div>

          <div
            v-if="initialLoading"
            class="grid grid-cols-1 gap-6 md:grid-cols-2"
            aria-busy="true"
            aria-live="polite"
          >
            <PublicEventCardSkeleton v-for="n in 4" :key="n" />
          </div>

          <div
            v-else-if="browseStore.error"
            class="public-card-surface px-6 py-12 text-center"
          >
            <AppLucideIcon name="cloud_off" class="text-5xl text-slate-300" />
            <p class="mt-3 font-semibold text-slate-800 dark:text-slate-100">
              Events could not be loaded
            </p>
            <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Check your connection, then try again.
            </p>
            <button
              type="button"
              class="public-focus-ring mt-5 rounded-xl bg-primary-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-primary-600"
              @click="loadFromRoute"
            >
              Try again
            </button>
          </div>

          <div
            v-else-if="browseStore.items.length === 0"
            class="public-card-surface px-6 py-12 text-center"
          >
            <AppLucideIcon name="event_busy" class="text-5xl text-slate-300" />
            <p class="mt-3 font-semibold text-slate-800 dark:text-slate-100">
              No events match these filters
            </p>
            <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Try another city, a wider date, or clear the search.
            </p>
            <button
              v-if="refinementCount"
              type="button"
              class="public-focus-ring mt-5 rounded-xl bg-primary-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-primary-600"
              @click="resetFilters"
            >
              Clear filters
            </button>
          </div>

          <div
            v-else
            class="grid grid-cols-1 gap-6 md:grid-cols-2"
            :class="refreshing ? 'opacity-60' : ''"
            :aria-busy="refreshing"
          >
            <article
              v-for="event in browseStore.items"
              :key="event.id"
              class="group/card relative h-full"
            >
              <NuxtLink
                :to="`/explore-events/${event.slug}`"
                class="public-focus-ring flex h-full flex-col overflow-hidden rounded-[var(--radius-public-card)] border border-slate-200/80 bg-white/95 shadow-[var(--shadow-public-card)] transition hover:-translate-y-1 hover:border-primary-200/80 hover:shadow-[var(--shadow-public-card-hover)] dark:border-slate-800/90 dark:bg-slate-900/95 dark:hover:border-primary-500/25"
              >
                <div class="relative aspect-[16/10] overflow-hidden">
                  <img
                    :src="browseImage(event)"
                    :alt="event.title"
                    loading="lazy"
                    decoding="async"
                    class="h-full w-full object-cover transition duration-700 group-hover/card:scale-[1.04]"
                  >
                  <span class="absolute bottom-3 left-3 rounded-lg bg-slate-950/75 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-white backdrop-blur-sm">
                    {{ categoryBadge(event) }}
                  </span>
                </div>
                <div class="flex flex-1 flex-col gap-2 p-5">
                  <div class="flex items-start justify-between gap-3 text-xs font-bold text-primary-600 dark:text-primary-300">
                    <span>{{ browseRowDate(event) }}</span>
                    <span class="shrink-0 text-slate-900 dark:text-white">{{ browsePriceLabel(event) }}</span>
                  </div>
                  <h2 class="line-clamp-2 text-lg font-bold leading-snug text-slate-900 dark:text-white">
                    {{ event.title }}
                  </h2>
                  <p class="flex items-center gap-1.5 text-sm text-slate-500 dark:text-slate-400">
                    <AppLucideIcon name="location_on" class="text-base" />
                    <span class="line-clamp-1">{{ browseVenueLine(event) }}</span>
                  </p>
                  <p class="public-card-cta mt-auto flex items-center justify-between pt-2 text-sm font-bold text-primary-600 dark:text-primary-400">
                    <span>{{ browsePriceLabel(event) === 'Free' ? 'Register free' : 'View tickets' }}</span>
                    <AppLucideIcon name="arrow_forward" class="text-base transition group-hover/card:translate-x-0.5" />
                  </p>
                </div>
              </NuxtLink>
              <button
                type="button"
                class="public-focus-ring absolute right-3 top-3 z-10 rounded-full bg-white/95 p-2 shadow-md backdrop-blur-sm transition hover:text-primary-500 dark:bg-slate-900/90"
                :class="eventsStore.isEventSaved(event.id) ? 'text-primary-500' : 'text-slate-400'"
                :aria-pressed="eventsStore.isEventSaved(event.id)"
                :aria-label="eventsStore.isEventSaved(event.id) ? 'Remove saved event' : 'Save event'"
                :disabled="eventsStore.isSavingEvent(event.id)"
                @click="toggleSaved(event.id)"
              >
                <AppLucideIcon name="favorite" class="text-lg" />
              </button>
            </article>
          </div>

          <nav
            v-if="!browseStore.error && totalPages > 1 && browseStore.items.length"
            class="mt-6 flex flex-wrap items-center justify-center gap-2"
            aria-label="Result pages"
          >
            <button
              type="button"
              class="public-focus-ring flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-primary-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              :disabled="browseStore.pagination.page <= 1 || browseStore.loading"
              aria-label="Previous page"
              @click="goToPage(browseStore.pagination.page - 1)"
            >
              <AppLucideIcon name="chevron_left" />
            </button>
            <template v-for="(token, index) in visiblePages" :key="`${token}-${index}`">
              <span
                v-if="token === 'gap'"
                class="px-1 text-sm text-slate-400"
                aria-hidden="true"
              >…</span>
              <button
                v-else
                type="button"
                class="public-focus-ring h-10 min-w-10 rounded-xl px-3 text-sm font-bold transition"
                :class="browseStore.pagination.page === token
                  ? 'bg-primary-500 text-white'
                  : 'text-slate-600 hover:bg-primary-50 dark:text-slate-300 dark:hover:bg-slate-800'"
                :aria-current="browseStore.pagination.page === token ? 'page' : undefined"
                @click="goToPage(token)"
              >
                {{ token }}
              </button>
            </template>
            <button
              type="button"
              class="public-focus-ring flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-primary-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              :disabled="browseStore.pagination.page >= totalPages || browseStore.loading"
              aria-label="Next page"
              @click="goToPage(browseStore.pagination.page + 1)"
            >
              <AppLucideIcon name="chevron_right" />
            </button>
          </nav>
        </div>
      </div>
    </section>

    <AppModal v-model="filtersOpen" max-width="md" align="top">
      <div>
        <div class="mb-5 flex items-center justify-between pr-8">
          <h2 class="text-lg font-bold text-slate-900 dark:text-white">
            Filters
          </h2>
          <button
            type="button"
            class="text-xs font-semibold text-primary-600 hover:underline dark:text-primary-300"
            @click="resetFilters"
          >
            Reset
          </button>
        </div>
        <PublicExploreFilters
          v-model:location="locationModel"
          v-model:when="whenModel"
          v-model:format="formatModel"
          v-model:price="priceModel"
          v-model:category-ids="categoryModel"
          :location-options="locationSelectOptions"
          :locations-loading="regionsLoading"
        />
        <button
          type="button"
          class="public-focus-ring mt-6 w-full rounded-xl bg-primary-500 py-3 text-sm font-bold text-white hover:bg-primary-600"
          @click="filtersOpen = false"
        >
          Show results
        </button>
      </div>
    </AppModal>
  </div>
</template>
