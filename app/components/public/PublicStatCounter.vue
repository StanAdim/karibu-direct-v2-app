<script setup lang="ts">
const props = withDefaults(defineProps<{
  value: number
  suffix?: string
  prefix?: string
  label: string
  duration?: number
  decimals?: number
}>(), {
  suffix: '',
  prefix: '',
  duration: 1200,
  decimals: 0,
})

const { root, display } = useAnimatedCounter(() => props.value, {
  duration: props.duration,
  once: true,
})

const formatted = computed(() => {
  const n = props.decimals > 0
    ? display.value.toFixed(props.decimals)
    : Math.round(display.value).toLocaleString()
  return `${props.prefix}${n}${props.suffix}`
})
</script>

<template>
  <div
    ref="root"
    class="public-stat-card public-card-surface px-5 py-6 text-center sm:px-6"
  >
    <p class="text-3xl font-bold tabular-nums tracking-tight text-slate-900 dark:text-white sm:text-4xl">
      {{ formatted }}
    </p>
    <p class="mt-2 text-sm font-medium text-slate-500 dark:text-slate-400">
      {{ label }}
    </p>
  </div>
</template>
