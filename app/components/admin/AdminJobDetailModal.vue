<script setup lang="ts">
import type { JobDetail } from '~/types'
import AppModal from '~/components/common/AppModal.vue'
import AppButton from '~/components/ui/AppButton.vue'
import AdminJobStatusPill from '~/components/admin/AdminJobStatusPill.vue'

const props = defineProps<{
  open: boolean
  job: JobDetail | null
  loading: boolean
  acting: boolean
  canRetry: boolean
  canCancel: boolean
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  retry: [jobId: string]
  cancel: [jobId: string]
  download: [job: JobDetail]
}>()

function when(value: string | null | undefined): string {
  return value ? new Date(value).toLocaleString() : '—'
}

function duration(ms: number | null | undefined): string {
  if (ms == null) return '—'
  if (ms < 1000) return `${ms} ms`
  const seconds = ms / 1000
  if (seconds < 60) return `${seconds.toFixed(1)} s`
  return `${Math.floor(seconds / 60)} min ${Math.round(seconds % 60)} s`
}

function bytes(size: number | null | undefined): string {
  if (!size) return ''
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / 1024 / 1024).toFixed(1)} MB`
}

function pretty(value: unknown): string {
  return JSON.stringify(value ?? {}, null, 2)
}

const tracebackOf = (job: JobDetail): string => {
  for (const event of [...job.events].reverse()) {
    const trace = event.detail?.traceback
    if (typeof trace === 'string' && trace) return trace
  }
  return ''
}

const traceback = computed(() => (props.job ? tracebackOf(props.job) : ''))

const rows = computed(() => {
  const job = props.job
  if (!job) return []
  return [
    ['Queue', job.queue],
    ['Priority', job.priority_label],
    ['Attempt', `${job.attempt} of ${job.max_attempts}`],
    ['Manual retries', String(job.manual_retries)],
    ['Worker', job.worker || '—'],
    ['Created', when(job.created_at)],
    ['Next run', when(job.available_at)],
    ['Started', when(job.started_at)],
    ['Finished', when(job.completed_at)],
    ['Duration', duration(job.duration_ms)],
    ['Timeout', `${job.timeout_seconds} s`],
    ['Last heartbeat', when(job.last_heartbeat_at)],
    ['Idempotency key', job.idempotency_key || '—'],
    ['Request ID', job.request_id || '—'],
    ['Owner', job.owner_id || '—'],
    ['Entity', job.entity_type ? `${job.entity_type} ${job.entity_id ?? ''}` : '—']
  ] as Array<[string, string]>
})
</script>

<template>
  <AppModal
    :model-value="open"
    max-width="3xl"
    align="top"
    @update:model-value="emit('update:open', $event)"
  >
    <div v-if="loading && !job" class="py-10 text-center text-sm text-slate-500">
      Loading job…
    </div>
    <div v-else-if="job" class="space-y-5 pr-8">
      <div>
        <div class="flex flex-wrap items-center gap-2">
          <h2 class="font-mono text-base font-bold text-slate-900 dark:text-white">
            {{ job.job_type }}
          </h2>
          <AdminJobStatusPill :status="job.status" />
          <span
            v-if="job.cancel_requested && job.status === 'processing'"
            class="text-xs font-semibold text-amber-700 dark:text-amber-400"
          >
            cancellation requested
          </span>
        </div>
        <p v-if="job.description" class="mt-1 text-sm text-slate-500">
          {{ job.description }}
        </p>
        <p class="mt-1 font-mono text-xs text-slate-400">
          {{ job.id }}
        </p>
      </div>

      <div v-if="job.status === 'processing' || job.progress > 0">
        <div class="mb-1 flex justify-between text-xs font-semibold text-slate-500">
          <span>{{ job.stage || 'Progress' }}</span>
          <span>{{ job.progress }}%</span>
        </div>
        <div class="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div class="h-full rounded-full bg-primary-500" :style="{ width: `${job.progress}%` }" />
        </div>
      </div>

      <div
        v-if="job.error_message || job.error_code"
        class="rounded-xl border border-rose-200 bg-rose-50 p-3 dark:border-rose-900 dark:bg-rose-950/30"
      >
        <p class="text-xs font-bold uppercase tracking-wide text-rose-700 dark:text-rose-300">
          {{ job.error_type || 'Error' }}
          <span v-if="job.error_code" class="font-mono normal-case">· {{ job.error_code }}</span>
        </p>
        <p class="mt-1 whitespace-pre-wrap break-words text-sm text-rose-800 dark:text-rose-200">
          {{ job.error_message }}
        </p>
        <details v-if="traceback" class="mt-2">
          <summary class="cursor-pointer text-xs font-semibold text-rose-700 dark:text-rose-300">
            Traceback
          </summary>
          <pre class="mt-2 max-h-64 overflow-auto rounded-lg bg-white p-2 text-xs text-slate-700 dark:bg-slate-900 dark:text-slate-300">{{ traceback }}</pre>
        </details>
      </div>

      <dl class="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        <div v-for="[label, value] in rows" :key="label" class="flex justify-between gap-3 border-b border-slate-100 pb-1 dark:border-slate-800">
          <dt class="text-slate-500">
            {{ label }}
          </dt>
          <dd class="min-w-0 truncate text-right font-medium text-slate-900 dark:text-slate-100" :title="value">
            {{ value }}
          </dd>
        </div>
      </dl>

      <div class="flex flex-wrap gap-2">
        <AppButton
          v-if="canRetry && job.can_retry"
          size="sm"
          icon="i-lucide-rotate-ccw"
          :loading="acting"
          @click="emit('retry', job.id)"
        >
          Retry
        </AppButton>
        <AppButton
          v-if="canCancel && job.can_cancel"
          size="sm"
          color="danger"
          icon="i-lucide-x"
          :loading="acting"
          @click="emit('cancel', job.id)"
        >
          {{ job.status === 'processing' ? 'Request cancellation' : 'Cancel' }}
        </AppButton>
        <AppButton
          v-if="job.has_artifact"
          size="sm"
          color="neutral"
          icon="i-lucide-download"
          @click="emit('download', job)"
        >
          Download {{ job.artifact_name }} <span v-if="job.artifact_size">({{ bytes(job.artifact_size) }})</span>
        </AppButton>
      </div>
      <p
        v-if="canRetry && job.status === 'failed' && !job.can_retry"
        class="text-xs text-slate-500"
      >
        This job carries sealed data (for example a code or a reset link) and cannot be retried by hand.
        Ask the person to start the action again.
      </p>

      <section>
        <h3 class="mb-2 text-sm font-bold text-slate-900 dark:text-white">
          Execution history
        </h3>
        <ol class="space-y-2">
          <li
            v-for="event in job.events"
            :key="event.id"
            class="rounded-xl border border-slate-200 p-2.5 text-sm dark:border-slate-800"
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="font-semibold text-slate-800 dark:text-slate-100">
                {{ event.event_type.replaceAll('_', ' ') }}
                <span class="font-normal text-slate-500">· attempt {{ event.attempt }}</span>
              </span>
              <span class="text-xs text-slate-500">{{ when(event.created_at) }}</span>
            </div>
            <p v-if="event.message" class="mt-1 break-words text-slate-600 dark:text-slate-300">
              {{ event.message }}
            </p>
            <p class="mt-1 text-xs text-slate-400">
              <span v-if="event.worker">{{ event.worker }} · </span>
              <span v-if="event.duration_ms != null">{{ duration(event.duration_ms) }}</span>
            </p>
          </li>
          <li v-if="!job.events.length" class="text-sm text-slate-500">
            No history yet.
          </li>
        </ol>
      </section>

      <section class="grid gap-3 sm:grid-cols-2">
        <div>
          <h3 class="mb-1 text-sm font-bold text-slate-900 dark:text-white">
            Payload
          </h3>
          <pre class="max-h-56 overflow-auto rounded-xl bg-slate-50 p-2 text-xs text-slate-700 dark:bg-slate-950 dark:text-slate-300">{{ pretty(job.payload) }}</pre>
        </div>
        <div>
          <h3 class="mb-1 text-sm font-bold text-slate-900 dark:text-white">
            Result
          </h3>
          <pre class="max-h-56 overflow-auto rounded-xl bg-slate-50 p-2 text-xs text-slate-700 dark:bg-slate-950 dark:text-slate-300">{{ pretty(job.result) }}</pre>
        </div>
      </section>
      <p class="text-xs text-slate-400">
        Personal data and secrets are masked in this view.
      </p>
    </div>
  </AppModal>
</template>
