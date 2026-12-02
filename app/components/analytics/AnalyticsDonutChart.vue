<script setup lang="ts">
import type { AnalyticsSlice } from '~/types'

const props = withDefaults(defineProps<{
  title: string
  slices: AnalyticsSlice[]
  emptyLabel?: string
}>(), {
  emptyLabel: 'No data yet.'
})

const palette = ['#2563eb', '#0f766e', '#d97706', '#e11d48', '#7c3aed', '#64748b']

const rings = computed(() => {
  const total = props.slices.reduce((sum, s) => sum + s.value, 0)
  const circumference = 2 * Math.PI * 36
  let offset = 0
  return props.slices.map((slice, i) => {
    const portion = total ? slice.value / total : 0
    const dash = portion * circumference
    const item = {
      ...slice,
      color: palette[i % palette.length],
      dasharray: `${dash} ${circumference - dash}`,
      dashoffset: -offset
    }
    offset += dash
    return item
  })
})

const empty = computed(() => !props.slices.some(s => s.value > 0))
</script>

<template>
  <article class="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
    <h3 class="text-base font-bold text-slate-900 dark:text-white">
      {{ title }}
    </h3>
    <div
      v-if="empty"
      class="flex h-48 items-center justify-center text-sm font-medium text-slate-500"
    >
      {{ emptyLabel }}
    </div>
    <div
      v-else
      class="mt-4 flex items-center gap-6"
    >
      <svg
        viewBox="0 0 96 96"
        class="h-36 w-36 shrink-0"
      >
        <circle
          cx="48"
          cy="48"
          r="36"
          fill="none"
          class="stroke-slate-100 dark:stroke-slate-800"
          stroke-width="12"
        />
        <circle
          v-for="ring in rings"
          :key="ring.key"
          cx="48"
          cy="48"
          r="36"
          fill="none"
          stroke-width="12"
          :stroke="ring.color"
          :stroke-dasharray="ring.dasharray"
          :stroke-dashoffset="ring.dashoffset"
          stroke-linecap="butt"
          transform="rotate(-90 48 48)"
        />
      </svg>
      <ul class="min-w-0 flex-1 space-y-2">
        <li
          v-for="ring in rings"
          :key="ring.key"
          class="flex items-center justify-between gap-3 text-sm"
        >
          <span class="flex min-w-0 items-center gap-2">
            <span
              class="h-2.5 w-2.5 shrink-0 rounded-full"
              :style="{ background: ring.color }"
            />
            <span class="truncate font-medium text-slate-700 dark:text-slate-300">{{ ring.label }}</span>
          </span>
          <span class="shrink-0 font-bold tabular-nums text-slate-900 dark:text-white">
            {{ ring.value.toLocaleString() }}
            <span class="ml-1 text-xs font-semibold text-slate-400">{{ ring.percent }}%</span>
          </span>
        </li>
      </ul>
    </div>
  </article>
</template>
