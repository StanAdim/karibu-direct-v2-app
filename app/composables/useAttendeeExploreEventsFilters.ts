import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue'
import type { LocationQuery, LocationQueryValue } from 'vue-router'
import type { EventExploreSortBy, EventFilters } from '~/types'
import { EXPLORE_PAGE_SIZE, PRICE_SLIDER_MAX } from '~/constants/attendeeExplore'

const DEBOUNCE_MS = 420

export type ExploreTimeScope = 'all' | 'upcoming' | 'live'
export type ExploreTicketKind = 'all' | 'free' | 'paid'

export type ExploreFilterChip = {
  id: string
  label: string
  clear: () => void
}

const SORT_VALUES: EventExploreSortBy[] = ['relevancy', 'date', 'price_asc', 'price_desc']

function firstQueryValue(v: LocationQueryValue | LocationQueryValue[] | undefined): string {
  if (Array.isArray(v)) return typeof v[0] === 'string' ? v[0] : ''
  return typeof v === 'string' ? v : ''
}

function parseSort(raw: string): EventExploreSortBy {
  return (SORT_VALUES as string[]).includes(raw) ? (raw as EventExploreSortBy) : 'relevancy'
}

function parseScope(raw: string): ExploreTimeScope {
  if (raw === 'upcoming' || raw === 'live') return raw
  return 'all'
}

function parseKind(raw: string): ExploreTicketKind {
  if (raw === 'free' || raw === 'paid') return raw
  return 'all'
}

function parseIntOr(raw: string, fallback: number): number {
  const n = Number(raw)
  return Number.isFinite(n) ? n : fallback
}

function queriesLooselyEqual(a: LocationQuery, b: Record<string, string>): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)])
  for (const key of keys) {
    const av = firstQueryValue(a[key])
    const bv = b[key] ?? ''
    if (av !== bv) return false
  }
  return true
}

export function useAttendeeExploreEventsFilters() {
  const eventsStore = useEventsStore()
  const route = useRoute()
  const router = useRouter()

  const filters = reactive({
    category_ids: [] as string[],
    price_min: 0,
    price_max: PRICE_SLIDER_MAX as number | null,
    location: null as string | null,
    search: '',
    sort_by: 'relevancy' as EventExploreSortBy,
  })

  const exploreScope = ref<ExploreTimeScope>('all')
  const ticketKind = ref<ExploreTicketKind>('all')
  const loadError = ref<string | null>(null)

  let syncingFromRoute = false
  let debounceTimer: ReturnType<typeof setTimeout> | null = null

  function clearSchedule(): void {
    if (debounceTimer) clearTimeout(debounceTimer)
    debounceTimer = null
  }

  function clampPrices(): void {
    if (filters.price_min < 0) filters.price_min = 0
    if (filters.price_min > PRICE_SLIDER_MAX) filters.price_min = PRICE_SLIDER_MAX
    if (filters.price_max != null) {
      if (filters.price_max < 0) filters.price_max = 0
      if (filters.price_max > PRICE_SLIDER_MAX) filters.price_max = PRICE_SLIDER_MAX
      if (filters.price_min > filters.price_max) {
        filters.price_min = filters.price_max
      }
    }
  }

  function applyQuery(query: LocationQuery): void {
    filters.search = firstQueryValue(query.q)
    exploreScope.value = parseScope(firstQueryValue(query.scope))
    ticketKind.value = parseKind(firstQueryValue(query.kind))
    const city = firstQueryValue(query.city).trim()
    filters.location = city.length ? city : null
    filters.sort_by = parseSort(firstQueryValue(query.sort))
    const minRaw = firstQueryValue(query.min)
    filters.price_min = minRaw ? Math.max(0, parseIntOr(minRaw, 0)) : 0
    const maxRaw = firstQueryValue(query.max)
    filters.price_max = maxRaw ? parseIntOr(maxRaw, PRICE_SLIDER_MAX) : PRICE_SLIDER_MAX
    const cats = firstQueryValue(query.cats)
    filters.category_ids = cats
      ? cats.split(',').map(s => s.trim()).filter(Boolean)
      : []
    clampPrices()
  }

  function stateToQuery(): Record<string, string> {
    const q: Record<string, string> = {}
    const search = filters.search.trim()
    if (search) q.q = search
    if (exploreScope.value !== 'all') q.scope = exploreScope.value
    if (ticketKind.value !== 'all') q.kind = ticketKind.value
    const city = filters.location?.trim()
    if (city) q.city = city
    if (filters.sort_by !== 'relevancy') q.sort = filters.sort_by
    if (filters.price_min > 0) q.min = String(filters.price_min)
    if (filters.price_max != null && filters.price_max < PRICE_SLIDER_MAX) {
      q.max = String(filters.price_max)
    }
    if (filters.category_ids.length) q.cats = filters.category_ids.join(',')
    return q
  }

  async function writeQuery(): Promise<void> {
    if (syncingFromRoute) return
    const next = stateToQuery()
    if (queriesLooselyEqual(route.query, next)) return
    await router.replace({ path: route.path, query: next })
  }

  function effectivePriceMax(): number | undefined {
    if (ticketKind.value === 'free') return 0
    if (filters.price_max == null) return undefined
    if (filters.price_max >= PRICE_SLIDER_MAX) return undefined
    return filters.price_max
  }

  function buildExploreEventFilters(extra?: Partial<EventFilters>): EventFilters {
    clampPrices()
    const loc = filters.location?.trim() || undefined
    const cats =
      filters.category_ids.length ? [...filters.category_ids] : undefined

    const sortByEffective = exploreScope.value === 'live' ? 'date' : filters.sort_by

    const out: EventFilters = {
      status: 'published',
      visibility: 'public',
      ...(cats?.length ? { category_ids: cats } : {}),
      search: filters.search.trim() || undefined,
      sort_by: sortByEffective,
      ...(loc ? { location: loc } : {}),
      ...extra,
    }

    if (exploreScope.value === 'upcoming') {
      out.start_date = new Date().toISOString()
    }

    if (exploreScope.value === 'live') {
      out.live_only = true
    }

    const priceMax = effectivePriceMax()

    if (ticketKind.value === 'free') {
      out.price_max = 0
    }
    else if (ticketKind.value === 'paid') {
      out.price_min = filters.price_min > 0 ? filters.price_min : 1
      if (priceMax != null) out.price_max = priceMax
    }
    else {
      if (filters.price_min > 0) out.price_min = filters.price_min
      if (priceMax != null) out.price_max = priceMax
    }

    return out
  }

  async function loadExplore(resetPaging = true): Promise<void> {
    loadError.value = null
    if (resetPaging) {
      eventsStore.setPage(1)
      eventsStore.setPerPage(EXPLORE_PAGE_SIZE)
    }
    try {
      await eventsStore.fetchEvents(buildExploreEventFilters())
    }
    catch (e: unknown) {
      const msg = e && typeof e === 'object' && 'message' in e
        ? String((e as { message?: string }).message)
        : 'Could not load events'
      loadError.value = msg
    }
  }

  function scheduleDebouncedLoad(): void {
    clearSchedule()
    debounceTimer = setTimeout(() => {
      debounceTimer = null
      void loadExplore(true)
    }, DEBOUNCE_MS)
  }

  function scheduleImmediateLoad(): void {
    clearSchedule()
    void loadExplore(true)
  }

  const hasRefinements = computed(() =>
    filters.category_ids.length > 0
    || filters.price_min > 0
    || (filters.price_max != null && filters.price_max < PRICE_SLIDER_MAX)
    || Boolean(filters.location?.trim())
    || Boolean(filters.search.trim())
    || exploreScope.value !== 'all'
    || ticketKind.value !== 'all',
  )

  function clearAllFilters(): void {
    syncingFromRoute = true
    filters.category_ids = []
    filters.price_min = 0
    filters.price_max = PRICE_SLIDER_MAX
    filters.location = null
    filters.search = ''
    filters.sort_by = 'relevancy'
    exploreScope.value = 'all'
    ticketKind.value = 'all'
    void nextTick(() => {
      syncingFromRoute = false
      void writeQuery()
      scheduleImmediateLoad()
    })
  }

  function removeCategory(id: string): void {
    filters.category_ids = filters.category_ids.filter(c => c !== id)
  }

  const activeFilterChips = computed<ExploreFilterChip[]>(() => {
    const chips: ExploreFilterChip[] = []
    if (exploreScope.value !== 'all') {
      chips.push({
        id: 'scope',
        label: exploreScope.value === 'upcoming' ? 'Upcoming' : 'Live now',
        clear: () => { exploreScope.value = 'all' },
      })
    }
    if (ticketKind.value !== 'all') {
      chips.push({
        id: 'kind',
        label: ticketKind.value === 'free' ? 'Free' : 'Paid',
        clear: () => { ticketKind.value = 'all' },
      })
    }
    const q = filters.search.trim()
    if (q) {
      chips.push({
        id: 'search',
        label: `“${q}”`,
        clear: () => { filters.search = '' },
      })
    }
    const city = filters.location?.trim()
    if (city) {
      chips.push({
        id: 'city',
        label: city,
        clear: () => { filters.location = null },
      })
    }
    if (filters.category_ids.length) {
      chips.push({
        id: 'cats',
        label: filters.category_ids.length === 1
          ? '1 category'
          : `${filters.category_ids.length} categories`,
        clear: () => { filters.category_ids = [] },
      })
    }
    if (filters.price_min > 0 || (filters.price_max != null && filters.price_max < PRICE_SLIDER_MAX)) {
      const min = filters.price_min.toLocaleString()
      const max = (filters.price_max ?? PRICE_SLIDER_MAX) >= PRICE_SLIDER_MAX
        ? 'any'
        : (filters.price_max ?? PRICE_SLIDER_MAX).toLocaleString()
      chips.push({
        id: 'price',
        label: `TZS ${min}–${max}`,
        clear: () => {
          filters.price_min = 0
          filters.price_max = PRICE_SLIDER_MAX
        },
      })
    }
    return chips
  })

  applyQuery(route.query)

  watch(
    () => ({
      price_min: filters.price_min,
      price_max: filters.price_max,
      location: filters.location,
      search: filters.search,
      sort_by: filters.sort_by,
    }),
    () => {
      if (syncingFromRoute) return
      clampPrices()
      void writeQuery()
      scheduleDebouncedLoad()
    },
    { deep: true },
  )

  watch(
    () => filters.category_ids.slice(),
    () => {
      if (syncingFromRoute) return
      void writeQuery()
      scheduleImmediateLoad()
    },
  )

  watch(exploreScope, () => {
    if (syncingFromRoute) return
    void writeQuery()
    scheduleImmediateLoad()
  })

  watch(ticketKind, () => {
    if (syncingFromRoute) return
    void writeQuery()
    scheduleImmediateLoad()
  })

  watch(
    () => route.query,
    (q) => {
      if (queriesLooselyEqual(q, stateToQuery())) return
      syncingFromRoute = true
      applyQuery(q)
      void nextTick(() => {
        syncingFromRoute = false
      })
      scheduleImmediateLoad()
    },
  )

  onBeforeUnmount(() => clearSchedule())

  async function exploreMore(): Promise<void> {
    if (!eventsStore.hasMorePages) return
    loadError.value = null
    const next = eventsStore.pagination.per_page + EXPLORE_PAGE_SIZE
    eventsStore.setPerPage(next)
    try {
      await eventsStore.fetchEvents(buildExploreEventFilters())
    }
    catch (e: unknown) {
      const msg = e && typeof e === 'object' && 'message' in e
        ? String((e as { message?: string }).message)
        : 'Could not load more events'
      loadError.value = msg
    }
  }

  return {
    filters,
    exploreScope,
    ticketKind,
    loadError,
    hasRefinements,
    activeFilterChips,
    PRICE_SLIDER_MAX,
    buildExploreEventFilters,
    loadExplore,
    exploreMore,
    clearAllFilters,
    removeCategory,
  }
}
