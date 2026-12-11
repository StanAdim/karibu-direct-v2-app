<script setup lang="ts">
import { useDebounceFn, useIntervalFn } from '@vueuse/core'
import type { ExportJob, ExportListFilters, ExportStatus } from '~/types'
import { EXPORT_ACTIVE_STATUSES } from '~/types'
import { DEFAULT_EXPORT_FILTERS } from '~/stores/exports'
import {
  EXPORT_FORMAT_META,
  EXPORT_STATUS_META,
  describeExpiry,
  formatBytes,
  formatExportDate
} from '~/utils/exportFormat'

/** History, progress and file management for everything the signed-in user may see. */
const store = useExportStore()
const notifications = useNotifications()

const filters = reactive<ExportListFilters>({ ...DEFAULT_EXPORT_FILTERS })
const page = ref(1)
const size = 15
const loadError = ref<string | null>(null)

const builderOpen = ref(false)
const detailsOpen = ref(false)
const detailsId = ref<string | null>(null)
const deleteTarget = ref<ExportJob | null>(null)
const busyId = ref<string | null>(null)

const catalog = computed(() => store.catalog)
const canManage = computed(() => Boolean(catalog.value?.permissions.manage))
const canCreate = computed(() => Boolean(catalog.value?.permissions.create))

const datasetLabels = computed<Record<string, string>>(() =>
  Object.fromEntries((catalog.value?.datasets ?? []).map(d => [d.key, d.label]))
)

const statusOptions: Array<{ label: string, value: ExportStatus | '' }> = [
  { label: 'All statuses', value: '' },
  { label: 'Pending', value: 'pending' },
  { label: 'Queued', value: 'queued' },
  { label: 'Processing', value: 'processing' },
  { label: 'Ready', value: 'completed' },
  { label: 'Failed', value: 'failed' },
  { label: 'Cancelled', value: 'cancelled' },
  { label: 'Expired', value: 'expired' }
]

const formatOptions = [
  { label: 'All formats', value: '' },
  ...(Object.entries(EXPORT_FORMAT_META) as Array<[string, { label: string }]>).map(([value, meta]) => ({
    label: meta.label,
    value
  }))
]

const hasActive = computed(() => store.exports.some(job => EXPORT_ACTIVE_STATUSES.includes(job.status)))
const counts = computed(() => {
  const tally = { active: 0, ready: 0, failed: 0 }
  for (const job of store.exports) {
    if (EXPORT_ACTIVE_STATUSES.includes(job.status)) tally.active++
    else if (job.status === 'completed') tally.ready++
    else if (job.status === 'failed') tally.failed++
  }
  return tally
})

async function load(silent = false) {
  try {
    await store.fetchList(filters, page.value, size, silent)
    loadError.value = null
  }
  catch {
    if (!silent) loadError.value = 'Could not load your exports. Please try again.'
  }
}

const reloadSoon = useDebounceFn(() => {
  page.value = 1
  void load()
}, 350)

watch(() => [filters.status, filters.format, filters.mine], () => {
  page.value = 1
  void load()
})
watch(() => filters.q, reloadSoon)

// Keep running exports fresh without hammering the API.
const { pause, resume } = useIntervalFn(() => void load(true), 3000, { immediate: false })
watch(hasActive, (active) => {
  if (active) resume()
  else pause()
}, { immediate: true })

onMounted(async () => {
  const loaded = await store.fetchCatalog()
  if (!loaded?.permissions.view) {
    loadError.value = 'Your account cannot view exports. Ask an administrator for the export permission.'
    return
  }
  await load()
})

function openDetails(job: ExportJob) {
  detailsId.value = job.id
  detailsOpen.value = true
}

async function withBusy(job: ExportJob, action: () => Promise<void>) {
  busyId.value = job.id
  try {
    await action()
  }
  finally {
    busyId.value = null
  }
}

function download(job: ExportJob) {
  return withBusy(job, async () => {
    try {
      await store.download(job)
      await load(true)
    }
    catch {
      notifications.error({ title: 'Download failed', description: 'The file may have expired. Refresh and try again.' })
      await load(true)
    }
  })
}

function cancel(job: ExportJob) {
  return withBusy(job, async () => {
    await store.cancel(job.id)
    notifications.info({ title: 'Cancelling export', description: job.name })
    await load(true)
  })
}

function retry(job: ExportJob) {
  return withBusy(job, async () => {
    await store.retry(job.id)
    notifications.success({ title: 'Export restarted', description: job.name })
    await load(true)
  })
}

async function confirmDelete() {
  const job = deleteTarget.value
  if (!job) return
  await withBusy(job, async () => {
    await store.remove(job.id)
    notifications.success({ title: 'Export deleted', description: job.name })
  })
  deleteTarget.value = null
  await load(true)
}

function resetFilters() {
  Object.assign(filters, DEFAULT_EXPORT_FILTERS)
}

const pageInfo = computed(() => {
  const { total, page: current, size: pageSize } = store.pagination
  return {
    from: total === 0 ? 0 : (current - 1) * pageSize + 1,
    to: Math.min(total, current * pageSize),
    last: Math.max(1, store.pagination.total_pages || Math.ceil(total / pageSize))
  }
})

function goTo(next: number) {
  page.value = next
  void load()
}

const filtersActive = computed(() => Boolean(filters.status || filters.format || filters.q || filters.mine))
const launch = { dataset: '', title: 'New export' }
const now = ref(Date.now())
useIntervalFn(() => { now.value = Date.now() }, 30_000)
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <dl class="grid grid-cols-3 gap-3 text-center">
        <div class="rounded-xl border border-slate-200/80 bg-white px-4 py-2 dark:border-slate-800 dark:bg-slate-900">
          <dt class="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            In progress
          </dt>
          <dd class="text-lg font-bold tabular-nums text-slate-900 dark:text-white">
            {{ counts.active }}
          </dd>
        </div>
        <div class="rounded-xl border border-slate-200/80 bg-white px-4 py-2 dark:border-slate-800 dark:bg-slate-900">
          <dt class="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            Ready
          </dt>
          <dd class="text-lg font-bold tabular-nums text-emerald-600">
            {{ counts.ready }}
          </dd>
        </div>
        <div class="rounded-xl border border-slate-200/80 bg-white px-4 py-2 dark:border-slate-800 dark:bg-slate-900">
          <dt class="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            Failed
          </dt>
          <dd class="text-lg font-bold tabular-nums text-red-600">
            {{ counts.failed }}
          </dd>
        </div>
      </dl>
      <div class="flex gap-2">
        <AppButton color="neutral" size="sm" icon="refresh" :loading="store.exportsLoading" @click="load()">
          Refresh
        </AppButton>
        <AppButton v-if="canCreate" size="sm" icon="add" @click="builderOpen = true">
          New export
        </AppButton>
      </div>
    </div>

    <div class="flex flex-wrap items-end gap-2">
      <div class="min-w-[14rem] flex-1">
        <AppSearchInput v-model="filters.q" placeholder="Search by report name" />
      </div>
      <div class="w-44">
        <AppSingleSelect
          :model-value="filters.status"
          label="Status"
          hide-label
          :options="statusOptions"
          :show-selected-chip="false"
          @update:model-value="filters.status = ($event || '') as ExportStatus | ''"
        />
      </div>
      <div class="w-40">
        <AppSingleSelect
          :model-value="filters.format"
          label="Format"
          hide-label
          :options="formatOptions"
          :show-selected-chip="false"
          @update:model-value="filters.format = ($event || '') as ExportListFilters['format']"
        />
      </div>
      <AppCheckbox v-if="canManage" v-model="filters.mine" label="Only mine" />
      <button
        v-if="filtersActive"
        type="button"
        class="px-2 py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
        @click="resetFilters"
      >
        Clear
      </button>
    </div>

    <p v-if="loadError" class="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-900/20 dark:text-red-300" role="alert">
      {{ loadError }}
    </p>

    <LoadingState v-if="store.exportsLoading && !store.exports.length" text="Loading exports…" />

    <EmptyState
      v-else-if="!store.exports.length"
      icon="download"
      :title="filtersActive ? 'No exports match these filters' : 'No exports yet'"
      :description="filtersActive ? 'Try clearing the filters.' : 'Use the Export button on any list, or start a new export here. Your files will appear in this list.'"
    />

    <div v-else class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div class="overflow-x-auto">
        <table class="min-w-full text-left text-sm">
          <thead class="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
            <tr>
              <th scope="col" class="px-4 py-3 font-semibold">
                Report
              </th>
              <th scope="col" class="px-4 py-3 font-semibold">
                Status
              </th>
              <th scope="col" class="hidden px-4 py-3 font-semibold md:table-cell">
                Size
              </th>
              <th scope="col" class="hidden px-4 py-3 font-semibold lg:table-cell">
                Created
              </th>
              <th scope="col" class="hidden px-4 py-3 font-semibold lg:table-cell">
                Expires
              </th>
              <th scope="col" class="px-4 py-3 text-right font-semibold">
                Actions
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-for="job in store.exports" :key="job.id" class="align-top">
              <td class="max-w-xs px-4 py-3">
                <button type="button" class="block max-w-full truncate text-left font-semibold text-slate-900 hover:text-primary-600 dark:text-white" @click="openDetails(job)">
                  {{ job.name }}
                </button>
                <p class="truncate text-xs text-slate-500 dark:text-slate-400">
                  {{ EXPORT_FORMAT_META[job.format]?.label ?? job.format }} ·
                  {{ job.dataset_keys.map(k => datasetLabels[k] ?? k).join(', ') }}
                  <template v-if="canManage && job.owner_name"> · {{ job.owner_name }}</template>
                </p>
              </td>
              <td class="px-4 py-3">
                <span :class="['inline-flex rounded-full px-2 py-0.5 text-xs font-semibold', EXPORT_STATUS_META[job.status]?.classes]">
                  {{ job.is_expired && job.status === 'completed' ? 'Expired' : (EXPORT_STATUS_META[job.status]?.label ?? job.status) }}
                </span>
                <div v-if="EXPORT_ACTIVE_STATUSES.includes(job.status)" class="mt-2 w-32">
                  <div
                    class="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
                    role="progressbar"
                    aria-valuemin="0"
                    aria-valuemax="100"
                    :aria-valuenow="job.progress"
                    :aria-label="`${job.name} progress`"
                  >
                    <div class="h-full rounded-full bg-primary-500 transition-all duration-500" :style="{ width: `${job.progress}%` }" />
                  </div>
                  <p class="mt-1 text-[11px] text-slate-500">
                    {{ job.stage || 'Waiting…' }} · {{ job.progress }}%
                  </p>
                </div>
                <p v-else-if="job.status === 'failed'" class="mt-1 max-w-[16rem] truncate text-xs text-red-600 dark:text-red-400" :title="job.error_message ?? undefined">
                  {{ job.error_message || 'Export failed' }}
                </p>
              </td>
              <td class="hidden px-4 py-3 text-slate-600 md:table-cell dark:text-slate-300">
                <template v-if="job.file_size != null">
                  {{ formatBytes(job.file_size) }}
                </template>
                <template v-else>
                  —
                </template>
                <p v-if="job.rows_total != null" class="text-xs text-slate-400">
                  {{ job.rows_total.toLocaleString() }} rows
                </p>
              </td>
              <td class="hidden px-4 py-3 text-xs text-slate-600 lg:table-cell dark:text-slate-300">
                {{ formatExportDate(job.created_at) }}
              </td>
              <td class="hidden px-4 py-3 text-xs text-slate-600 lg:table-cell dark:text-slate-300">
                <template v-if="job.status === 'completed' || job.status === 'expired'">
                  {{ describeExpiry(job.expires_at, now) }}
                </template>
                <template v-else>
                  —
                </template>
              </td>
              <td class="px-4 py-3">
                <div class="flex flex-wrap justify-end gap-1.5">
                  <AppButton v-if="job.can_download" size="sm" icon="file_download" :loading="busyId === job.id" @click="download(job)">
                    Download
                  </AppButton>
                  <AppButton v-if="job.can_cancel && EXPORT_ACTIVE_STATUSES.includes(job.status)" color="neutral" size="sm" :loading="busyId === job.id" :disabled="job.cancel_requested" @click="cancel(job)">
                    {{ job.cancel_requested ? 'Cancelling…' : 'Cancel' }}
                  </AppButton>
                  <AppButton v-if="job.can_retry" color="neutral" size="sm" icon="refresh" :loading="busyId === job.id" @click="retry(job)">
                    Retry
                  </AppButton>
                  <AppButton color="neutral" size="sm" @click="openDetails(job)">
                    Details
                  </AppButton>
                  <button
                    v-if="job.can_delete"
                    type="button"
                    class="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-900/20"
                    :aria-label="`Delete ${job.name}`"
                    @click="deleteTarget = job"
                  >
                    <AppLucideIcon name="delete" class="size-4" />
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="border-t border-slate-100 px-4 py-3 dark:border-slate-800">
        <AdminPagination
          :page="store.pagination.page"
          :last-page="pageInfo.last"
          :from="pageInfo.from"
          :to="pageInfo.to"
          :total="store.pagination.total"
          noun="exports"
          @page-change="goTo"
        />
      </div>
    </div>

    <p v-if="catalog" class="text-xs text-slate-500 dark:text-slate-400">
      Files are kept for {{ catalog.limits.retention_hours }} hours, then removed automatically. Every export and download is recorded in the audit trail.
    </p>

    <ExportModal v-model="builderOpen" :context="launch" builder @created="load(true)" />
    <ExportDetailsModal v-model="detailsOpen" :export-id="detailsId" :dataset-labels="datasetLabels" @changed="load(true)" />
    <ConfirmModal
      :open="Boolean(deleteTarget)"
      title="Delete this export?"
      :message="`“${deleteTarget?.name ?? ''}” and its file will be removed. This cannot be undone.`"
      confirm-text="Delete"
      :loading="store.acting"
      @update:open="(v: boolean) => { if (!v) deleteTarget = null }"
      @confirm="confirmDelete"
    />
  </div>
</template>
