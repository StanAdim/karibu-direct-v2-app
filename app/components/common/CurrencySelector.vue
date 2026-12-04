<script setup lang="ts">
import AppSingleSelect from '~/components/common/AppSingleSelect.vue'

const props = withDefaults(defineProps<{
  compact?: boolean
  persist?: boolean
}>(), {
  compact: true,
  persist: true
})

const currency = useCurrencyStore()

const options = computed(() =>
  currency.currencies.map(c => ({
    label: props.compact ? `${c.code} · ${c.symbol}` : `${c.name} (${c.code})`,
    value: c.code
  }))
)

const model = computed({
  get: () => currency.displayCurrency,
  set: (value: string | null) => {
    if (value) void currency.setDisplayCurrency(value, props.persist)
  }
})
</script>

<template>
  <div class="min-w-[7.5rem]">
    <AppSingleSelect
      v-model="model"
      :options="options"
      :hide-label="compact"
      :searchable="!compact"
      :show-selected-chip="false"
      label="Display currency"
      placeholder="Currency"
    />
  </div>
</template>
