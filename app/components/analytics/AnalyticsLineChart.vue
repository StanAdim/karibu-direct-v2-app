<script setup lang="ts">
import type { AnalyticsSeriesPoint } from '~/types'

const props = withDefaults(defineProps<{
  title: string
  subtitle?: string
  series: AnalyticsSeriesPoint[]
  keys: Array<{ key: string; label: string; color: string }>
  emptyLabel?: string
  /** Plot every key on one scale (use only for series sharing a unit). */
  sharedScale?: boolean
  /** Formats values in the legend totals and hover readout. */
  formatValue?: (value: number) => string
}>(), {
  emptyLabel: 'No activity in this window yet.',
  sharedScale: false,
  formatValue: undefined
})

const width = 560
const height = 180
const pad = 10

const hoverIndex = ref<number | null>(null)

function fmt(value: number): string {
  if (props.formatValue) return props.formatValue(value)
  return Number.isInteger(value)
    ? value.toLocaleString()
    : value.toLocaleString(undefined, { maximumFractionDigits: 1 })
}

const empty = computed(() => {
  if (!props.series.length) return true
  return props.series.every(point => props.keys.every(k => !(point.values[k.key] || 0)))
})

const totals = computed(() => props.keys.map(k => ({
  ...k,
  total: props.series.reduce((sum, p) => sum + Number(p.values[k.key] || 0), 0)
})))

function xFor(index: number): number {
  const count = props.series.length
  return pad + (index / (count - 1 || 1)) * (width - pad * 2)
}

const paths = computed(() => {
  const sharedMax = props.sharedScale
    ? Math.max(...props.keys.flatMap(k => props.series.map(p => Number(p.values[k.key] || 0))), 1)
    : null
  return props.keys.map((seriesKey) => {
    const values = props.series.map(p => Number(p.values[seriesKey.key] || 0))
    const max = sharedMax ?? Math.max(...values, 1)
    const pts = values.map((v, i) => ({
      x: xFor(i),
      y: height - pad - (v / max) * (height - pad * 2)
    }))
    const line = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
    const last = pts[pts.length - 1]
    const first = pts[0]
    const area = first && last
      ? `${line} L ${last.x.toFixed(1)} ${height} L ${first.x.toFixed(1)} ${height} Z`
      : ''
    return { ...seriesKey, line, area, pts }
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

function onMove(event: MouseEvent) {
  const target = event.currentTarget as SVGElement | null
  if (!target || !props.series.length) return
  const rect = target.getBoundingClientRect()
  if (!rect.width) return
  const ratio = Math.min(Math.max((event.clientX - rect.left) / rect.width, 0), 1)
  hoverIndex.value = Math.round(ratio * (props.series.length - 1))
}

function onLeave() {
  hoverIndex.value = null
}

const hover = computed(() => {
  const index = hoverIndex.value
  if (index == null) return null
  const point = props.series[index]
  if (!point) return null
  return {
    x: xFor(index),
    leftPercent: (xFor(index) / width) * 100,
    date: point.date,
    rows: props.keys.map(k => ({
      ...k,
      value: Number(point.values[k.key] || 0)
    }))
  }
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
          v-for="item in totals"
          :key="item.key"
          class="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500"
        >
          <span
            class="h-2 w-2 rounded-full"
            :style="{ background: item.color }"
          />
          {{ item.label }}
          <span
            v-if="!empty"
            class="font-black tabular-nums text-slate-800 dark:text-slate-100"
          >{{ fmt(item.total) }}</span>
        </span>
      </div>
    </div>
    <p
      v-if="empty"
      class="flex h-44 items-center justify-center text-sm font-medium text-slate-500"
    >
      {{ emptyLabel }}
    </p>
    <div
      v-else
      class="relative"
    >
      <svg
        class="h-44 w-full"
        :viewBox="`0 0 ${width} ${height}`"
        fill="none"
        preserveAspectRatio="none"
        @mousemove="onMove"
        @mouseleave="onLeave"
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
          vector-effect="non-scaling-stroke"
          fill="none"
        />
        <line
          v-if="hover"
          :x1="hover.x"
          :x2="hover.x"
          y1="0"
          :y2="height"
          stroke="#94a3b8"
          stroke-width="1"
          stroke-dasharray="3 3"
          vector-effect="non-scaling-stroke"
        />
      </svg>
      <div
        v-if="hover"
        class="pointer-events-none absolute top-0 z-10 min-w-[8rem] -translate-x-1/2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg dark:border-slate-700 dark:bg-slate-800"
        :style="{ left: `${Math.min(Math.max(hover.leftPercent, 14), 86)}%` }"
      >
        <p class="mb-1 font-bold text-slate-900 dark:text-white">
          {{ hover.date }}
        </p>
        <p
          v-for="row in hover.rows"
          :key="row.key"
          class="flex items-center justify-between gap-3 font-medium text-slate-600 dark:text-slate-300"
        >
          <span class="inline-flex items-center gap-1.5">
            <span
              class="h-2 w-2 rounded-full"
              :style="{ background: row.color }"
            />
            {{ row.label }}
          </span>
          <span class="font-bold tabular-nums text-slate-900 dark:text-white">{{ fmt(row.value) }}</span>
        </p>
      </div>
    </div>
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
