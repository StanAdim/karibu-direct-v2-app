<script setup lang="ts">
import type { AnalyticsSlice } from '~/types'

const props = withDefaults(defineProps<{
  title: string
  subtitle?: string
  slices: AnalyticsSlice[]
  emptyLabel?: string
}>(), {
  emptyLabel: 'No location or category data in this window.'
})

const max = computed(() => Math.max(...props.slices.map(s => s.value), 1))
</script>

<template>
  <article class="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
    <h3 class="text-base font-bold text-slate-900 dark:text-white">
      {{ title }}
    </h3>
    <p
      v-if="subtitle"
      class="mt-0.5 text-xs text-slate-500"
    >
      {{ subtitle }}
    </p>
    <p
      v-if="!slices.length"
      class="flex h-40 items-center justify-center text-sm font-medium text-slate-500"
    >
      {{ emptyLabel }}
    </p>
    <ul
      v-else
      class="mt-4 space-y-3"
    >
      <li
        v-for="slice in slices"
        :key="slice.key"
      >
        <div class="mb-1 flex items-center justify-between gap-3 text-sm">
          <span class="truncate font-medium text-slate-700 dark:text-slate-300">{{ slice.label }}</span>
          <span class="font-bold tabular-nums text-slate-900 dark:text-white">{{ slice.value.toLocaleString() }}</span>
        </div>
        <div class="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            class="h-full rounded-full bg-primary-500"
            :style="{ width: `${(slice.value / max) * 100}%` }"
          />
        </div>
      </li>
    </ul>
  </article>
</template>
