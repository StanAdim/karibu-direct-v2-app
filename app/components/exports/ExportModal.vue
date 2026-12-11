<script setup lang="ts">
import { useDebounceFn } from '@vueuse/core'
import type {
  CsvDelimiter,
  ExportCatalogDataset,
  ExportFormat,
  ExportJob,
  ExportLaunchContext,
  ExportOptions,
  ExportPreview,
  ExportRequest,
  ExportSelection,
  ExportTemplate
} from '~/types'
import { EXPORT_FORMAT_META, cleanFilters, describeExpiry, formatBytes } from '~/utils/exportFormat'
import { normalizeFetchError } from '~/utils/normalizeFetchError'

/**
 * The one export dialog used across the app: pick a format, columns, filters and a date range,
 * export either the selected rows or everything that matches, preview the result, then generate
 * and download it. Long exports keep running in the background and land in the Export Centre.
 */
interface Props {
  modelValue: boolean
  context: ExportLaunchContext | null
  /** Show the template picker and a dataset chooser (used by the Export Centre). */
  builder?: boolean
}

const props = withDefaults(defineProps<Props>(), { builder: false })

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  'created': [job: ExportJob]
}>()

interface DatasetConfig {
  columns: string[]
  filters: Record<string, unknown>
  dateFrom: string
  dateTo: string
  search: string
}

const store = useExportStore()
const auth = useAuthStore()
const notifications = useNotifications()

const isOpen = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value)
})

const catalog = computed(() => store.catalog)
const ready = ref(false)
const loadError = ref<string | null>(null)

const phase = ref<'configure' | 'running'>('configure')
const format = ref<ExportFormat>('xlsx')
const reportName = ref('')
const includedKeys = ref<string[]>([])
const activeKey = ref('')
const configs = ref<Record<string, DatasetConfig>>({})
const scope = ref<'filtered' | 'selected'>('filtered')
const advancedOpen = ref(false)
const previewOpen = ref(false)
const templateId = ref<string | null>(null)

const options = reactive<Required<Pick<ExportOptions, 'csv_delimiter' | 'csv_bom' | 'csv_header' | 'include_summary' | 'include_totals' | 'orientation'>> & { timezone: string }>({
  timezone: '',
  csv_delimiter: 'comma',
  csv_bom: true,
  csv_header: true,
  include_summary: true,
  include_totals: true,
  orientation: 'landscape'
})

const preview = ref<ExportPreview | null>(null)
const previewLoading = ref(false)
const previewError = ref<string | null>(null)
const submitting = ref(false)
const submitError = ref<string | null>(null)
const deduplicated = ref(false)
const attemptKey = ref(crypto.randomUUID())

const progress = useExportProgress({
  onFinished: (job) => {
    if (job.status === 'completed') {
      notifications.success({ title: 'Export ready', description: `${job.name} is ready to download.` })
    }
    emit('created', job)
  }
})

const datasetMap = computed(() => new Map((catalog.value?.datasets ?? []).map(d => [d.key, d])))
const primaryKey = computed(() => includedKeys.value[0] ?? '')
const activeDataset = computed<ExportCatalogDataset | null>(() => datasetMap.value.get(activeKey.value) ?? null)
const activeConfig = computed(() => configs.value[activeKey.value] ?? null)
const centreRoute = computed(() => (auth.isAdmin ? '/admin/exports' : '/organizer/exports'))

const selectedIds = computed(() => props.context?.selectedIds ?? [])
const canExportSelection = computed(() => {
  const primary = datasetMap.value.get(primaryKey.value)
  return selectedIds.value.length > 0 && Boolean(primary?.supports_selection) && !props.builder
})

const extraDatasets = computed<ExportCatalogDataset[]>(() => {
  const keys = props.builder
    ? (catalog.value?.datasets ?? []).map(d => d.key)
    : (props.context?.relatedDatasets ?? [])
  return keys
    .filter(key => !includedKeys.value.includes(key))
    .map(key => datasetMap.value.get(key))
    .filter((d): d is ExportCatalogDataset => Boolean(d))
})

const groupedExtras = computed(() => {
  const groups = new Map<string, ExportCatalogDataset[]>()
  for (const dataset of extraDatasets.value) {
    groups.set(dataset.group, [...(groups.get(dataset.group) ?? []), dataset])
  }
  return [...groups.entries()]
})

const maxDatasets = computed(() => catalog.value?.limits.max_datasets_per_job ?? 8)
const formats = computed<ExportFormat[]>(() => catalog.value?.formats ?? ['xlsx', 'csv', 'pdf', 'json'])
const multiDataset = computed(() => includedKeys.value.length > 1)

const lockedFilterKeys = computed<string[]>(() => {
  const dataset = activeDataset.value
  if (!dataset || !props.context?.eventId) return []
  return dataset.filters.some(f => f.key === 'event_id') ? ['event_id'] : []
})

function lockedFilters(dataset: ExportCatalogDataset): Record<string, unknown> {
  const eventId = props.context?.eventId
  if (eventId && dataset.filters.some(f => f.key === 'event_id')) return { event_id: eventId }
  return {}
}

function defaultColumns(dataset: ExportCatalogDataset): string[] {
  const defaults = dataset.columns.filter(c => c.default).map(c => c.key)
  return defaults.length ? defaults : dataset.columns.map(c => c.key)
}

function newConfig(dataset: ExportCatalogDataset, source?: Partial<ExportSelection>): DatasetConfig {
  const known = new Set(dataset.columns.map(c => c.key))
  const columns = (source?.columns ?? []).filter(key => known.has(key))
  const filters: Record<string, unknown> = {}
  const allowed = new Set(dataset.filters.map(f => f.key))
  for (const [key, value] of Object.entries(source?.filters ?? {})) {
    if (allowed.has(key)) filters[key] = value
  }
  return {
    columns: columns.length ? columns : defaultColumns(dataset),
    filters: { ...filters, ...lockedFilters(dataset) },
    dateFrom: source?.date_range?.from ?? '',
    dateTo: source?.date_range?.to ?? '',
    search: source?.search ?? ''
  }
}

function includeDataset(key: string, source?: Partial<ExportSelection>) {
  const dataset = datasetMap.value.get(key)
  if (!dataset || includedKeys.value.includes(key)) return
  includedKeys.value = [...includedKeys.value, key]
  configs.value = { ...configs.value, [key]: newConfig(dataset, source) }
  if (!activeKey.value) activeKey.value = key
}

function dropDataset(key: string) {
  if (includedKeys.value.length <= 1) return
  includedKeys.value = includedKeys.value.filter(k => k !== key)
  configs.value = Object.fromEntries(Object.entries(configs.value).filter(([k]) => k !== key))
  if (activeKey.value === key) activeKey.value = includedKeys.value[0] ?? ''
}

function resetAll() {
  includedKeys.value = []
  activeKey.value = ''
  configs.value = {}
  preview.value = null
  previewError.value = null
  previewOpen.value = false
  submitError.value = null
  deduplicated.value = false
  templateId.value = null
  scope.value = 'filtered'
  phase.value = 'configure'
  progress.reset()
  attemptKey.value = crypto.randomUUID()
}

async function initialise() {
  ready.value = false
  loadError.value = null
  resetAll()
  const ctx = props.context
  const loaded = await store.fetchCatalog()
  if (props.builder) void store.fetchTemplates().catch(() => undefined)
  if (!loaded || !loaded.permissions.create) {
    loadError.value = 'You do not have permission to create exports.'
    ready.value = true
    return
  }
  options.timezone = loaded.default_timezone
  format.value = ctx?.format ?? 'xlsx'
  reportName.value = ctx?.name ?? ''
  const primary = ctx?.dataset ? datasetMap.value.get(ctx.dataset) : undefined
  if (ctx?.dataset && !primary) {
    loadError.value = 'This data is not available for export with your access.'
    ready.value = true
    return
  }
  if (primary) {
    includeDataset(primary.key, {
      columns: ctx?.columns,
      filters: ctx?.filters,
      search: ctx?.search ?? undefined,
      date_range: ctx?.dateRange ?? undefined
    })
    if (canExportSelection.value) scope.value = 'selected'
  }
  ready.value = true
}

watch(
  () => props.modelValue,
  (open) => {
    if (open) void initialise()
    else progress.reset()
  },
  { immediate: true }
)

// ---- date helpers ---------------------------------------------------------

function isoDay(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function applyPreset(days: number | 'month') {
  const config = activeConfig.value
  if (!config) return
  const today = new Date()
  const from = new Date(today)
  if (days === 'month') from.setDate(1)
  else from.setDate(today.getDate() - days)
  config.dateFrom = isoDay(from)
  config.dateTo = isoDay(today)
}

function clearDates() {
  if (!activeConfig.value) return
  activeConfig.value.dateFrom = ''
  activeConfig.value.dateTo = ''
}

// ---- request building -----------------------------------------------------

function buildSelection(key: string): ExportSelection | null {
  const dataset = datasetMap.value.get(key)
  const config = configs.value[key]
  if (!dataset || !config) return null
  const useSelection = scope.value === 'selected' && key === primaryKey.value && canExportSelection.value
  const filters = useSelection ? lockedFilters(dataset) : { ...config.filters, ...lockedFilters(dataset) }
  const selection: ExportSelection = {
    dataset: key,
    columns: config.columns,
    filters: cleanFilters(filters)
  }
  if (!useSelection) {
    if (config.search.trim()) selection.search = config.search.trim()
    if (dataset.date_field && (config.dateFrom || config.dateTo)) {
      selection.date_range = {
        field: dataset.date_field,
        from: config.dateFrom || null,
        to: config.dateTo || null
      }
    }
  }
  else {
    selection.selected_ids = [...selectedIds.value]
  }
  return selection
}

const selections = computed<ExportSelection[]>(() =>
  includedKeys.value.map(buildSelection).filter((s): s is ExportSelection => Boolean(s))
)

const columnsValid = computed(() => selections.value.length > 0 && selections.value.every(s => (s.columns?.length ?? 0) > 0))

function buildOptions(): ExportOptions {
  const result: ExportOptions = { timezone: options.timezone || null }
  if (format.value === 'csv') {
    result.csv_delimiter = options.csv_delimiter
    result.csv_bom = options.csv_bom
    result.csv_header = options.csv_header
  }
  if (format.value === 'xlsx' || format.value === 'pdf') {
    result.include_summary = options.include_summary
    result.include_totals = options.include_totals
  }
  if (format.value === 'pdf') result.orientation = options.orientation
  return result
}

function buildRequest(withKey: boolean): ExportRequest {
  return {
    name: reportName.value.trim() || null,
    format: format.value,
    datasets: selections.value,
    options: buildOptions(),
    template_id: templateId.value,
    ...(withKey ? { idempotency_key: attemptKey.value } : {})
  }
}

// ---- preview --------------------------------------------------------------

async function loadPreview() {
  if (!columnsValid.value) {
    preview.value = null
    return
  }
  previewLoading.value = true
  previewError.value = null
  try {
    preview.value = await store.preview(buildRequest(false))
  }
  catch (caught) {
    preview.value = null
    previewError.value = normalizeFetchError(caught).message
  }
  finally {
    previewLoading.value = false
  }
}

const debouncedPreview = useDebounceFn(loadPreview, 500)

watch(
  [() => JSON.stringify(selections.value), format, () => JSON.stringify(buildOptions()), reportName],
  () => {
    if (phase.value === 'configure' && previewOpen.value && ready.value) void debouncedPreview()
  }
)

function togglePreview() {
  previewOpen.value = !previewOpen.value
  if (previewOpen.value) void loadPreview()
}

const blocked = computed(() => Boolean(preview.value && !preview.value.allowed))

// ---- templates ------------------------------------------------------------

function applyTemplate(template: ExportTemplate | undefined) {
  if (!template) {
    templateId.value = null
    return
  }
  const planned = template.config.datasets ?? []
  includedKeys.value = []
  activeKey.value = ''
  configs.value = {}
  for (const selection of planned) includeDataset(selection.dataset, selection)
  format.value = template.format
  const saved = template.config.options
  if (saved?.csv_delimiter) options.csv_delimiter = saved.csv_delimiter as CsvDelimiter
  if (saved?.orientation) options.orientation = saved.orientation
  if (typeof saved?.include_summary === 'boolean') options.include_summary = saved.include_summary
  if (typeof saved?.include_totals === 'boolean') options.include_totals = saved.include_totals
  if (!reportName.value) reportName.value = template.name
  templateId.value = template.id.startsWith('system:') ? null : template.id
  if (!includedKeys.value.length) {
    notifications.warning({ title: 'Template unavailable', description: 'None of its datasets are available to you.' })
  }
}

const templateOptions = computed(() => [
  { label: 'No template', value: '' },
  ...store.templates.map(t => ({ label: t.is_system ? `${t.name} (built-in)` : t.name, value: t.id }))
])

function onTemplatePick(value: string | null) {
  applyTemplate(store.templates.find(t => t.id === value))
}

const saveTemplateName = ref('')
const savingTemplate = ref(false)

async function saveAsTemplate() {
  const name = saveTemplateName.value.trim()
  if (!name || !columnsValid.value) return
  savingTemplate.value = true
  try {
    await store.saveTemplate({
      name,
      format: format.value,
      datasets: selections.value,
      options: buildOptions(),
      is_shared: false
    })
    saveTemplateName.value = ''
    notifications.success({ title: 'Template saved', description: `"${name}" is available in the template list.` })
  }
  finally {
    savingTemplate.value = false
  }
}

// ---- submit ---------------------------------------------------------------

async function generate() {
  if (!columnsValid.value || submitting.value) return
  submitting.value = true
  submitError.value = null
  try {
    const result = await store.create(buildRequest(true))
    deduplicated.value = result.deduplicated
    phase.value = 'running'
    progress.track(result.export)
  }
  catch (caught) {
    submitError.value = normalizeFetchError(caught).message
  }
  finally {
    submitting.value = false
  }
}

function startOver() {
  progress.reset()
  phase.value = 'configure'
  deduplicated.value = false
  attemptKey.value = crypto.randomUUID()
}

const runningJob = computed(() => progress.job.value)

function fileExtension(job: ExportJob): string {
  const name = job.file_name ?? ''
  const dot = name.lastIndexOf('.')
  return dot >= 0 ? name.slice(dot) : (EXPORT_FORMAT_META[job.format]?.extension ?? '')
}
const timezoneOptions = computed<string[]>(() => {
  try {
    return (Intl as unknown as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf?.('timeZone') ?? []
  }
  catch {
    return []
  }
})

const sensitiveColumnsSelected = computed(() => {
  const dataset = activeDataset.value
  const config = activeConfig.value
  if (!dataset || !config) return false
  const sensitive = new Set(dataset.columns.filter(c => c.sensitivity !== 'public').map(c => c.key))
  return config.columns.some(key => sensitive.has(key))
})
</script>

<template>
  <AppModal v-model="isOpen" max-width="3xl">
    <div class="max-h-[85vh] overflow-y-auto pr-2">
      <header class="mb-4 pr-8">
        <h2 class="text-lg font-bold text-slate-900 dark:text-white">
          {{ context?.title ?? 'Export data' }}
        </h2>
        <p class="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          Choose what to include, then generate a file. Large exports keep running in the background.
        </p>
      </header>

      <div v-if="!ready" class="py-10 text-center text-sm text-slate-500">
        Loading export options…
      </div>

      <div
        v-else-if="loadError"
        class="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-900/20 dark:text-amber-300"
        role="alert"
      >
        {{ loadError }}
      </div>

      <!-- Running / finished -->
      <div v-else-if="phase === 'running' && runningJob" class="space-y-4">
        <div
          class="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
          role="status"
          aria-live="polite"
        >
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <p class="truncate text-sm font-bold text-slate-900 dark:text-white">
                {{ runningJob.name }}
              </p>
              <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                <template v-if="progress.completed.value">
                  Ready · {{ EXPORT_FORMAT_META[runningJob.format]?.label }} · {{ formatBytes(runningJob.file_size) }}
                  · link expires {{ describeExpiry(runningJob.expires_at).toLowerCase() }}
                </template>
                <template v-else-if="progress.failed.value">
                  Could not be completed
                </template>
                <template v-else-if="progress.cancelled.value">
                  Cancelled
                </template>
                <template v-else-if="runningJob.cancel_requested">
                  Cancelling…
                </template>
                <template v-else-if="runningJob.status === 'processing'">
                  {{ runningJob.stage || 'Working…' }}
                  <template v-if="runningJob.rows_total != null">
                    · {{ runningJob.rows_processed.toLocaleString() }} of {{ runningJob.rows_total.toLocaleString() }} rows
                  </template>
                </template>
                <template v-else>
                  Waiting for a worker…
                </template>
              </p>
            </div>
            <p class="shrink-0 text-sm font-bold tabular-nums text-slate-700 dark:text-slate-200">
              {{ progress.completed.value ? 100 : progress.percent.value }}%
            </p>
          </div>
          <div
            class="mt-3 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
            role="progressbar"
            aria-valuemin="0"
            aria-valuemax="100"
            :aria-valuenow="progress.completed.value ? 100 : progress.percent.value"
          >
            <div
              :class="[
                'h-full rounded-full transition-all duration-500',
                progress.failed.value ? 'bg-rose-500' : progress.cancelled.value ? 'bg-slate-400' : progress.completed.value ? 'bg-emerald-500' : 'bg-primary-500'
              ]"
              :style="{ width: `${progress.completed.value ? 100 : progress.percent.value}%` }"
            />
          </div>
          <p v-if="deduplicated" class="mt-3 text-xs text-slate-500 dark:text-slate-400">
            An identical export was already in progress, so we are following that one instead of starting another.
          </p>
          <p v-if="progress.failed.value && runningJob.error_message" class="mt-3 text-sm text-red-600 dark:text-red-400">
            {{ runningJob.error_message }}
          </p>
          <p v-if="progress.error.value" class="mt-3 text-sm text-red-600 dark:text-red-400">
            {{ progress.error.value }}
          </p>
        </div>

        <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
          <div class="flex flex-wrap gap-2">
            <AppButton color="neutral" size="sm" @click="startOver">
              Export something else
            </AppButton>
            <AppButton color="neutral" size="sm" :to="centreRoute" @click="isOpen = false">
              Open Export Centre
            </AppButton>
          </div>
          <div class="flex flex-wrap gap-2">
            <AppButton
              v-if="runningJob.can_cancel && progress.active.value && !runningJob.cancel_requested"
              color="neutral"
              size="sm"
              @click="progress.cancel()"
            >
              Cancel export
            </AppButton>
            <AppButton
              v-if="progress.completed.value"
              icon="file_download"
              :loading="progress.downloading.value"
              :disabled="!runningJob.can_download"
              @click="progress.download()"
            >
              Download {{ fileExtension(runningJob) }}
            </AppButton>
            <AppButton v-else-if="!progress.active.value" color="neutral" size="sm" @click="isOpen = false">
              Close
            </AppButton>
          </div>
        </div>
        <p v-if="progress.active.value" class="text-xs text-slate-500 dark:text-slate-400">
          You can close this window. The export continues in the background and appears in the Export Centre.
        </p>
      </div>

      <!-- Configure -->
      <div v-else class="space-y-5">
        <section v-if="builder && store.templates.length" class="space-y-1.5">
          <AppSingleSelect
            :model-value="templateId ?? ''"
            label="Report template"
            hint="Start from a ready-made report. You can still change everything below."
            :options="templateOptions"
            :show-selected-chip="false"
            @update:model-value="onTemplatePick"
          />
        </section>

        <!-- Datasets -->
        <section v-if="includedKeys.length || builder" class="space-y-3">
          <div class="flex flex-wrap items-center gap-2">
            <button
              v-for="key in includedKeys"
              :key="key"
              type="button"
              :class="[
                'group inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors',
                activeKey === key
                  ? 'border-primary-500 bg-primary-50 text-primary-700 dark:bg-primary-900/20 dark:text-primary-300'
                  : 'border-slate-200 text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:text-slate-300'
              ]"
              @click="activeKey = key"
            >
              {{ datasetMap.get(key)?.label ?? key }}
              <span
                v-if="includedKeys.length > 1"
                role="button"
                tabindex="0"
                :aria-label="`Remove ${datasetMap.get(key)?.label ?? key}`"
                class="rounded-full p-0.5 text-slate-400 hover:text-red-600"
                @click.stop="dropDataset(key)"
                @keydown.enter.stop.prevent="dropDataset(key)"
              >
                <AppLucideIcon name="close" class="size-3" />
              </span>
            </button>
            <div v-if="groupedExtras.length && includedKeys.length < maxDatasets" class="min-w-[12rem]">
              <select
                aria-label="Add another dataset to this file"
                class="w-full rounded-full border border-dashed border-slate-300 bg-transparent px-3 py-1.5 text-xs font-semibold text-slate-600 focus:outline-none focus:ring-2 focus:ring-primary-500 dark:border-slate-600 dark:text-slate-300"
                @change="(e) => { const el = e.target as HTMLSelectElement; if (el.value) includeDataset(el.value); el.value = '' }"
              >
                <option value="">
                  + Add dataset
                </option>
                <optgroup v-for="[group, items] in groupedExtras" :key="group" :label="group">
                  <option v-for="item in items" :key="item.key" :value="item.key">
                    {{ item.label }}
                  </option>
                </optgroup>
              </select>
            </div>
          </div>
          <p v-if="activeDataset?.description" class="text-xs text-slate-500 dark:text-slate-400">
            {{ activeDataset.description }}
          </p>
          <p v-if="multiDataset && format === 'csv'" class="text-xs text-amber-700 dark:text-amber-400">
            CSV holds one dataset per file, so a bundled CSV export is delivered as a .zip archive.
          </p>
        </section>

        <!-- Format -->
        <section class="space-y-2">
          <h3 class="text-sm font-semibold text-slate-700 dark:text-slate-300">
            Format
          </h3>
          <div class="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Export format">
            <button
              v-for="fmt in formats"
              :key="fmt"
              type="button"
              role="radio"
              :aria-checked="format === fmt"
              :class="[
                'rounded-xl border p-3 text-left transition-colors',
                format === fmt
                  ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20'
                  : 'border-slate-200 hover:border-slate-300 dark:border-slate-700'
              ]"
              @click="format = fmt"
            >
              <AppLucideIcon :name="EXPORT_FORMAT_META[fmt].icon" class="size-5 text-primary-600" />
              <p class="mt-1.5 text-sm font-bold text-slate-900 dark:text-white">
                {{ EXPORT_FORMAT_META[fmt].label }}
              </p>
              <p class="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                {{ EXPORT_FORMAT_META[fmt].hint }}
              </p>
            </button>
          </div>
        </section>

        <template v-if="activeDataset && activeConfig">
          <!-- Scope -->
          <section v-if="canExportSelection && activeKey === primaryKey" class="space-y-2">
            <h3 class="text-sm font-semibold text-slate-700 dark:text-slate-300">
              Records
            </h3>
            <div class="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Which records to export">
              <label
                :class="[
                  'flex cursor-pointer items-start gap-2 rounded-xl border p-3 text-sm',
                  scope === 'selected' ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20' : 'border-slate-200 dark:border-slate-700'
                ]"
              >
                <input v-model="scope" type="radio" value="selected" class="mt-0.5">
                <span>
                  <span class="block font-semibold text-slate-900 dark:text-white">Selected records ({{ selectedIds.length.toLocaleString() }})</span>
                  <span class="block text-xs text-slate-500 dark:text-slate-400">Only the rows ticked in the list.</span>
                </span>
              </label>
              <label
                :class="[
                  'flex cursor-pointer items-start gap-2 rounded-xl border p-3 text-sm',
                  scope === 'filtered' ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20' : 'border-slate-200 dark:border-slate-700'
                ]"
              >
                <input v-model="scope" type="radio" value="filtered" class="mt-0.5">
                <span>
                  <span class="block font-semibold text-slate-900 dark:text-white">All matching the filters</span>
                  <span class="block text-xs text-slate-500 dark:text-slate-400">Every record that fits the filters below, not only this page.</span>
                </span>
              </label>
            </div>
          </section>

          <!-- Filters -->
          <section v-if="!(scope === 'selected' && activeKey === primaryKey && canExportSelection)" class="space-y-3">
            <h3 class="text-sm font-semibold text-slate-700 dark:text-slate-300">
              Filters
            </h3>
            <AppInput
              v-model="activeConfig.search"
              label="Search"
              placeholder="Match names, emails, references…"
              icon="search"
              size="md"
            />
            <div v-if="activeDataset.date_field" class="space-y-2">
              <div class="flex flex-wrap items-end gap-2">
                <div class="grid flex-1 grid-cols-2 gap-2">
                  <AppInput
                    v-model="activeConfig.dateFrom"
                    type="date"
                    label="From"
                    size="md"
                  />
                  <AppInput
                    v-model="activeConfig.dateTo"
                    type="date"
                    label="To"
                    size="md"
                  />
                </div>
              </div>
              <div class="flex flex-wrap gap-1.5">
                <button type="button" class="rounded-full border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:text-slate-300" @click="applyPreset(7)">
                  Last 7 days
                </button>
                <button type="button" class="rounded-full border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:text-slate-300" @click="applyPreset(30)">
                  Last 30 days
                </button>
                <button type="button" class="rounded-full border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:text-slate-300" @click="applyPreset('month')">
                  This month
                </button>
                <button type="button" class="rounded-full px-2.5 py-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200" @click="clearDates">
                  Clear dates
                </button>
              </div>
              <p class="text-[11px] text-slate-400">
                Applies to {{ activeDataset.columns.find(c => c.key === activeDataset?.date_field)?.label ?? activeDataset.date_field }}, in {{ options.timezone || 'your' }} time.
              </p>
            </div>
            <ExportFilterFields
              v-model="activeConfig.filters"
              :filters="activeDataset.filters"
              :locked-keys="lockedFilterKeys"
              :event-options="context?.eventOptions ?? []"
            />
          </section>

          <!-- Columns -->
          <section class="space-y-2">
            <h3 class="text-sm font-semibold text-slate-700 dark:text-slate-300">
              Columns
            </h3>
            <ExportColumnPicker v-model="activeConfig.columns" :columns="activeDataset.columns" />
            <p v-if="sensitiveColumnsSelected" class="text-xs text-amber-700 dark:text-amber-400">
              This selection includes personal or financial fields. Exports are audited and files expire automatically.
            </p>
          </section>
        </template>

        <!-- Report options -->
        <section class="space-y-3">
          <AppInput
            v-model="reportName"
            label="Report name"
            hint="Optional. Used for the file name and shown in the Export Centre."
            :placeholder="preview?.name || 'e.g. Registrations – Alpha Summit'"
            size="md"
          />
          <button
            type="button"
            class="flex items-center gap-1.5 text-xs font-semibold text-primary-600"
            :aria-expanded="advancedOpen"
            @click="advancedOpen = !advancedOpen"
          >
            <AppLucideIcon :name="advancedOpen ? 'i-lucide-chevron-up' : 'expand_more'" class="size-3.5" />
            Advanced options
          </button>
          <div v-if="advancedOpen" class="grid gap-3 rounded-xl border border-slate-200 p-3 sm:grid-cols-2 dark:border-slate-700">
            <div class="space-y-1.5">
              <label for="export-tz" class="ml-1 text-sm font-semibold text-slate-700 dark:text-slate-300">Time zone</label>
              <input
                id="export-tz"
                v-model="options.timezone"
                list="export-timezones"
                class="w-full min-h-10 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
              <datalist id="export-timezones">
                <option v-for="tz in timezoneOptions" :key="tz" :value="tz" />
              </datalist>
            </div>
            <template v-if="format === 'csv'">
              <div class="space-y-1.5">
                <label for="export-delim" class="ml-1 text-sm font-semibold text-slate-700 dark:text-slate-300">Delimiter</label>
                <select
                  id="export-delim"
                  v-model="options.csv_delimiter"
                  class="w-full min-h-10 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option v-for="d in (catalog?.csv_delimiters ?? ['comma', 'semicolon', 'tab', 'pipe'])" :key="d" :value="d">
                    {{ d.charAt(0).toUpperCase() + d.slice(1) }}
                  </option>
                </select>
              </div>
              <AppCheckbox v-model="options.csv_bom" label="Add a UTF-8 byte-order mark" description="Helps Excel open accents and symbols correctly." />
              <AppCheckbox v-model="options.csv_header" label="Include the header row" />
            </template>
            <template v-if="format === 'xlsx' || format === 'pdf'">
              <AppCheckbox v-model="options.include_summary" label="Add a summary" description="Report details and filters used." />
              <AppCheckbox v-model="options.include_totals" label="Add totals" description="Per-currency totals for money columns." />
            </template>
            <div v-if="format === 'pdf'" class="space-y-1.5">
              <label for="export-orient" class="ml-1 text-sm font-semibold text-slate-700 dark:text-slate-300">Page orientation</label>
              <select
                id="export-orient"
                v-model="options.orientation"
                class="w-full min-h-10 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="landscape">
                  Landscape
                </option>
                <option value="portrait">
                  Portrait
                </option>
              </select>
            </div>
          </div>
        </section>

        <!-- Preview -->
        <section class="space-y-2">
          <button
            type="button"
            class="flex items-center gap-1.5 text-sm font-semibold text-slate-700 dark:text-slate-300"
            :aria-expanded="previewOpen"
            @click="togglePreview"
          >
            <AppLucideIcon :name="previewOpen ? 'i-lucide-chevron-up' : 'expand_more'" class="size-4" />
            Preview configuration
          </button>
          <div v-if="previewOpen" class="space-y-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700" aria-live="polite">
            <p v-if="previewLoading" class="text-sm text-slate-500">
              Checking your selection…
            </p>
            <p v-else-if="previewError" class="text-sm text-red-600 dark:text-red-400" role="alert">
              {{ previewError }}
            </p>
            <template v-else-if="preview">
              <p class="text-sm text-slate-700 dark:text-slate-200">
                <strong>{{ preview.total_rows.toLocaleString() }}</strong> row{{ preview.total_rows === 1 ? '' : 's' }}
                as {{ EXPORT_FORMAT_META[preview.format].label }} · times in {{ preview.timezone }}
              </p>
              <p v-if="preview.blocked_reason" class="text-sm font-medium text-red-600 dark:text-red-400" role="alert">
                {{ preview.blocked_reason }}
              </p>
              <ul v-if="preview.warnings.length" class="list-disc space-y-0.5 pl-5 text-xs text-amber-700 dark:text-amber-400">
                <li v-for="warning in preview.warnings" :key="warning">
                  {{ warning }}
                </li>
              </ul>
              <div v-for="item in preview.datasets" :key="item.key" class="space-y-1">
                <p class="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {{ item.label }} · {{ item.rows.toLocaleString() }} rows · {{ item.columns.length }} columns
                </p>
                <div v-if="item.sample.length" class="overflow-x-auto rounded-lg border border-slate-100 dark:border-slate-800">
                  <table class="min-w-full text-left text-[11px]">
                    <thead class="bg-slate-50 text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                      <tr>
                        <th v-for="column in item.columns" :key="column.key" class="whitespace-nowrap px-2 py-1.5 font-semibold">
                          {{ column.label }}
                        </th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                      <tr v-for="(row, rowIndex) in item.sample" :key="rowIndex">
                        <td v-for="(cell, cellIndex) in row" :key="cellIndex" class="max-w-[14rem] truncate whitespace-nowrap px-2 py-1 text-slate-700 dark:text-slate-200">
                          {{ cell }}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <p v-else class="text-xs text-slate-400">
                  No rows to show.
                </p>
              </div>
            </template>
            <p v-else class="text-sm text-slate-500">
              Pick at least one column to see a preview.
            </p>
          </div>
        </section>

        <section v-if="builder" class="flex flex-wrap items-end gap-2">
          <div class="min-w-[12rem] flex-1">
            <AppInput v-model="saveTemplateName" label="Save as template" placeholder="Template name" size="md" />
          </div>
          <AppButton color="neutral" size="sm" :loading="savingTemplate" :disabled="!saveTemplateName.trim() || !columnsValid" @click="saveAsTemplate">
            Save template
          </AppButton>
        </section>

        <p v-if="submitError" class="text-sm text-red-600 dark:text-red-400" role="alert">
          {{ submitError }}
        </p>

        <footer class="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
          <AppButton color="neutral" @click="isOpen = false">
            Cancel
          </AppButton>
          <div class="flex flex-col gap-2 sm:flex-row">
            <AppButton color="neutral" :loading="previewLoading" :disabled="!columnsValid" @click="previewOpen = true; loadPreview()">
              Preview
            </AppButton>
            <AppButton
              icon="file_download"
              :loading="submitting"
              :disabled="!columnsValid || blocked || !includedKeys.length"
              @click="generate"
            >
              Generate export
            </AppButton>
          </div>
        </footer>
      </div>
    </div>
  </AppModal>
</template>
