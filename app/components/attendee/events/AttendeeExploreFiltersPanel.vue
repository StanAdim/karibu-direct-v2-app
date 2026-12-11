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

defineProps<{
  showSort?: boolean
}>()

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

const priceMaxDisplay = computed(() => filters.value.price_max ?? PRICE_SLIDER_MAX)
</script>

<template>
  <div class="space-y-5">
    <EventCategoriesMultiSelect
      v-model="filters.category_ids"
      hint="Match any selected category."
    />

    <AppSingleSelect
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

    <div class="space-y-3">
      <h2 class="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wide">
        Ticket price (TZS)
      </h2>
      <div>
        <p class="text-xs text-slate-500 dark:text-slate-400 mb-1">
          Min · {{ filters.price_min.toLocaleString() }}
        </p>
        <input
          v-model.number="filters.price_min"
          type="range"
          min="0"
          :max="PRICE_SLIDER_MAX"
          step="10000"
          class="w-full accent-primary-500"
          aria-label="Minimum ticket price"
        >
      </div>
      <div>
        <p class="text-xs text-slate-500 dark:text-slate-400 mb-1">
          Max ·
          {{ priceMaxDisplay >= PRICE_SLIDER_MAX ? 'Any' : priceMaxDisplay.toLocaleString() }}
        </p>
        <input
          v-model.number="filters.price_max"
          type="range"
          min="0"
          :max="PRICE_SLIDER_MAX"
          step="10000"
          class="w-full accent-primary-500"
          aria-label="Maximum ticket price"
        >
      </div>
    </div>
  </div>
</template>
