<script setup lang="ts">
import { useDebounceFn, useIntervalFn } from '@vueuse/core'
import type { ActivityLog, ExportLaunchContext } from '~/types'
import { extractPaginatedRows, normalizePagedMeta } from '~/utils/pagination'
import {
  activityActionLabel,
  activityActionOf,
  activityActionSelectOptions,
  activityIcon,
  activitySearchBlob,
  activityStatusClass,
  activityStatusLabel,
  activitySummary,
  activityWhenIso,
  actorHref,
  compactUserAgent,
  entityHref,
  formatActivityRelative,
  formatActivityWhen,
  formatMetadataJson,
  isUuid,
  matchActivityAction,
  metadataEntries,
  shortId
} from '~/utils/activity-log-display'

definePageMeta({
  layout: 'admin',
  middleware: 'admin'
})

const api = useApi()
const notifications = useNotifications()
const adminHeaderSearch = useState<string>('adminHeaderSearch', () => '')

const items = ref<ActivityLog[]>([])
const loading = ref(false)
const page = ref(1)
const size = ref(25)
const total = ref(0)
const lastPage = ref(1)
const successCount = ref(0)
const failedCount = ref(0)

const actionFilter = ref<string | null>(null)
const statusFilter = ref<string | null>(null)
const userIdFilter = ref('')
const createdFrom = ref('')
const createdTo = ref('')
const excludeHttp = ref(true)
const live = ref(false)

const selected = ref<ActivityLog | null>(null)
const showRawJson = ref(false)
const nowTick = ref(Date.now())

const controlClass
  = 'rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 outline-none focus:ring-2 focus:ring-primary-500/25 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'

const actionOptions = activityActionSelectOptions()

const statusOptions = [
  { value: 'SUCCESS', label: 'Success' },
  { value: 'FAILED', label: 'Failed' }
]

const sizeOptions = [
  { value: '15', label: '15 / page' },
  { value: '25', label: '25 / page' },
  { value: '50', label: '50 / page' },
  { value: '100', label: '100 / page' }
]

const sizeModel = computed({
  get: () => String(size.value),
  set: (value: string | null) => {
    const next = Number(value)
    size.value = Number.isFinite(next) && next > 0 ? next : 25
  }
})

const headerInterpreted = computed(() => {
  const q = adminHeaderSearch.value.trim()
  if (!q) return { userId: undefined as string | undefined, action: undefined as string | undefined, text: '' }
  if (isUuid(q)) return { userId: q, action: undefined, text: '' }
  const action = matchActivityAction(q)
  if (action) return { userId: undefined, action, text: '' }
  return { userId: undefined, action: undefined, text: q }
})

const clientSearch = computed(() => headerInterpreted.value.text.toLowerCase())

const displayedItems = computed(() => {
  const q = clientSearch.value
  if (!q) return items.value
  return items.value.filter(row => activitySearchBlob(row).includes(q))
})

const uniqueActorsOnPage = computed(() => {
  const ids = new Set(displayedItems.value.map(r => String(r.user_id || '')).filter(Boolean))
  return ids.size
})

const exportContext = computed<ExportLaunchContext>(() => {
  const header = headerInterpreted.value
  const userId = userIdFilter.value.trim() || header.userId
  return {
    dataset: 'activity_logs',
    relatedDatasets: ['export_audit', 'tenant_governance_audit', 'subscription_audit', 'verification_events'],
    title: 'Export audit log',
    name: `Audit log ${new Date().toISOString().slice(0, 10)}`,
    search: header.text || null,
    dateRange: {
      from: createdFrom.value ? createdFrom.value.slice(0, 10) : null,
      to: createdTo.value ? createdTo.value.slice(0, 10) : null
    },
    filters: {
      action: actionFilter.value || header.action,
      status: statusFilter.value ? [statusFilter.value] : undefined,
      user_id: userId && isUuid(userId) ? userId : undefined
    }
  }
})

function toIsoParam(local: string): string | undefined {
  if (!local) return undefined
  const d = new Date(local)
  if (Number.isNaN(d.getTime())) return undefined
  return d.toISOString()
}

function listParams(overrides?: Record<string, string | number | boolean | undefined>) {
  const header = headerInterpreted.value
  const action = actionFilter.value || header.action
  const userId = userIdFilter.value.trim() || header.userId
  const exclude = excludeHttp.value && action !== 'HTTP_REQUEST'
  return {
    page: page.value,
    size: size.value,
    ...(action ? { action } : {}),
    ...(statusFilter.value ? { status: statusFilter.value } : {}),
    ...(userId && isUuid(userId) ? { user_id: userId } : {}),
    ...(toIsoParam(createdFrom.value) ? { created_from: toIsoParam(createdFrom.value) } : {}),
    ...(toIsoParam(createdTo.value) ? { created_to: toIsoParam(createdTo.value) } : {}),
    exclude_http: exclude,
    ...overrides
  }
}

async function fetchPageMeta(params: Record<string, string | number | boolean | undefined>) {
  const raw = await api.get<unknown>('/activity-logs/', {
    params,
    suppressErrorToast: true
  })
  const { rows, meta } = extractPaginatedRows<ActivityLog>(raw)
  return normalizePagedMeta(meta, {
    total: rows.length,
    page: Number(params.page || 1),
    per_page: Number(params.size || size.value),
    last_page: 1
  })
}

async function load(opts?: { silent?: boolean }) {
  if (!opts?.silent) loading.value = true
  try {
    const params = listParams()
    const raw = await api.get<unknown>('/activity-logs/', {
      params,
      suppressErrorToast: true
    })
    const { rows, meta } = extractPaginatedRows<ActivityLog>(raw)
    const paged = normalizePagedMeta(meta, {
      total: rows.length,
      page: page.value,
      per_page: size.value,
      last_page: 1
    })
    items.value = rows
    total.value = paged.total
    lastPage.value = paged.last_page

    const [okMeta, failMeta] = await Promise.all([
      fetchPageMeta(listParams({ page: 1, size: 1, status: 'SUCCESS' })),
      fetchPageMeta(listParams({ page: 1, size: 1, status: 'FAILED' }))
    ])
    successCount.value = okMeta.total
    failedCount.value = failMeta.total
  }
  catch {
    if (!opts?.silent) {
      items.value = []
      total.value = 0
      lastPage.value = 1
    }
  }
  finally {
    loading.value = false
    nowTick.value = Date.now()
  }
}

function resetFilters() {
  actionFilter.value = null
  statusFilter.value = null
  userIdFilter.value = ''
  createdFrom.value = ''
  createdTo.value = ''
  excludeHttp.value = true
  adminHeaderSearch.value = ''
  page.value = 1
}

function openRow(row: ActivityLog) {
  selected.value = row
  showRawJson.value = false
}

function copyText(value: string, label: string) {
  if (!value || value === '—' || value === '{}') {
    notifications.info(`No ${label.toLowerCase()} to copy`)
    return
  }
  void navigator.clipboard.writeText(value).then(
    () => notifications.success(`${label} copied`),
    () => notifications.error(`Could not copy ${label.toLowerCase()}`)
  )
}

const scheduleReload = useDebounceFn(() => {
  void load()
}, 200)

watch(page, () => {
  scheduleReload()
})

watch([actionFilter, statusFilter, size, excludeHttp], () => {
  page.value = 1
  scheduleReload()
})

watch([userIdFilter, createdFrom, createdTo, adminHeaderSearch], useDebounceFn(() => {
  page.value = 1
  scheduleReload()
}, 400))

const { pause: pauseLive, resume: resumeLive } = useIntervalFn(() => {
  nowTick.value = Date.now()
  void load({ silent: true })
}, 12000, { immediate: false })

watch(live, (on) => {
  if (on) resumeLive()
  else pauseLive()
})

onMounted(() => {
  void load()
})

onBeforeUnmount(() => {
  pauseLive()
})

const invalidUserId = computed(() => {
  const v = userIdFilter.value.trim()
  return Boolean(v) && !isUuid(v)
})

const detailOpen = computed({
  get: () => selected.value != null,
  set: (open: boolean) => {
    if (!open) selected.value = null
  }
})
</script>

<template>
  <div class="space-y-4 pb-6">
    <div class="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
          Audit log
        </h1>
        <p class="mt-1 max-w-2xl text-sm font-medium text-slate-500 dark:text-slate-400">
          Who did what, to which record, from where, and with what result. Open a row for full metadata, IPs, and user agents.
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <label class="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
          <input
            v-model="live"
            type="checkbox"
          >
          Live refresh
        </label>
        <AppButton
          color="neutral"
          type="button"
          icon="i-lucide-refresh-cw"
          :loading="loading"
          @click="load()"
        >
          Refresh
        </AppButton>
        <ExportButton :context="exportContext" />
      </div>
    </div>

    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <AdminStatCard
        label="Matching events"
        :value="total"
        :loading="loading && !items.length"
        icon="i-lucide-history"
        :hint="excludeHttp ? 'HTTP traffic hidden' : 'Including HTTP requests'"
        hint-icon="i-lucide-filter"
      />
      <AdminStatCard
        label="Succeeded"
        :value="successCount"
        :loading="loading && !items.length"
        icon="i-lucide-check-circle"
        icon-wrap="bg-emerald-100 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400"
        clickable
        @click="statusFilter = 'SUCCESS'"
      />
      <AdminStatCard
        label="Failed"
        :value="failedCount"
        :loading="loading && !items.length"
        icon="i-lucide-x-circle"
        icon-wrap="bg-rose-100 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400"
        clickable
        @click="statusFilter = 'FAILED'"
      />
      <AdminStatCard
        label="Actors on this page"
        :value="uniqueActorsOnPage"
        :loading="loading && !items.length"
        icon="i-lucide-users"
        hint="Distinct user IDs in the current list"
      />
    </div>

    <div class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5">
      <div class="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <AppSingleSelect
          v-model="actionFilter"
          label="Action"
          size="sm"
          placeholder="All actions"
          :options="actionOptions"
          :show-selected-chip="false"
          searchable
          search-placeholder="Search actions…"
        />
        <AppSingleSelect
          v-model="statusFilter"
          label="Status"
          size="sm"
          placeholder="All outcomes"
          :options="statusOptions"
          :show-selected-chip="false"
        />
        <AppDateTimePicker
          v-model="createdFrom"
          label="From"
          placeholder="Any time"
        />
        <AppDateTimePicker
          v-model="createdTo"
          label="To"
          placeholder="Any time"
        />
        <label class="block md:col-span-2">
          <span class="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-500">Actor user ID</span>
          <input
            v-model="userIdFilter"
            type="text"
            placeholder="UUID of the user who performed the action"
            :class="[controlClass, invalidUserId ? 'ring-2 ring-rose-400' : '']"
            class="w-full font-mono text-xs"
          >
          <p
            v-if="invalidUserId"
            class="mt-1 text-xs font-medium text-rose-600"
          >
            Enter a full UUID, or leave blank.
          </p>
        </label>
        <label class="flex items-end gap-2 pb-1">
          <input
            v-model="excludeHttp"
            type="checkbox"
          >
          <span class="text-sm font-semibold text-slate-700 dark:text-slate-200">Hide HTTP request noise</span>
        </label>
        <div class="flex items-end justify-between gap-3">
          <div class="min-w-[9rem] flex-1">
            <AppSingleSelect
              v-model="sizeModel"
              label="Rows"
              size="sm"
              placeholder="25 / page"
              :options="sizeOptions"
              :show-selected-chip="false"
            />
          </div>
          <button
            type="button"
            class="mb-2 shrink-0 text-sm font-semibold text-slate-500 underline-offset-2 hover:text-slate-800 hover:underline dark:hover:text-slate-200"
            @click="resetFilters"
          >
            Reset filters
          </button>
        </div>
      </div>
      <p
        v-if="clientSearch"
        class="mt-3 text-xs font-medium text-amber-700 dark:text-amber-300"
      >
        Header search “{{ headerInterpreted.text }}” is narrowing this page only. Use an action name (LOGIN) or a user UUID for a full-log filter.
      </p>
    </div>

    <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <ul class="divide-y divide-slate-100 dark:divide-slate-800 lg:hidden">
        <li
          v-if="loading && !items.length"
          class="px-3 py-8 text-center text-sm text-slate-500"
        >
          Loading activity…
        </li>
        <li
          v-else-if="!displayedItems.length"
          class="px-3 py-8 text-center text-sm text-slate-500"
        >
          No audit events match these filters.
        </li>
        <li
          v-for="row in displayedItems"
          v-else
          :key="String(row.id)"
          class="px-3 py-2.5"
          @click="openRow(row)"
        >
          <div class="flex items-start gap-3">
            <div
              class="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
              :class="activityIcon(activityActionOf(row)).wrap"
            >
              <AppLucideIcon
                :name="activityIcon(activityActionOf(row)).icon"
                :size="16"
              />
            </div>
            <div class="min-w-0 flex-1">
              <div class="flex items-start justify-between gap-2">
                <p class="text-sm font-bold text-slate-900 dark:text-white">
                  {{ activityActionLabel(row) }}
                </p>
                <span
                  class="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide"
                  :class="activityStatusClass(String(row.status || ''))"
                >
                  {{ activityStatusLabel(String(row.status || '')) }}
                </span>
              </div>
              <p class="mt-1 line-clamp-2 text-sm text-slate-600 dark:text-slate-300">
                {{ activitySummary(row) }}
              </p>
              <p class="mt-2 text-xs text-slate-500">
                {{ formatActivityRelative(activityWhenIso(row), nowTick) }}
                · {{ row.entity_type || 'no entity' }}
                · {{ row.ip_address || 'no IP' }}
              </p>
            </div>
          </div>
        </li>
      </ul>

      <div class="hidden overflow-x-auto lg:block">
        <table class="min-w-[1100px] w-full text-left text-sm">
          <thead class="bg-slate-50/90 text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:bg-slate-800/50">
            <tr>
              <th class="px-3 py-2">
                When
              </th>
              <th class="px-3 py-2">
                Activity
              </th>
              <th class="px-3 py-2">
                What happened
              </th>
              <th class="px-3 py-2">
                Actor
              </th>
              <th class="px-3 py-2">
                Entity
              </th>
              <th class="px-3 py-2">
                Origin
              </th>
              <th class="px-3 py-2">
                Status
              </th>
              <th class="px-3 py-2 text-right">
                More
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading && !items.length">
              <td
                colspan="8"
                class="px-3 py-8 text-center text-slate-500"
              >
                Loading activity…
              </td>
            </tr>
            <tr v-else-if="!displayedItems.length">
              <td
                colspan="8"
                class="px-3 py-8 text-center text-slate-500"
              >
                No audit events match these filters.
              </td>
            </tr>
            <tr
              v-for="row in displayedItems"
              v-else
              :key="String(row.id)"
              class="cursor-pointer border-t border-slate-100 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50"
              @click="openRow(row)"
            >
              <td class="whitespace-nowrap px-3 py-2.5 align-top">
                <p class="font-semibold text-slate-800 dark:text-slate-100">
                  {{ formatActivityRelative(activityWhenIso(row), nowTick) }}
                </p>
                <p class="text-xs text-slate-500">
                  {{ formatActivityWhen(activityWhenIso(row)) }}
                </p>
              </td>
              <td class="px-3 py-2.5 align-top">
                <div class="flex items-start gap-3">
                  <div
                    class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                    :class="activityIcon(activityActionOf(row)).wrap"
                  >
                    <AppLucideIcon
                      :name="activityIcon(activityActionOf(row)).icon"
                      :size="16"
                    />
                  </div>
                  <div>
                    <p class="font-bold text-slate-900 dark:text-white">
                      {{ activityActionLabel(row) }}
                    </p>
                    <p class="font-mono text-[11px] text-slate-400">
                      {{ activityActionOf(row) || '—' }}
                    </p>
                  </div>
                </div>
              </td>
              <td class="max-w-sm px-3 py-2.5 align-top text-slate-600 dark:text-slate-300">
                <p class="line-clamp-2 font-medium">
                  {{ activitySummary(row) }}
                </p>
              </td>
              <td class="px-3 py-2.5 align-top">
                <NuxtLink
                  v-if="row.user_id && actorHref(String(row.user_id))"
                  :to="actorHref(String(row.user_id)) || undefined"
                  class="font-mono text-xs font-semibold text-primary-600 hover:underline dark:text-primary-400"
                  @click.stop
                >
                  {{ shortId(String(row.user_id)) }}
                </NuxtLink>
                <span
                  v-else
                  class="text-xs text-slate-400"
                >Anonymous</span>
              </td>
              <td class="px-3 py-2.5 align-top">
                <p class="text-xs font-bold uppercase tracking-wide text-slate-500">
                  {{ row.entity_type || '—' }}
                </p>
                <NuxtLink
                  v-if="entityHref(row.entity_type ? String(row.entity_type) : null, row.entity_id ? String(row.entity_id) : null)"
                  :to="entityHref(String(row.entity_type), String(row.entity_id)) || undefined"
                  class="font-mono text-xs text-primary-600 hover:underline dark:text-primary-400"
                  @click.stop
                >
                  {{ shortId(row.entity_id ? String(row.entity_id) : '') }}
                </NuxtLink>
                <p
                  v-else-if="row.entity_id"
                  class="font-mono text-xs text-slate-500"
                >
                  {{ shortId(String(row.entity_id)) }}
                </p>
              </td>
              <td class="px-3 py-2.5 align-top">
                <p class="font-mono text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {{ row.ip_address || '—' }}
                </p>
                <p class="max-w-[160px] truncate text-xs text-slate-500">
                  {{ compactUserAgent(row.user_agent ? String(row.user_agent) : null) }}
                </p>
              </td>
              <td class="whitespace-nowrap px-3 py-2.5 align-top">
                <span
                  class="inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide"
                  :class="activityStatusClass(String(row.status || ''))"
                >
                  {{ activityStatusLabel(String(row.status || '')) }}
                </span>
              </td>
              <td
                class="px-3 py-2.5 text-right align-top"
                @click.stop
              >
                <TableRowActions
                  :actions="[
                    { label: 'View details', icon: 'i-lucide-panel-right', onSelect: () => openRow(row) },
                    { label: 'Copy metadata', icon: 'i-lucide-copy', onSelect: () => copyText(formatMetadataJson(row), 'Metadata') },
                    { label: 'Copy IP', icon: 'i-lucide-globe', onSelect: () => copyText(row.ip_address ? String(row.ip_address) : '', 'IP') },
                    { label: 'Copy actor ID', icon: 'i-lucide-user', onSelect: () => copyText(row.user_id ? String(row.user_id) : '', 'Actor ID') }
                  ]"
                />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <AdminPagination
      :page="page"
      :last-page="lastPage"
      :from="total ? (page - 1) * size + 1 : 0"
      :to="Math.min(page * size, total)"
      :total="total"
      noun="events"
      @page-change="page = $event"
    />

    <AppModal
      v-model="detailOpen"
      max-width="2xl"
      align="top"
    >
      <div
        v-if="selected"
        class="space-y-5 pr-6"
      >
        <div class="flex items-start gap-3">
          <div
            class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
            :class="activityIcon(activityActionOf(selected)).wrap"
          >
            <AppLucideIcon
              :name="activityIcon(activityActionOf(selected)).icon"
              :size="20"
            />
          </div>
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <h2 class="text-xl font-bold text-slate-900 dark:text-white">
                {{ activityActionLabel(selected) }}
              </h2>
              <span
                class="rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide"
                :class="activityStatusClass(String(selected.status || ''))"
              >
                {{ activityStatusLabel(String(selected.status || '')) }}
              </span>
            </div>
            <p class="mt-1 text-sm text-slate-600 dark:text-slate-300">
              {{ activitySummary(selected) }}
            </p>
            <p class="mt-1 text-xs text-slate-500">
              {{ formatActivityWhen(activityWhenIso(selected)) }}
              · {{ formatActivityRelative(activityWhenIso(selected), nowTick) }}
            </p>
          </div>
        </div>

        <dl class="grid gap-3 sm:grid-cols-2">
          <div class="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
            <dt class="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Event ID
            </dt>
            <dd class="mt-1 break-all font-mono text-xs text-slate-800 dark:text-slate-200">
              {{ selected.id || '—' }}
            </dd>
          </div>
          <div class="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
            <dt class="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Actor
            </dt>
            <dd class="mt-1">
              <NuxtLink
                v-if="selected.user_id"
                :to="actorHref(String(selected.user_id)) || undefined"
                class="break-all font-mono text-xs font-semibold text-primary-600 hover:underline"
              >
                {{ selected.user_id }}
              </NuxtLink>
              <span
                v-else
                class="text-xs text-slate-500"
              >Anonymous / unauthenticated</span>
            </dd>
          </div>
          <div class="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
            <dt class="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Entity
            </dt>
            <dd class="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-200">
              {{ selected.entity_type || '—' }}
            </dd>
            <dd
              v-if="selected.entity_id"
              class="mt-1"
            >
              <NuxtLink
                v-if="entityHref(selected.entity_type ? String(selected.entity_type) : null, String(selected.entity_id))"
                :to="entityHref(String(selected.entity_type), String(selected.entity_id)) || undefined"
                class="break-all font-mono text-xs text-primary-600 hover:underline"
              >
                {{ selected.entity_id }}
              </NuxtLink>
              <span
                v-else
                class="break-all font-mono text-xs text-slate-600 dark:text-slate-300"
              >{{ selected.entity_id }}</span>
            </dd>
          </div>
          <div class="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
            <dt class="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              IP address
            </dt>
            <dd class="mt-1 font-mono text-xs text-slate-800 dark:text-slate-200">
              {{ selected.ip_address || '—' }}
            </dd>
          </div>
          <div class="rounded-xl bg-slate-50 p-3 sm:col-span-2 dark:bg-slate-800/60">
            <dt class="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              User agent
            </dt>
            <dd class="mt-1 text-xs text-slate-700 dark:text-slate-300">
              {{ compactUserAgent(selected.user_agent ? String(selected.user_agent) : null) }}
            </dd>
            <dd
              v-if="selected.user_agent"
              class="mt-1 break-all font-mono text-[11px] text-slate-500"
            >
              {{ selected.user_agent }}
            </dd>
          </div>
        </dl>

        <div>
          <div class="mb-2 flex items-center justify-between gap-2">
            <h3 class="text-sm font-bold text-slate-900 dark:text-white">
              Metadata
            </h3>
            <div class="flex gap-2">
              <button
                type="button"
                class="text-xs font-semibold text-slate-500 hover:text-slate-800"
                @click="showRawJson = !showRawJson"
              >
                {{ showRawJson ? 'Key values' : 'Raw JSON' }}
              </button>
              <button
                type="button"
                class="text-xs font-semibold text-primary-600 hover:underline"
                @click="copyText(formatMetadataJson(selected), 'Metadata')"
              >
                Copy JSON
              </button>
            </div>
          </div>
          <pre
            v-if="showRawJson"
            class="max-h-72 overflow-auto rounded-xl bg-slate-950 p-4 font-mono text-xs text-slate-100"
          >{{ formatMetadataJson(selected) }}</pre>
          <div
            v-else-if="metadataEntries(selected).length"
            class="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-100 dark:divide-slate-800 dark:border-slate-800"
          >
            <div
              v-for="entry in metadataEntries(selected)"
              :key="entry.key"
              class="grid grid-cols-[8rem_1fr] gap-3 px-3 py-2 text-xs sm:grid-cols-[10rem_1fr]"
            >
              <p class="font-bold text-slate-500">
                {{ entry.key }}
              </p>
              <p class="break-all font-mono text-slate-800 dark:text-slate-200">
                {{ entry.value }}
              </p>
            </div>
          </div>
          <p
            v-else
            class="text-sm text-slate-500"
          >
            No metadata stored for this event.
          </p>
        </div>
      </div>
    </AppModal>
  </div>
</template>
