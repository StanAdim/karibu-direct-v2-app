<script setup lang="ts">
const props = withDefaults(defineProps<{
  title: string
  subtitle?: string
  series?: Array<{ date: string; value: number }>
  emptyLabel?: string
}>(), {
  series: () => [],
  emptyLabel: 'No data in this window yet.'
})

const width = 320
const height = 120

const chart = computed(() => {
  const values = props.series.map(p => p.value)
  if (!values.length) {
    return { line: '', area: '', labels: [] as string[] }
  }
  const min = 0
  const max = Math.max(...values, 1)
  const pad = 8
  const pts = values.map((v, i) => {
    const x = pad + (i / (values.length - 1 || 1)) * (width - pad * 2)
    const y = height - pad - ((v - min) / max) * (height - pad * 2)
    return { x, y }
  })
  const line = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
  const first = pts[0]!
  const last = pts[pts.length - 1]!
  const area = `${line} L ${last.x.toFixed(1)} ${height} L ${first.x.toFixed(1)} ${height} Z`
  const labels = [
    props.series[0]?.date ?? '',
    props.series[Math.floor(props.series.length / 2)]?.date ?? '',
    props.series[props.series.length - 1]?.date ?? ''
  ]
  return { line, area, labels }
})

const empty = computed(() => !props.series.length || props.series.every(p => p.value === 0))
</script>

<template>
  <article class="rounded-xl border border-primary-500/10 bg-white p-4 shadow-sm dark:bg-slate-900">
    <div class="mb-4 flex items-center justify-between gap-4">
      <div>
        <h2 class="text-lg font-bold text-slate-900 dark:text-white">
          {{ title }}
        </h2>
        <p
          v-if="subtitle"
          class="mt-0.5 text-xs text-slate-400"
        >
          {{ subtitle }}
        </p>
      </div>
    </div>
    <div class="flex h-[180px] w-full flex-col gap-2">
      <p
        v-if="empty"
        class="flex flex-1 items-center justify-center text-sm font-medium text-slate-500"
      >
        {{ emptyLabel }}
      </p>
      <svg
        v-else
        class="min-h-[120px] w-full flex-1"
        :viewBox="`0 0 ${width} ${height}`"
        fill="none"
        preserveAspectRatio="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient
            :id="`org-dash-grad-${title.replace(/\s+/g, '-')}`"
            x1="0"
            y1="0"
            x2="0"
            y2="1"
          >
            <stop
              offset="0%"
              class="[stop-color:theme(colors.primary.500)]"
              stop-opacity="0.35"
            />
            <stop
              offset="100%"
              class="[stop-color:theme(colors.primary.500)]"
              stop-opacity="0"
            />
          </linearGradient>
        </defs>
        <path
          :d="chart.area"
          :fill="`url(#org-dash-grad-${title.replace(/\s+/g, '-')})`"
        />
        <path
          :d="chart.line"
          class="stroke-primary-500 dark:stroke-primary-400"
          stroke-width="2.5"
          stroke-linecap="round"
          fill="none"
        />
      </svg>
      <div
        v-if="!empty"
        class="flex justify-between px-1 text-[10px] font-bold uppercase tracking-widest text-slate-400"
      >
        <span>{{ chart.labels[0] }}</span>
        <span>{{ chart.labels[1] }}</span>
        <span>{{ chart.labels[2] }}</span>
      </div>
    </div>
  </article>
</template>
