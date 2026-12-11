<script setup lang="ts">
const location = defineModel<string>('location', { default: '' })
const when = defineModel<'anytime' | 'today' | 'weekend'>('when', { default: 'anytime' })
const format = defineModel<string>('format', { default: '' })
const price = defineModel<string>('price', { default: 'any' })
const categoryIds = defineModel<string[]>('categoryIds', { default: () => [] })

defineProps<{
  locationOptions: { label: string; value: string }[]
  locationsLoading?: boolean
}>()

const locationModel = computed({
  get(): string | null {
    const value = location.value.trim()
    return value.length ? location.value : null
  },
  set(value: string | null) {
    location.value = typeof value === 'string' ? value : ''
  }
})

const whenOptions = [
  { value: 'anytime' as const, label: 'Anytime' },
  { value: 'today' as const, label: 'Today' },
  { value: 'weekend' as const, label: 'This weekend' }
]

const formatOptions = [
  { value: '', label: 'Any format' },
  { value: 'physical', label: 'In person' },
  { value: 'virtual', label: 'Online' },
  { value: 'hybrid', label: 'Hybrid' }
]

const priceOptions = [
  { value: 'any', label: 'Any price' },
  { value: 'free', label: 'Free' },
  { value: '20000', label: 'Under 20,000' },
  { value: '50000', label: 'Under 50,000' },
  { value: '100000', label: 'Under 100,000' }
]

function choiceClass(active: boolean): string {
  return active
    ? 'border-primary-500 bg-primary-500 text-white shadow-sm shadow-primary-500/25'
    : 'border-slate-200 bg-white text-slate-700 hover:border-primary-300 hover:text-primary-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-primary-500/40 dark:hover:text-primary-300'
}
</script>

<template>
  <div class="space-y-6">
    <AppSingleSelect
      v-model="locationModel"
      label="Location"
      size="sm"
      placeholder="All locations"
      :options="locationOptions"
      :disabled="locationsLoading"
      :searchable="locationOptions.length > 8"
      :show-selected-chip="false"
    />

    <fieldset class="space-y-2">
      <legend class="text-xs font-bold uppercase tracking-wider text-slate-400">
        When
      </legend>
      <div class="flex flex-wrap gap-2" role="radiogroup" aria-label="When">
        <button
          v-for="option in whenOptions"
          :key="option.value"
          type="button"
          role="radio"
          class="public-focus-ring rounded-full border px-3 py-1.5 text-xs font-bold transition"
          :class="choiceClass(when === option.value)"
          :aria-checked="when === option.value"
          @click="when = option.value"
        >
          {{ option.label }}
        </button>
      </div>
    </fieldset>

    <fieldset class="space-y-2">
      <legend class="text-xs font-bold uppercase tracking-wider text-slate-400">
        Format
      </legend>
      <div class="flex flex-wrap gap-2" role="radiogroup" aria-label="Event format">
        <button
          v-for="option in formatOptions"
          :key="option.value || 'any-format'"
          type="button"
          role="radio"
          class="public-focus-ring rounded-full border px-3 py-1.5 text-xs font-bold transition"
          :class="choiceClass(format === option.value)"
          :aria-checked="format === option.value"
          @click="format = option.value"
        >
          {{ option.label }}
        </button>
      </div>
    </fieldset>

    <fieldset class="space-y-2">
      <legend class="text-xs font-bold uppercase tracking-wider text-slate-400">
        Price
      </legend>
      <div class="grid grid-cols-1 gap-1.5" role="radiogroup" aria-label="Maximum ticket price">
        <button
          v-for="option in priceOptions"
          :key="option.value"
          type="button"
          role="radio"
          class="public-focus-ring flex items-center justify-between rounded-xl border px-3 py-2 text-left text-sm font-semibold transition"
          :class="price === option.value
            ? 'border-primary-500 bg-primary-50 text-primary-700 dark:bg-primary-500/10 dark:text-primary-300'
            : 'border-slate-200 text-slate-700 hover:border-primary-200 dark:border-slate-700 dark:text-slate-200'"
          :aria-checked="price === option.value"
          @click="price = option.value"
        >
          <span>{{ option.label }}</span>
          <AppLucideIcon v-if="price === option.value" name="check" class="text-base text-primary-500" />
        </button>
      </div>
      <p class="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
        Compared with the lowest ticket price. Amounts are in the organizer’s currency, usually TZS.
      </p>
    </fieldset>

    <EventCategoriesMultiSelect
      v-model="categoryIds"
      hint="Events in any selected category are included."
    />
  </div>
</template>
