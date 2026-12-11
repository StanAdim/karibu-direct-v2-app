<script setup lang="ts">
import type { ExportJob } from '~/types'
import {
  EXPORT_FORMAT_META,
  EXPORT_STATUS_META,
  describeExpiry,
  formatBytes,
  formatExportDate
} from '~/utils/exportFormat'

interface Props {
  modelValue: boolean
  exportId: string | null
  datasetLabels?: Record<string, string>
}

const props = withDefaults(defineProps<Props>(), { datasetLabels: () => ({}) })
const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  'changed': []
}>()

const store = useExportStore()
const notifications = useNotifications()
const downloading = ref(false)

const isOpen = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value)
})

const job = computed<ExportJob | null>(() => store.detail)

watch(
  () => [props.modelValue, props.exportId] as const,
  ([open, id]) => {
    if (open && id) void store.fetchDetail(id)
  },
  { immediate: true }
)

const ACTION_LABELS: Record<string, string> = {
  created: 'Requested',
  deduplicated: 'Matched an identical running export',
  queued: 'Queued for a worker',
  started: 'Processing started',
  completed: 'Finished',
  failed: 'Failed',
  cancel_requested: 'Cancellation requested',
  cancelled: 'Cancelled',
  retried: 'Retried',
  link_issued: 'Download link issued',
  downloaded: 'Downloaded',
  deleted: 'Deleted',
  expired: 'File expired and removed',
  denied: 'Access denied'
}

const rows = computed(() => {
  const current = job.value
  if (!current) return []
  return [
    ['Format', EXPORT_FORMAT_META[current.format]?.label ?? current.format],
    ['Datasets', current.dataset_keys.map(k => props.datasetLabels[k] ?? k).join(', ')],
    ['Requested by', current.owner_name ?? '—'],
    ['Requested', formatExportDate(current.created_at)],
    ['Finished', formatExportDate(current.completed_at)],
    ['Rows', current.rows_total != null ? current.rows_total.toLocaleString() : '—'],
    ['File', current.file_name ? `${current.file_name} (${formatBytes(current.file_size)})` : '—'],
    ['Expires', current.expires_at ? `${formatExportDate(current.expires_at)} (${describeExpiry(current.expires_at)})` : '—'],
    ['Downloads', String(current.download_count)],
    ['Attempts', `${current.attempt_count} of ${current.max_attempts}`]
  ] as Array<[string, string]>
})

async function download() {
  if (!job.value) return
  downloading.value = true
  try {
    await store.download(job.value)
    await store.fetchDetail(job.value.id)
    emit('changed')
  }
  catch {
    notifications.error({ title: 'Download failed', description: 'The file may have expired. Try again.' })
  }
  finally {
    downloading.value = false
  }
}
</script>

<template>
  <AppModal v-model="isOpen" max-width="lg">
    <div class="max-h-[85vh] overflow-y-auto pr-2">
      <div v-if="store.detailLoading && !job" class="py-10 text-center text-sm text-slate-500">
        Loading export…
      </div>
      <template v-else-if="job">
        <header class="mb-4 pr-8">
          <div class="flex flex-wrap items-center gap-2">
            <h2 class="text-lg font-bold text-slate-900 dark:text-white">
              {{ job.name }}
            </h2>
            <span :class="['rounded-full px-2 py-0.5 text-xs font-semibold', EXPORT_STATUS_META[job.status]?.classes]">
              {{ EXPORT_STATUS_META[job.status]?.label ?? job.status }}
            </span>
          </div>
          <p v-if="job.stage && job.status === 'processing'" class="mt-1 text-xs text-slate-500">
            {{ job.stage }} · {{ job.progress }}%
          </p>
        </header>

        <p
          v-if="job.status === 'failed' && (job.error_message || job.error_code)"
          class="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-900/20 dark:text-red-300"
          role="alert"
        >
          {{ job.error_message || 'The export could not be completed.' }}
          <span v-if="job.error_code" class="block text-xs opacity-75">Code: {{ job.error_code }}</span>
        </p>

        <dl class="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          <div v-for="[label, value] in rows" :key="label" class="min-w-0">
            <dt class="text-xs font-semibold uppercase tracking-wide text-slate-400">
              {{ label }}
            </dt>
            <dd class="break-words text-slate-800 dark:text-slate-200">
              {{ value }}
            </dd>
          </div>
        </dl>

        <section v-if="store.detailEvents.length" class="mt-5">
          <h3 class="mb-2 text-sm font-semibold text-slate-700 dark:text-slate-300">
            Activity
          </h3>
          <ol class="max-h-48 space-y-1.5 overflow-y-auto border-l-2 border-slate-100 pl-3 dark:border-slate-800">
            <li v-for="event in store.detailEvents" :key="event.id" class="text-xs text-slate-600 dark:text-slate-300">
              <span class="font-semibold">{{ ACTION_LABELS[event.action] ?? event.action }}</span>
              <span class="ml-2 text-slate-400">{{ formatExportDate(event.created_at) }}</span>
            </li>
          </ol>
        </section>

        <footer class="mt-5 flex justify-end gap-2">
          <AppButton color="neutral" @click="isOpen = false">
            Close
          </AppButton>
          <AppButton
            v-if="job.can_download"
            icon="file_download"
            :loading="downloading"
            @click="download"
          >
            Download
          </AppButton>
        </footer>
      </template>
      <p v-else class="py-8 text-center text-sm text-slate-500">
        This export could not be loaded.
      </p>
    </div>
  </AppModal>
</template>
