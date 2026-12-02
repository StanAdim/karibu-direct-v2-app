<script setup lang="ts">
import type { AnalyticsSeriesPoint } from '~/types'

const props = withDefaults(defineProps<{
  title: string
  subtitle?: string
  series: AnalyticsSeriesPoint[]
  keys: Array<{ key: string; label: string; color: string }>
  emptyLabel?: string
}>(), {
  emptyLabel: 'No activity in this window yet.'
})

const width = 560
const height = 180

const empty = computed(() => {
  if (!props.series.length) return true
  return props.series.every(point => props.keys.every(k => !(point.values[k.key] || 0)))
})

const paths = computed(() => {
  return props.keys.map((seriesKey) => {
    const values = props.series.map(p => Number(p.values[seriesKey.key] || 0))
    const max = Math.max(...values, 1)
    const pad = 10
    const pts = values.map((v, i) => {
      const x = pad + (i / (values.length - 1 || 1)) * (width - pad * 2)
      const y = height - pad - (v / max) * (height - pad * 2)
      return { x, y }
    })
    const line = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
    const last = pts[pts.length - 1]
    const first = pts[0]
    const area = first && last
      ? `${line} L ${last.x.toFixed(1)} ${height} L ${first.x.toFixed(1)} ${height} Z`
      : ''
    return { ...seriesKey, line, area }
  })
})

const labels = computed(() => {
  if (!props.series.length) return []
  return [
    props.series[0]?.date ?? '',
    props.series[Math.floor(props.series.length / 2)]?.date ?? '',
    props.series[props.series.length - 1]?.date ?? ''
  ]
})
</script>

<template>
  <article class="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
    <div class="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h3 class="text-base font-bold text-slate-900 dark:text-white">
          {{ title }}
        </h3>
        <p
          v-if="subtitle"
          class="mt-0.5 text-xs text-slate-500"
        >
          {{ subtitle }}
        </p>
      </div>
      <div class="flex flex-wrap gap-3">
        <span
          v-for="item in keys"
          :key="item.key"
          class="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500"
        >
          <span
            class="h-2 w-2 rounded-full"
            :style="{ background: item.color }"
          />
          {{ item.label }}
        </span>
      </div>
    </div>
    <p
      v-if="empty"
      class="flex h-44 items-center justify-center text-sm font-medium text-slate-500"
    >
      {{ emptyLabel }}
    </p>
    <svg
      v-else
      class="h-44 w-full"
      :viewBox="`0 0 ${width} ${height}`"
      fill="none"
      preserveAspectRatio="none"
    >
      <path
        v-for="item in paths"
        :key="`${item.key}-area`"
        :d="item.area"
        :fill="item.color"
        opacity="0.12"
      />
      <path
        v-for="item in paths"
        :key="item.key"
        :d="item.line"
        :stroke="item.color"
        stroke-width="2.4"
        stroke-linecap="round"
        fill="none"
      />
    </svg>
    <div
      v-if="!empty"
      class="mt-2 flex justify-between text-[10px] font-bold uppercase tracking-widest text-slate-400"
    >
      <span>{{ labels[0] }}</span>
      <span>{{ labels[1] }}</span>
      <span>{{ labels[2] }}</span>
    </div>
  </article>
</template>
