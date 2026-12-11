<script setup lang="ts">
import type { JobStatusInfo } from '~/types'
import AppButton from '~/components/ui/AppButton.vue'

interface Props {
  title: string
  status: JobStatusInfo | null
  percent: number
  error?: string | null
  downloading?: boolean
  canDownload?: boolean
  /** Label of the download button, e.g. "Download PDF". */
  downloadLabel?: string
}

const props = withDefaults(defineProps<Props>(), {
  error: null,
  downloading: false,
  canDownload: false,
  downloadLabel: 'Download'
})

const emit = defineEmits<{
  cancel: []
  download: []
  dismiss: []
}>()

const state = computed(() => props.status?.status ?? 'pending')
const finished = computed(() => Boolean(props.status?.finished))
const completed = computed(() => state.value === 'completed')
const failed = computed(() => state.value === 'failed')
const cancelled = computed(() => state.value === 'cancelled')
const cancelling = computed(() => Boolean(props.status?.cancel_requested) && !finished.value)

const headline = computed(() => {
  if (completed.value) return 'Finished'
  if (failed.value) return 'Could not be completed'
  if (cancelled.value) return 'Cancelled'
  if (cancelling.value) return 'Cancelling…'
  if (state.value === 'retrying') return 'Retrying after a temporary problem…'
  if (state.value === 'processing') return props.status?.stage || 'Working…'
  return 'Waiting for a worker…'
})

const barClass = computed(() => {
  if (failed.value) return 'bg-rose-500'
  if (cancelled.value) return 'bg-slate-400'
  if (completed.value) return 'bg-emerald-500'
  return 'bg-primary-500'
})

const resultNote = computed(() => {
  const count = props.status?.result?.count
  return typeof count === 'number' ? `${count.toLocaleString()} item${count === 1 ? '' : 's'} processed` : ''
})
</script>

<template>
  <div
    class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
    role="status"
    aria-live="polite"
  >
    <div class="flex items-start justify-between gap-3">
      <div class="min-w-0">
        <p class="text-sm font-bold text-slate-900 dark:text-white">
          {{ title }}
        </p>
        <p class="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
          {{ headline }}
          <template v-if="state === 'retrying' && status">
            (attempt {{ status.attempt }} of {{ status.max_attempts }})
          </template>
        </p>
      </div>
      <p class="shrink-0 text-sm font-bold tabular-nums text-slate-700 dark:text-slate-200">
        {{ percent }}%
      </p>
    </div>

    <div
      class="mt-3 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
      role="progressbar"
      :aria-valuenow="percent"
      aria-valuemin="0"
      aria-valuemax="100"
    >
      <div
        class="h-full rounded-full transition-all duration-500"
        :class="[barClass, !finished && state !== 'processing' ? 'animate-pulse' : '']"
        :style="{ width: `${Math.max(percent, finished ? 100 : 3)}%` }"
      />
    </div>

    <p
      v-if="completed && resultNote"
      class="mt-2 text-xs font-medium text-slate-500 dark:text-slate-400"
    >
      {{ resultNote }}
    </p>
    <p
      v-if="failed"
      class="mt-2 text-xs font-medium text-rose-600 dark:text-rose-400"
    >
      Something went wrong while processing this request. Try again, and contact support if it keeps happening.
      <span v-if="status?.error_code" class="font-mono">({{ status.error_code }})</span>
    </p>
    <p
      v-if="error"
      class="mt-2 text-xs font-medium text-amber-700 dark:text-amber-400"
    >
      {{ error }}
    </p>

    <div class="mt-3 flex flex-wrap items-center gap-2">
      <AppButton
        v-if="canDownload"
        size="sm"
        icon="i-lucide-download"
        :loading="downloading"
        @click="emit('download')"
      >
        {{ downloadLabel }}
      </AppButton>
      <AppButton
        v-if="!finished && !cancelling"
        size="sm"
        color="neutral"
        @click="emit('cancel')"
      >
        Cancel
      </AppButton>
      <AppButton
        v-if="finished"
        size="sm"
        color="neutral"
        @click="emit('dismiss')"
      >
        Dismiss
      </AppButton>
    </div>
  </div>
</template>
