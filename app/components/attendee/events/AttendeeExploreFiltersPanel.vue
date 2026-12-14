<script setup lang="ts">
import type { EventExploreSortBy } from '~/types'
import { PRICE_SLIDER_MAX } from '~/constants/attendeeExplore'

const filters = defineModel<{
  category_ids: string[]
  price_min: number
  price_max: number | null
  location: string | null
  search: string
  sort_by: EventExploreSortBy
}>('filters', { required: true })

withDefaults(defineProps<{
  showSort?: boolean
  /** `inline` lays the filters out in a horizontal grid (for use in a top bar). */
  layout?: 'stack' | 'inline'
  /**
   * `selects` renders only Categories + City as compact label-less controls (for the search row);
   * `price` renders only the price range inputs; `all` renders everything.
   */
  part?: 'all' | 'selects' | 'price'
}>(), { part: 'all' })

const { options: locationSelectOptions, loading: regionsLoading } = useLocationRegionOptions()

const sortSelectOptions = [
  { value: 'relevancy', label: 'Relevancy' },
  { value: 'date', label: 'Date' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
]

const locationSelectModel = computed({
  get(): string | null {
    const loc = filters.value.location
    if (loc == null) return null
    const t = String(loc).trim()
    return t.length ? t : null
  },
  set(v: string | null) {
    filters.value.location = v?.trim() ? v : null
  },
})

const sortSelectModel = computed({
  get(): string | null {
    return filters.value.sort_by
  },
  set(v: string | null) {
    filters.value.sort_by = (v ?? 'relevancy') as EventExploreSortBy
  },
})

const priceInputClass = 'w-28 rounded-lg bg-slate-100 dark:bg-slate-800 border-0 h-9 px-3 text-sm placeholder:text-slate-400 focus:ring-2 focus:ring-primary-500/25 outline-none'

function parsePrice(v: string | number | null): number | null {
  if (v === '' || v == null) return null
  const n = Number(v)
  return Number.isFinite(n) ? Math.max(0, Math.round(n)) : null
}

// Empty min = 0; empty max = "Any" (represented by PRICE_SLIDER_MAX in the filters state).
const priceMinModel = computed<string | number>({
  get: () => (filters.value.price_min > 0 ? filters.value.price_min : ''),
  set: (v) => {
    filters.value.price_min = parsePrice(v) ?? 0
  },
})

const priceMaxModel = computed<string | number>({
  get: () => {
    const max = filters.value.price_max
    return max == null || max >= PRICE_SLIDER_MAX ? '' : max
  },
  set: (v) => {
    filters.value.price_max = parsePrice(v) ?? PRICE_SLIDER_MAX
  },
})
</script>

<template>
  <div v-if="part === 'selects'" class="items-center gap-2">
    <div class="w-56 shrink-0">
      <EventCategoriesMultiSelect
        v-model="filters.category_ids"
        hide-label
        hide-chips
        size="sm"
      />
    </div>
    <div class="w-48 shrink-0">
      <AppSingleSelect
        v-model="locationSelectModel"
        label="City"
        size="sm"
        hide-label
        placeholder="All cities"
        :options="locationSelectOptions"
        :disabled="regionsLoading"
        :searchable="locationSelectOptions.length > 8"
        :show-selected-chip="false"
      />
    </div>
  </div>

  <div v-else :class="layout === 'inline' ? 'grid gap-4 md:grid-cols-2 xl:grid-cols-3 items-start' : 'space-y-5'">
    <EventCategoriesMultiSelect
      v-if="part === 'all'"
      v-model="filters.category_ids"
      hint="Match any selected category."
    />

    <AppSingleSelect
      v-if="part === 'all'"
      v-model="locationSelectModel"
      label="City"
      size="sm"
      hint="Venue city contains…"
      placeholder="All cities"
      :options="locationSelectOptions"
      :disabled="regionsLoading"
      :searchable="locationSelectOptions.length > 8"
      :show-selected-chip="false"
    />

    <AppSingleSelect
      v-if="showSort"
      v-model="sortSelectModel"
      label="Sort"
      size="sm"
      placeholder="Relevancy"
      :options="sortSelectOptions"
      :show-selected-chip="false"
    />

    <div
      :class="part === 'price' && layout === 'inline'
        ? 'md:col-span-2 xl:col-span-3 flex flex-wrap items-center gap-x-3 gap-y-2'
        : 'space-y-2'"
    >
      <h2 class="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wide">
        Ticket price (TZS)
      </h2>
      <div class="flex items-center gap-2">
        <input
          v-model.lazy="priceMinModel"
          type="number"
          inputmode="numeric"
          min="0"
          :max="PRICE_SLIDER_MAX"
          step="1000"
          placeholder="Min"
          :class="priceInputClass"
          aria-label="Minimum ticket price"
        >
        <span class="text-slate-400 text-sm" aria-hidden="true">–</span>
        <input
          v-model.lazy="priceMaxModel"
          type="number"
          inputmode="numeric"
          min="0"
          :max="PRICE_SLIDER_MAX"
          step="1000"
          placeholder="Any"
          :class="priceInputClass"
          aria-label="Maximum ticket price"
        >
      </div>
    </div>
  </div>
</template>
