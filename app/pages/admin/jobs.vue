<script setup lang="ts">
import type { JobListFilters, JobStatus, JobSummary } from '~/types'
import { JOB_STATUSES } from '~/types'
import AppButton from '~/components/ui/AppButton.vue'
import ConfirmModal from '~/components/common/ConfirmModal.vue'
import AdminPagination from '~/components/admin/AdminPagination.vue'
import AdminJobStatusPill from '~/components/admin/AdminJobStatusPill.vue'
import AdminJobDetailModal from '~/components/admin/AdminJobDetailModal.vue'
import { DEFAULT_JOB_FILTERS } from '~/stores/jobs'

definePageMeta({
  layout: 'admin',
  middleware: 'admin'
})

type Tab = 'jobs' | 'queues' | 'schedules' | 'types'

const store = useJobStore()
const auth = useAuthStore()
const notifications = useNotifications()

const canRetry = computed(() => auth.hasPermission('job.retry'))
const canCancel = computed(() => auth.hasPermission('job.cancel'))
const canManage = computed(() => auth.hasPermission('job.manage'))

const tab = ref<Tab>('jobs')
const filters = reactive<JobListFilters>({ ...DEFAULT_JOB_FILTERS, status: [] })
const page = ref(1)
const adminHeaderSearch = useState<string>('adminHeaderSearch', () => '')
const pageSize = 20
const autoRefresh = ref(true)
const lastRefreshed = ref<Date | null>(null)

const detailOpen = ref(false)
const detailId = ref<string | null>(null)

type Confirmation = { kind: 'cancel' | 'retry-failed' | 'recover', jobId?: string }
const confirmation = ref<Confirmation | null>(null)

const overview = computed(() => store.overview)
const counts = computed(() => overview.value?.totals ?? {})

const queueOptions = computed(() =>
  (overview.value?.queues ?? []).map(queue => ({
    value: queue.name,
    label: queue.name
  }))
)
const typeOptions = computed(() =>
  store.definitions.map(definition => ({
    value: definition.name,
    label: definition.name
  }))
)
const sortOptions = [
  { value: 'created_at', label: 'Created' },
  { value: 'completed_at', label: 'Finished' },
  { value: 'duration_ms', label: 'Duration' },
  { value: 'priority', label: 'Priority' }
]
const orderOptions = [
  { value: 'desc', label: 'Descending' },
  { value: 'asc', label: 'Ascending' }
]

/** AppSingleSelect uses null for “all”; the jobs API expects empty strings. */
const queueModel = computed({
  get: () => filters.queue || null,
  set: (value: string | null) => {
    filters.queue = value ?? ''
  }
})
const typeModel = computed({
  get: () => filters.job_type || null,
  set: (value: string | null) => {
    filters.job_type = value ?? ''
  }
})
const sortModel = computed({
  get: () => filters.sort,
  set: (value: string | null) => {
    filters.sort = (value as JobListFilters['sort']) || 'created_at'
  }
})
const orderModel = computed({
  get: () => filters.order,
  set: (value: string | null) => {
    filters.order = value === 'asc' ? 'asc' : 'desc'
  }
})

const range = computed(() => {
  const total = store.pagination.total
  if (!total) return { from: 0, to: 0 }
  return {
    from: (store.pagination.page - 1) * store.pagination.size + 1,
    to: Math.min(store.pagination.page * store.pagination.size, total)
  }
})

const hasFilters = computed(() =>
  Boolean(
    filters.status.length || filters.queue || filters.job_type || filters.search
    || filters.created_from || filters.created_to
  )
)

const statusTone: Record<string, string> = {
  pending: 'text-slate-700 dark:text-slate-200',
  queued: 'text-sky-700 dark:text-sky-300',
  processing: 'text-indigo-700 dark:text-indigo-300',
  retrying: 'text-amber-700 dark:text-amber-300',
  completed: 'text-emerald-700 dark:text-emerald-300',
  failed: 'text-rose-700 dark:text-rose-300',
  cancelled: 'text-slate-500'
}

function when(value: string | null | undefined): string {
  return value ? new Date(value).toLocaleString() : '—'
}

function age(seconds: number | null | undefined): string {
  if (seconds == null) return '—'
  if (seconds < 90) return `${seconds}s`
  if (seconds < 5400) return `${Math.round(seconds / 60)} min`
  return `${(seconds / 3600).toFixed(1)} h`
}

function duration(ms: number | null | undefined): string {
  if (ms == null) return '—'
  if (ms < 1000) return `${ms} ms`
  const seconds = ms / 1000
  return seconds < 60 ? `${seconds.toFixed(1)} s` : `${Math.floor(seconds / 60)} min ${Math.round(seconds % 60)} s`
}

function every(seconds: number): string {
  if (seconds % 3600 === 0) return `${seconds / 3600} h`
  if (seconds % 60 === 0) return `${seconds / 60} min`
  return `${seconds} s`
}

async function loadJobs(silent = false) {
  try {
    await store.fetchJobs(filters, page.value, pageSize, silent)
  }
  catch {
    // The request layer already shows an error toast for visible loads.
  }
}

async function refresh(silent = false) {
  await Promise.all([store.fetchOverview(silent), loadJobs(silent)])
  if (detailOpen.value && detailId.value) {
    await store.fetchDetail(detailId.value, true).catch(() => {})
  }
  lastRefreshed.value = new Date()
}

function toggleStatus(status: JobStatus) {
  const index = filters.status.indexOf(status)
  if (index >= 0) filters.status.splice(index, 1)
  else filters.status.push(status)
}

function focusStatus(status: JobStatus) {
  tab.value = 'jobs'
  filters.status = filters.status.length === 1 && filters.status[0] === status ? [] : [status]
}

function clearFilters() {
  Object.assign(filters, { ...DEFAULT_JOB_FILTERS, status: [] })
}

function openJob(job: JobSummary) {
  detailId.value = job.id
  detailOpen.value = true
  void store.fetchDetail(job.id).catch(() => {
    detailOpen.value = false
  })
}

function closeDetail(open: boolean) {
  detailOpen.value = open
  if (!open) {
    detailId.value = null
    store.detail = null
  }
}

async function retry(jobId: string) {
  try {
    await store.retry(jobId)
    await refresh(true)
  }
  catch {
    // Toast shown by the API layer (409 means someone else already handled it).
    await refresh(true)
  }
}

function askCancel(jobId: string) {
  confirmation.value = { kind: 'cancel', jobId }
}

const confirmCopy = computed(() => {
  switch (confirmation.value?.kind) {
    case 'cancel':
      return {
        title: 'Cancel this job?',
        message: 'A waiting job is cancelled immediately. A running job is asked to stop at its next safe point.',
        confirmText: 'Cancel job',
        variant: 'danger' as const
      }
    case 'retry-failed':
      return {
        title: 'Retry failed jobs?',
        message: 'Failed jobs matching the current queue and type filters are queued again with a fresh retry budget (up to 100 at a time). Jobs holding sealed data are skipped.',
        confirmText: 'Retry failed jobs',
        variant: 'warning' as const
      }
    case 'recover':
      return {
        title: 'Run recovery now?',
        message: 'Releases jobs whose worker stopped responding and publishes jobs that never reached the queue. Safe to run at any time.',
        confirmText: 'Run recovery',
        variant: 'info' as const
      }
    default:
      return { title: '', message: '', confirmText: 'Confirm', variant: 'info' as const }
  }
})

async function runConfirmed() {
  const pending = confirmation.value
  if (!pending) return
  try {
    if (pending.kind === 'cancel' && pending.jobId) await store.cancel(pending.jobId)
    if (pending.kind === 'retry-failed') {
      await store.retryFailed({
        queue: filters.queue || undefined,
        job_type: filters.job_type || undefined,
        limit: 100
      })
    }
    if (pending.kind === 'recover') await store.recover()
  }
  catch {
    // Toast shown by the API layer.
  }
  finally {
    confirmation.value = null
    await refresh(true)
  }
}

async function downloadArtifact(job: { id: string, artifact_name?: string | null }) {
  try {
    await store.download(job.id, job.artifact_name || 'job-output', true)
  }
  catch (error) {
    notifications.error(error instanceof Error ? error.message : 'Could not download the file')
  }
}

let timer: ReturnType<typeof setInterval> | null = null

function startTimer() {
  stopTimer()
  timer = setInterval(() => {
    if (autoRefresh.value && document.visibilityState === 'visible') void refresh(true)
  }, 5000)
}

function stopTimer() {
  if (timer) clearInterval(timer)
  timer = null
}

watch(
  () => [filters.status.join(','), filters.queue, filters.job_type, filters.created_from, filters.created_to, filters.sort, filters.order],
  () => {
    page.value = 1
    void loadJobs()
  }
)

watch(() => filters.search, useDebounceFn(() => {
  page.value = 1
  void loadJobs()
}, 350))

watch(adminHeaderSearch, useDebounceFn((value: string) => {
  if (filters.search === value) return
  filters.search = value
}, 350))

watch(() => filters.search, (value) => {
  if (adminHeaderSearch.value !== value) adminHeaderSearch.value = value
})

watch(page, () => void loadJobs())

watch(tab, (next) => {
  if (next === 'schedules') void store.fetchSchedules().catch(() => {})
})

onMounted(async () => {
  await Promise.all([
    refresh(),
    store.fetchDefinitions().catch(() => {}),
    store.fetchSchedules().catch(() => {})
  ])
  startTimer()
})

onBeforeUnmount(stopTimer)

const tabs: Array<{ id: Tab, label: string }> = [
  { id: 'jobs', label: 'Jobs' },
  { id: 'queues', label: 'Queues' },
  { id: 'schedules', label: 'Schedules' },
  { id: 'types', label: 'Job types' }
]
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
          Jobs &amp; queues
        </h1>
        <p class="mt-1 text-sm font-medium text-slate-500 dark:text-slate-400">
          Background work: notifications, emails, OTP delivery, badges, reports and maintenance.
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <label class="flex items-center gap-2 text-xs font-semibold text-slate-500">
          <input v-model="autoRefresh" type="checkbox" class="rounded border-slate-300">
          Auto-refresh
        </label>
        <AppButton
          v-if="canManage"
          color="neutral"
          icon="i-lucide-life-buoy"
          :loading="store.acting"
          @click="confirmation = { kind: 'recover' }"
        >
          Recover
        </AppButton>
        <AppButton
          color="neutral"
          icon="i-lucide-refresh-cw"
          :loading="store.overviewLoading || store.jobsLoading"
          @click="refresh()"
        >
          Refresh
        </AppButton>
      </div>
    </div>

    <!-- Health -->
    <div
      class="rounded-2xl border p-4 shadow-sm"
      :class="overview?.healthy
        ? 'border-emerald-200 bg-emerald-50/60 dark:border-emerald-900 dark:bg-emerald-950/20'
        : 'border-amber-200 bg-amber-50/70 dark:border-amber-900 dark:bg-amber-950/20'"
    >
      <div class="flex flex-wrap items-center gap-x-6 gap-y-2">
        <p class="text-sm font-bold text-slate-900 dark:text-white">
          {{ store.overviewError || (!overview ? 'Checking queues…' : overview.healthy ? 'All systems running' : 'Needs attention') }}
        </p>
        <template v-if="overview">
          <span class="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <span class="h-2 w-2 rounded-full" :class="overview.broker_ok ? 'bg-emerald-500' : 'bg-rose-500'" />
            Broker
          </span>
          <span class="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <span class="h-2 w-2 rounded-full" :class="overview.workers.length ? 'bg-emerald-500' : 'bg-rose-500'" />
            {{ overview.workers.length }} worker{{ overview.workers.length === 1 ? '' : 's' }}
          </span>
          <span class="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <span class="h-2 w-2 rounded-full" :class="overview.scheduler_alive ? 'bg-emerald-500' : 'bg-rose-500'" />
            Scheduler
          </span>
          <span class="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <span class="h-2 w-2 rounded-full" :class="overview.relay_alive ? 'bg-emerald-500' : 'bg-amber-500'" />
            Outbox relay
          </span>
          <span class="text-xs text-slate-500">
            {{ overview.throughput_per_minute.toFixed(1) }} jobs/min · avg {{ duration(overview.avg_duration_ms) }} · p95 {{ duration(overview.p95_duration_ms) }}
          </span>
          <span class="text-xs text-slate-500">
            oldest waiting {{ age(overview.oldest_waiting_seconds) }}
          </span>
          <span v-if="overview.execution_mode !== 'celery'" class="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
            mode: {{ overview.execution_mode }}
          </span>
        </template>
      </div>
      <ul v-if="overview?.issues.length" class="mt-2 list-disc space-y-0.5 pl-5 text-sm text-amber-900 dark:text-amber-200">
        <li v-for="issue in overview.issues" :key="issue">
          {{ issue }}
        </li>
      </ul>
    </div>

    <!-- Status counters -->
    <div class="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
      <button
        v-for="status in JOB_STATUSES"
        :key="status"
        type="button"
        class="rounded-2xl border bg-white p-3 text-left shadow-sm transition hover:shadow-md dark:bg-slate-900"
        :class="filters.status.includes(status) ? 'border-primary-400 ring-2 ring-primary-200 dark:ring-primary-900' : 'border-slate-200/80 dark:border-slate-800'"
        @click="focusStatus(status)"
      >
        <p class="text-xs font-bold uppercase tracking-wide text-slate-500">
          {{ status }}
        </p>
        <p class="mt-1 text-2xl font-bold tabular-nums" :class="statusTone[status]">
          {{ (counts[status] ?? 0).toLocaleString() }}
        </p>
        <p v-if="overview" class="text-xs text-slate-400">
          {{ (overview.last_24h[status] ?? 0).toLocaleString() }} in 24 h
        </p>
      </button>
    </div>

    <!-- Tabs -->
    <div class="flex gap-1 border-b border-slate-200 dark:border-slate-800">
      <button
        v-for="item in tabs"
        :key="item.id"
        type="button"
        class="-mb-px border-b-2 px-3 py-2 text-sm font-semibold transition"
        :class="tab === item.id
          ? 'border-primary-500 text-primary-600 dark:text-primary-400'
          : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'"
        @click="tab = item.id"
      >
        {{ item.label }}
      </button>
      <span v-if="lastRefreshed" class="ml-auto self-center pb-1 text-xs text-slate-400">
        Updated {{ lastRefreshed.toLocaleTimeString() }}
      </span>
    </div>

    <!-- Jobs -->
    <section v-if="tab === 'jobs'" class="space-y-3">
      <div class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <div class="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          <AppSingleSelect
            v-model="queueModel"
            label="Queue"
            size="sm"
            placeholder="All queues"
            :options="queueOptions"
            :show-selected-chip="false"
            searchable
            search-placeholder="Search queues…"
          />
          <AppSingleSelect
            v-model="typeModel"
            label="Job type"
            size="sm"
            placeholder="All job types"
            :options="typeOptions"
            :show-selected-chip="false"
            searchable
            search-placeholder="Search job types…"
          />
          <AppSingleSelect
            v-model="sortModel"
            label="Sort by"
            size="sm"
            placeholder="Created"
            :options="sortOptions"
            :show-selected-chip="false"
          />
          <AppDateTimePicker
            v-model="filters.created_from"
            label="Created from"
            placeholder="Any time"
          />
          <AppDateTimePicker
            v-model="filters.created_to"
            label="Created to"
            placeholder="Any time"
          />
          <AppSingleSelect
            v-model="orderModel"
            label="Order"
            size="sm"
            placeholder="Descending"
            :options="orderOptions"
            :show-selected-chip="false"
          />
        </div>

        <div class="mt-4 flex flex-wrap items-center gap-2">
          <button
            v-for="status in JOB_STATUSES"
            :key="status"
            type="button"
            class="rounded-full border px-2.5 py-1 text-xs font-semibold capitalize transition"
            :class="filters.status.includes(status)
              ? 'border-primary-400 bg-primary-50 text-primary-700 dark:bg-primary-950/40 dark:text-primary-300'
              : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'"
            @click="toggleStatus(status)"
          >
            {{ status }}
          </button>
          <button
            v-if="hasFilters"
            type="button"
            class="text-xs font-semibold text-primary-600 hover:underline"
            @click="clearFilters"
          >
            Clear filters
          </button>
          <AppButton
            v-if="canRetry"
            class="ml-auto"
            size="sm"
            color="neutral"
            icon="i-lucide-rotate-ccw"
            :disabled="!(counts.failed ?? 0)"
            @click="confirmation = { kind: 'retry-failed' }"
          >
            Retry failed
          </AppButton>
        </div>
      </div>

      <div class="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <table class="min-w-full text-sm">
          <thead class="border-b border-slate-200 text-left text-xs font-bold uppercase tracking-wide text-slate-500 dark:border-slate-800">
            <tr>
              <th class="px-3 py-2">
                Job
              </th>
              <th class="px-3 py-2">
                Status
              </th>
              <th class="px-3 py-2">
                Queue
              </th>
              <th class="px-3 py-2">
                Attempts
              </th>
              <th class="px-3 py-2">
                Created
              </th>
              <th class="px-3 py-2">
                Duration
              </th>
              <th class="px-3 py-2 text-right">
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="job in store.jobs"
              :key="job.id"
              class="cursor-pointer border-b border-slate-100 last:border-0 hover:bg-slate-50 dark:border-slate-800/60 dark:hover:bg-slate-800/40"
              @click="openJob(job)"
            >
              <td class="max-w-xs px-3 py-2">
                <p class="truncate font-mono text-xs font-semibold text-slate-900 dark:text-white">
                  {{ job.job_type }}
                </p>
                <p v-if="job.error_message" class="truncate text-xs text-rose-600 dark:text-rose-400" :title="job.error_message">
                  {{ job.error_message }}
                </p>
                <p v-else-if="job.stage" class="truncate text-xs text-slate-500">
                  {{ job.stage }}
                </p>
              </td>
              <td class="px-3 py-2">
                <AdminJobStatusPill :status="job.status" />
                <div v-if="job.status === 'processing'" class="mt-1 h-1 w-20 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div class="h-full bg-primary-500" :style="{ width: `${job.progress}%` }" />
                </div>
              </td>
              <td class="px-3 py-2 text-slate-600 dark:text-slate-300">
                {{ job.queue }}
                <span class="text-xs text-slate-400">· {{ job.priority_label }}</span>
              </td>
              <td class="px-3 py-2 tabular-nums text-slate-600 dark:text-slate-300">
                {{ job.attempt }}/{{ job.max_attempts }}
              </td>
              <td class="whitespace-nowrap px-3 py-2 text-xs text-slate-500">
                {{ when(job.created_at) }}
              </td>
              <td class="whitespace-nowrap px-3 py-2 text-xs text-slate-500">
                {{ duration(job.duration_ms) }}
              </td>
              <td class="whitespace-nowrap px-3 py-2 text-right" @click.stop>
                <button
                  v-if="canRetry && job.can_retry"
                  type="button"
                  class="rounded-lg px-2 py-1 text-xs font-semibold text-primary-600 hover:bg-primary-50 dark:hover:bg-primary-950/40"
                  @click="retry(job.id)"
                >
                  Retry
                </button>
                <button
                  v-if="canCancel && job.can_cancel"
                  type="button"
                  class="rounded-lg px-2 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  @click="askCancel(job.id)"
                >
                  Cancel
                </button>
              </td>
            </tr>
            <tr v-if="!store.jobs.length">
              <td colspan="7" class="px-3 py-10 text-center text-sm text-slate-500">
                {{ store.jobsLoading ? 'Loading jobs…' : hasFilters ? 'No jobs match these filters.' : 'No jobs have been recorded yet.' }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <AdminPagination
        :page="store.pagination.page"
        :last-page="Math.max(store.pagination.total_pages, 1)"
        :from="range.from"
        :to="range.to"
        :total="store.pagination.total"
        noun="jobs"
        @page-change="page = $event"
      />
    </section>

    <!-- Queues -->
    <section v-else-if="tab === 'queues'" class="space-y-3">
      <div class="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <table class="min-w-full text-sm">
          <thead class="border-b border-slate-200 text-left text-xs font-bold uppercase tracking-wide text-slate-500 dark:border-slate-800">
            <tr>
              <th class="px-3 py-2">
                Queue
              </th>
              <th class="px-3 py-2">
                Health
              </th>
              <th class="px-3 py-2 text-right">
                In broker
              </th>
              <th class="px-3 py-2 text-right">
                Pending
              </th>
              <th class="px-3 py-2 text-right">
                Queued
              </th>
              <th class="px-3 py-2 text-right">
                Running
              </th>
              <th class="px-3 py-2 text-right">
                Retrying
              </th>
              <th class="px-3 py-2 text-right">
                Done 24 h
              </th>
              <th class="px-3 py-2 text-right">
                Failed 24 h
              </th>
              <th class="px-3 py-2 text-right">
                Oldest
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="queue in overview?.queues || []" :key="queue.name" class="border-b border-slate-100 last:border-0 dark:border-slate-800/60">
              <td class="px-3 py-2">
                <p class="font-semibold text-slate-900 dark:text-white">
                  {{ queue.name }}
                </p>
                <p class="text-xs text-slate-500">
                  {{ queue.description }}
                </p>
                <p v-if="queue.broker_name !== queue.name" class="font-mono text-xs text-slate-400">
                  {{ queue.broker_name }}
                </p>
              </td>
              <td class="px-3 py-2">
                <span class="inline-flex items-center gap-1.5 text-xs font-semibold" :class="queue.healthy ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'">
                  <span class="h-2 w-2 rounded-full" :class="queue.healthy ? 'bg-emerald-500' : 'bg-rose-500'" />
                  {{ queue.healthy ? 'Healthy' : 'Attention' }}
                </span>
                <p v-for="issue in queue.issues" :key="issue" class="text-xs text-amber-700 dark:text-amber-300">
                  {{ issue }}
                </p>
              </td>
              <td class="px-3 py-2 text-right tabular-nums">
                {{ queue.depth ?? '—' }}
              </td>
              <td class="px-3 py-2 text-right tabular-nums">
                {{ queue.pending }}
              </td>
              <td class="px-3 py-2 text-right tabular-nums">
                {{ queue.queued }}
              </td>
              <td class="px-3 py-2 text-right tabular-nums">
                {{ queue.processing }}
              </td>
              <td class="px-3 py-2 text-right tabular-nums">
                {{ queue.retrying }}
              </td>
              <td class="px-3 py-2 text-right tabular-nums">
                {{ queue.completed_24h }}
              </td>
              <td class="px-3 py-2 text-right font-semibold tabular-nums" :class="queue.failed_24h ? 'text-rose-600' : ''">
                {{ queue.failed_24h }}
              </td>
              <td class="px-3 py-2 text-right text-xs text-slate-500">
                {{ age(queue.oldest_waiting_seconds) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2 class="pt-2 text-sm font-bold text-slate-900 dark:text-white">
        Workers
      </h2>
      <div class="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        <div
          v-for="worker in overview?.workers || []"
          :key="worker.hostname"
          class="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <p class="truncate font-mono text-xs font-bold text-slate-900 dark:text-white" :title="worker.hostname">
            {{ worker.hostname }}
          </p>
          <p class="mt-1 text-xs text-slate-500">
            {{ worker.concurrency ?? '?' }} slots · seen {{ age(worker.last_seen_seconds) }} ago
          </p>
          <p class="mt-1 text-xs text-slate-600 dark:text-slate-300">
            {{ worker.queues.join(', ') || 'all queues' }}
          </p>
        </div>
        <p v-if="overview && !overview.workers.length" class="rounded-2xl border border-dashed border-rose-300 p-4 text-sm text-rose-700 dark:border-rose-900 dark:text-rose-300">
          No worker has reported in. Jobs will wait until one starts.
        </p>
      </div>
    </section>

    <!-- Schedules -->
    <section v-else-if="tab === 'schedules'">
      <div class="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <table class="min-w-full text-sm">
          <thead class="border-b border-slate-200 text-left text-xs font-bold uppercase tracking-wide text-slate-500 dark:border-slate-800">
            <tr>
              <th class="px-3 py-2">
                Schedule
              </th>
              <th class="px-3 py-2">
                Every
              </th>
              <th class="px-3 py-2">
                Last run
              </th>
              <th class="px-3 py-2">
                Last result
              </th>
              <th class="px-3 py-2">
                Next run
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in store.schedules" :key="item.name" class="border-b border-slate-100 last:border-0 dark:border-slate-800/60">
              <td class="px-3 py-2">
                <p class="font-semibold text-slate-900 dark:text-white">
                  {{ item.name }}
                  <span v-if="!item.enabled" class="ml-1 rounded-full bg-slate-200 px-2 py-0.5 text-xs text-slate-600">disabled</span>
                </p>
                <p class="text-xs text-slate-500">
                  {{ item.description }}
                </p>
                <p class="font-mono text-xs text-slate-400">
                  {{ item.job_type }}
                </p>
              </td>
              <td class="px-3 py-2 text-slate-600 dark:text-slate-300">
                {{ every(item.interval_seconds) }}
              </td>
              <td class="whitespace-nowrap px-3 py-2 text-xs text-slate-500">
                {{ when(item.last_run_at) }}
              </td>
              <td class="px-3 py-2">
                <AdminJobStatusPill v-if="item.last_status" :status="item.last_status" />
                <span v-else class="text-xs text-slate-400">—</span>
              </td>
              <td class="whitespace-nowrap px-3 py-2 text-xs text-slate-500">
                {{ item.enabled ? when(item.next_run_at) : '—' }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- Job types -->
    <section v-else>
      <div class="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <table class="min-w-full text-sm">
          <thead class="border-b border-slate-200 text-left text-xs font-bold uppercase tracking-wide text-slate-500 dark:border-slate-800">
            <tr>
              <th class="px-3 py-2">
                Job type
              </th>
              <th class="px-3 py-2">
                Queue
              </th>
              <th class="px-3 py-2">
                Priority
              </th>
              <th class="px-3 py-2">
                Attempts
              </th>
              <th class="px-3 py-2">
                Backoff
              </th>
              <th class="px-3 py-2">
                Timeout
              </th>
              <th class="px-3 py-2">
                Flags
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in store.definitions" :key="item.name" class="border-b border-slate-100 last:border-0 dark:border-slate-800/60">
              <td class="px-3 py-2">
                <p class="font-mono text-xs font-semibold text-slate-900 dark:text-white">
                  {{ item.name }}
                </p>
                <p class="text-xs text-slate-500">
                  {{ item.description }}
                </p>
              </td>
              <td class="px-3 py-2 text-slate-600 dark:text-slate-300">
                {{ item.queue }}
              </td>
              <td class="px-3 py-2 text-slate-600 dark:text-slate-300">
                {{ item.priority_label }}
              </td>
              <td class="px-3 py-2 tabular-nums text-slate-600 dark:text-slate-300">
                {{ item.max_attempts }}
              </td>
              <td class="whitespace-nowrap px-3 py-2 text-xs text-slate-500">
                {{ every(item.backoff_base_seconds) }} → {{ every(item.backoff_max_seconds) }}
              </td>
              <td class="whitespace-nowrap px-3 py-2 text-xs text-slate-500">
                {{ every(item.timeout_seconds) }}
              </td>
              <td class="px-3 py-2 text-xs text-slate-500">
                <span v-if="item.singleton" class="mr-1 rounded-full bg-slate-100 px-2 py-0.5 dark:bg-slate-800">singleton</span>
                <span v-if="item.secret" class="rounded-full bg-amber-100 px-2 py-0.5 text-amber-800">sealed data</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <AdminJobDetailModal
      :open="detailOpen"
      :job="store.detail"
      :loading="store.detailLoading"
      :acting="store.acting"
      :can-retry="canRetry"
      :can-cancel="canCancel"
      @update:open="closeDetail"
      @retry="retry"
      @cancel="askCancel"
      @download="downloadArtifact"
    />

    <ConfirmModal
      :open="confirmation !== null"
      :title="confirmCopy.title"
      :message="confirmCopy.message"
      :confirm-text="confirmCopy.confirmText"
      :variant="confirmCopy.variant"
      :loading="store.acting"
      @update:open="(value: boolean) => { if (!value) confirmation = null }"
      @confirm="runConfirmed"
      @cancel="confirmation = null"
    />
  </div>
</template>
