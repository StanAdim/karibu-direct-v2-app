<script setup lang="ts">
const props = withDefaults(defineProps<{
  amount: number
  sourceCurrency?: string
  showEstimate?: boolean
}>(), {
  sourceCurrency: 'TZS',
  showEstimate: true
})

const { formatFromSource, isEstimate, displayCurrency } = useCurrency()

const label = computed(() => formatFromSource(props.amount, props.sourceCurrency))
const estimate = computed(() =>
  props.showEstimate
  && props.amount > 0
  && isEstimate(props.sourceCurrency, displayCurrency.value)
)
</script>

<template>
  <span class="inline-flex flex-col items-end leading-tight">
    <span class="tabular-nums">{{ label }}</span>
    <span
      v-if="estimate"
      class="text-[10px] font-medium uppercase tracking-wide text-slate-400"
    >
      Estimate · {{ sourceCurrency }}
    </span>
  </span>
</template>
