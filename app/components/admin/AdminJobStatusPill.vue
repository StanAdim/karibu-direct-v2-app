<script setup lang="ts">
import type { JobStatus } from '~/types'

const props = defineProps<{ status: JobStatus | string }>()

const tones: Record<string, string> = {
  pending: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  queued: 'bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300',
  processing: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300',
  retrying: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
  completed: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
  failed: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300',
  cancelled: 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
}

const tone = computed(() => tones[props.status] ?? tones.pending)
</script>

<template>
  <span
    class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold capitalize"
    :class="tone"
  >
    {{ status }}
  </span>
</template>
