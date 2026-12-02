<script setup lang="ts">
import { useDebounceFn } from '@vueuse/core'
import type { ActivityLog } from '~/types'
import { ACTIVITY_ACTIONS } from '~/types/activity-logs'
import type { ActivityWorkspace } from '~/utils/activity-log-display'
import {
  activityActionLabel,
  activityActionOf,
  activityIcon,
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
  metadataEntries,
  shortId
} from '~/utils/activity-log-display'

const props = withDefaults(defineProps<{
  defaultPageSize?: number
  userId?: string
  workspace?: ActivityWorkspace
}>(), {
  defaultPageSize: 15,
  workspace: 'admin'
})

const usersStore = useUsersStore()
const { user } = useAuth()
const notifications = useNotifications()
const resolvedUserId = computed(() => props.userId || user.value?.id || '')

const items = ref<ActivityLog[]>([])
const page = ref(1)
const perPage = ref(props.defaultPageSize)
const total = ref(0)
const totalPages = ref(1)
const loading = ref(false)
const successCount = ref(0)
const failedCount = ref(0)

const actionFilter = ref<string | null>(null)
const statusFilter = ref<string | null>(null)
const createdFrom = ref('')
const createdTo = ref('')
const excludeHttp = ref(true)

const selected = ref<ActivityLog | null>(null)
const showRawJson = ref(false)
const nowTick = ref(Date.now())

const lastPage = computed(() => Math.max(1, totalPages.value))

const paginationFrom = computed(() => {
  if (total.value === 0) return 0
  return (page.value - 1) * perPage.value + 1
})

const paginationTo = computed(() => Math.min(page.value * perPage.value, total.value))

function visiblePages(current: number, last: number): (number | 'ellipsis')[] {
  if (last <= 1) return [1]
  if (last <= 7) {
    return Array.from({ length: last }, (_, i) => i + 1)
  }
  const pages: (number | 'ellipsis')[] = []
  const push = (p: number | 'ellipsis') => {
    if (pages.length && pages[pages.length - 1] === p && p === 'ellipsis') return
    pages.push(p)
  }
  push(1)
  if (current > 3) push('ellipsis')
  for (let i = Math.max(2, current - 1); i <= Math.min(last - 1, current + 1); i++) {
    push(i)
  }
  if (current < last - 2) push('ellipsis')
  push(last)
  return pages
}

const pagesToShow = computed(() => visiblePages(page.value, lastPage.value))

const actionOptions = ACTIVITY_ACTIONS.map(value => ({
  value,
  label: value.split('_').join(' ').toLowerCase().replace(/\b\w/g, c => c.toUpperCase())
}))

const statusOptions = [
  { value: 'SUCCESS', label: 'Success' },
  { value: 'FAILED', label: 'Failed' }
]

const sizeOptions = [
  { value: '8', label: '8 / page' },
  { value: '10', label: '10 / page' },
  { value: '15', label: '15 / page' },
  { value: '25', label: '25 / page' },
  { value: '50', label: '50 / page' }
]

const sizeModel = computed({
  get: () => String(perPage.value),
  set: (value: string | null) => {
    const next = Number(value)
    perPage.value = Number.isFinite(next) && next > 0 ? next : props.defaultPageSize
  }
})

const controlClass
  = 'rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 outline-none focus:ring-2 focus:ring-primary-500/25 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'

function toIsoParam(local: string): string | undefined {
  if (!local) return undefined
  const d = new Date(local)
  if (Number.isNaN(d.getTime())) return undefined
  return d.toISOString()
}

function queryOpts(overrides?: {
  page?: number
  size?: number
  status?: string
}) {
  const action = actionFilter.value || undefined
  const status = overrides?.status ?? statusFilter.value ?? undefined
  const exclude = excludeHttp.value && action !== 'HTTP_REQUEST'
  return {
    page: overrides?.page ?? page.value,
    size: overrides?.size ?? perPage.value,
    ...(action ? { action } : {}),
    ...(status ? { status } : {}),
    ...(toIsoParam(createdFrom.value) ? { created_from: toIsoParam(createdFrom.value) } : {}),
    ...(toIsoParam(createdTo.value) ? { created_to: toIsoParam(createdTo.value) } : {}),
    exclude_http: exclude
  }
}

function rowEntityHref(log: ActivityLog): string | null {
  return entityHref(
    log.entity_type ? String(log.entity_type) : null,
    log.entity_id != null ? String(log.entity_id) : null,
    props.workspace
  )
}

async function load(): Promise<void> {
  const uid = resolvedUserId.value
  if (!uid) {
    items.value = []
    total.value = 0
    totalPages.value = 1
    successCount.value = 0
    failedCount.value = 0
    return
  }
  loading.value = true
  try {
    const res = await usersStore.fetchUserActivityLogsPaginated(uid, queryOpts())
    items.value = res.items
    total.value = res.pagination.total
    totalPages.value = Math.max(1, res.pagination.total_pages)

    const [ok, fail] = await Promise.all([
      usersStore.fetchUserActivityLogsPaginated(uid, queryOpts({ page: 1, size: 1, status: 'SUCCESS' })),
      usersStore.fetchUserActivityLogsPaginated(uid, queryOpts({ page: 1, size: 1, status: 'FAILED' }))
    ])
    successCount.value = ok.pagination.total
    failedCount.value = fail.pagination.total
  }
  catch {
    items.value = []
    total.value = 0
    totalPages.value = 1
    successCount.value = 0
    failedCount.value = 0
  }
  finally {
    loading.value = false
    nowTick.value = Date.now()
  }
}

function goPage(p: number): void {
  if (p < 1 || p > lastPage.value) return
  page.value = p
  void load()
}

function resetFilters() {
  actionFilter.value = null
  statusFilter.value = null
  createdFrom.value = ''
  createdTo.value = ''
  excludeHttp.value = true
  page.value = 1
}

function openRow(row: ActivityLog) {
  selected.value = row
  showRawJson.value = false
}

function copyText(value: string, label: string): void {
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

onMounted(() => void load())

watch(resolvedUserId, (id) => {
  if (id) {
    page.value = 1
    scheduleReload()
  }
})

watch([actionFilter, statusFilter, perPage, excludeHttp], () => {
  page.value = 1
  scheduleReload()
})

watch([createdFrom, createdTo], useDebounceFn(() => {
  page.value = 1
  scheduleReload()
}, 400))

const detailOpen = computed({
  get: () => selected.value != null,
  set: (open: boolean) => {
    if (!open) selected.value = null
  }
})
</script>

<template>
  <div class="space-y-4">
    <div class="grid gap-3 sm:grid-cols-3">
      <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <p class="text-[11px] font-bold uppercase tracking-wide text-slate-500">
          Matching
        </p>
        <p class="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
          {{ loading && !items.length ? '—' : total.toLocaleString() }}
        </p>
      </div>
      <button
        type="button"
        class="rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-primary-300 dark:border-slate-800 dark:bg-slate-900"
        @click="statusFilter = 'SUCCESS'"
      >
        <p class="text-[11px] font-bold uppercase tracking-wide text-slate-500">
          Succeeded
        </p>
        <p class="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
          {{ loading && !items.length ? '—' : successCount.toLocaleString() }}
        </p>
      </button>
      <button
        type="button"
        class="rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-primary-300 dark:border-slate-800 dark:bg-slate-900"
        @click="statusFilter = 'FAILED'"
      >
        <p class="text-[11px] font-bold uppercase tracking-wide text-slate-500">
          Failed
        </p>
        <p class="mt-1 text-2xl font-bold text-rose-600 dark:text-rose-400">
          {{ loading && !items.length ? '—' : failedCount.toLocaleString() }}
        </p>
      </button>
    </div>

    <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div class="flex flex-col gap-1 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 class="text-lg font-bold text-slate-900 dark:text-white">
            Activity log
          </h2>
          <p class="text-sm text-slate-500 dark:text-slate-400">
            What happened on this account, to which record, from where, and with what result.
          </p>
        </div>
        <button
          type="button"
          class="text-sm font-semibold text-slate-500 underline-offset-2 hover:text-slate-800 hover:underline dark:hover:text-slate-200"
          @click="resetFilters"
        >
          Reset filters
        </button>
      </div>

      <div class="grid gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 md:grid-cols-2 xl:grid-cols-4">
        <AppSingleSelect
          v-model="actionFilter"
          label="Action"
          placeholder="All actions"
          :options="actionOptions"
          :show-selected-chip="false"
          searchable
          search-placeholder="Search actions…"
        />
        <AppSingleSelect
          v-model="statusFilter"
          label="Status"
          placeholder="All outcomes"
          :options="statusOptions"
          :show-selected-chip="false"
        />
        <label class="block">
          <span class="mb-1.5 ml-1 block text-sm font-semibold text-slate-700 dark:text-slate-300">From</span>
          <input
            v-model="createdFrom"
            type="datetime-local"
            :class="controlClass"
            class="w-full"
          >
        </label>
        <label class="block">
          <span class="mb-1.5 ml-1 block text-sm font-semibold text-slate-700 dark:text-slate-300">To</span>
          <input
            v-model="createdTo"
            type="datetime-local"
            :class="controlClass"
            class="w-full"
          >
        </label>
        <label class="flex items-end gap-2 pb-2">
          <input
            v-model="excludeHttp"
            type="checkbox"
            class="rounded border-slate-300 text-primary-600 focus:ring-primary-500"
          >
          <span class="text-sm font-semibold text-slate-700 dark:text-slate-200">Hide HTTP request noise</span>
        </label>
        <div class="xl:col-start-4">
          <AppSingleSelect
            v-model="sizeModel"
            label="Rows"
            placeholder="Rows per page"
            :options="sizeOptions"
            :show-selected-chip="false"
          />
        </div>
      </div>

      <div
        v-if="loading && !items.length"
        class="py-16 text-center text-sm font-medium text-slate-500 dark:text-slate-400"
      >
        Loading activity…
      </div>

      <div
        v-else-if="items.length === 0"
        class="px-5 py-16 text-center text-sm text-slate-500 dark:text-slate-400"
      >
        No activity matches these filters.
      </div>

      <template v-else>
        <ul class="divide-y divide-slate-100 dark:divide-slate-800 md:hidden">
          <li
            v-for="log in items"
            :key="String(log.id ?? `${log.created_at}-${log.action}`)"
            class="px-5 py-4"
            @click="openRow(log)"
          >
            <div class="flex items-start gap-3">
              <div
                class="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                :class="activityIcon(activityActionOf(log)).wrap"
              >
                <AppLucideIcon
                  :name="activityIcon(activityActionOf(log)).icon"
                  :size="16"
                />
              </div>
              <div class="min-w-0 flex-1">
                <div class="flex items-start justify-between gap-2">
                  <p class="text-sm font-semibold text-slate-900 dark:text-white">
                    {{ activityActionLabel(log) }}
                  </p>
                  <span
                    class="shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide"
                    :class="activityStatusClass(String(log.status || ''))"
                  >
                    {{ activityStatusLabel(String(log.status || '')) }}
                  </span>
                </div>
                <p class="mt-1 line-clamp-2 text-sm text-slate-600 dark:text-slate-300">
                  {{ activitySummary(log) }}
                </p>
                <p class="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  {{ formatActivityRelative(activityWhenIso(log), nowTick) }}
                  · {{ log.entity_type || 'no entity' }}
                  · {{ log.ip_address || 'no IP' }}
                </p>
              </div>
            </div>
          </li>
        </ul>

        <div class="hidden overflow-x-auto md:block">
          <table class="min-w-[960px] w-full text-left text-sm">
            <thead class="border-b border-slate-100 bg-slate-50/90 text-xs font-bold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
              <tr>
                <th class="whitespace-nowrap px-5 py-3">
                  When
                </th>
                <th class="whitespace-nowrap px-5 py-3">
                  Activity
                </th>
                <th class="px-5 py-3">
                  What happened
                </th>
                <th class="whitespace-nowrap px-5 py-3">
                  Entity
                </th>
                <th class="whitespace-nowrap px-5 py-3">
                  Origin
                </th>
                <th class="whitespace-nowrap px-5 py-3">
                  Status
                </th>
                <th class="whitespace-nowrap px-5 py-3 text-right">
                  More
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
              <tr
                v-for="log in items"
                :key="String(log.id ?? `${log.created_at}-${log.action}`)"
                class="cursor-pointer hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                @click="openRow(log)"
              >
                <td class="whitespace-nowrap px-5 py-3.5 align-top">
                  <p class="font-semibold text-slate-800 dark:text-slate-100">
                    {{ formatActivityRelative(activityWhenIso(log), nowTick) }}
                  </p>
                  <p class="text-xs text-slate-500">
                    {{ formatActivityWhen(activityWhenIso(log)) }}
                  </p>
                </td>
                <td class="px-5 py-3.5 align-top">
                  <div class="flex items-start gap-3">
                    <div
                      class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                      :class="activityIcon(activityActionOf(log)).wrap"
                    >
                      <AppLucideIcon
                        :name="activityIcon(activityActionOf(log)).icon"
                        :size="16"
                      />
                    </div>
                    <div>
                      <p class="font-semibold text-slate-900 dark:text-white">
                        {{ activityActionLabel(log) }}
                      </p>
                      <p class="font-mono text-[11px] text-slate-400">
                        {{ activityActionOf(log) || '—' }}
                      </p>
                    </div>
                  </div>
                </td>
                <td class="max-w-sm px-5 py-3.5 align-top text-slate-600 dark:text-slate-300">
                  <p class="line-clamp-2 font-medium">
                    {{ activitySummary(log) }}
                  </p>
                </td>
                <td class="px-5 py-3.5 align-top">
                  <p class="text-xs font-bold uppercase tracking-wide text-slate-500">
                    {{ log.entity_type || '—' }}
                  </p>
                  <NuxtLink
                    v-if="rowEntityHref(log)"
                    :to="rowEntityHref(log) || undefined"
                    class="font-mono text-xs text-primary-600 hover:underline dark:text-primary-400"
                    @click.stop
                  >
                    {{ shortId(log.entity_id != null ? String(log.entity_id) : '') }}
                  </NuxtLink>
                  <p
                    v-else-if="log.entity_id"
                    class="font-mono text-xs text-slate-500"
                  >
                    {{ shortId(String(log.entity_id)) }}
                  </p>
                </td>
                <td class="px-5 py-3.5 align-top">
                  <p class="font-mono text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {{ log.ip_address ? String(log.ip_address) : '—' }}
                  </p>
                  <p class="max-w-[160px] truncate text-xs text-slate-500">
                    {{ compactUserAgent(log.user_agent ? String(log.user_agent) : null) }}
                  </p>
                </td>
                <td class="whitespace-nowrap px-5 py-3.5 align-top">
                  <span
                    class="inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide"
                    :class="activityStatusClass(String(log.status || ''))"
                  >
                    {{ activityStatusLabel(String(log.status || '')) }}
                  </span>
                </td>
                <td
                  class="whitespace-nowrap px-5 py-3.5 text-right align-top"
                  @click.stop
                >
                  <TableRowActions
                    :actions="[
                      { label: 'View details', icon: 'i-lucide-panel-right', onSelect: () => openRow(log) },
                      { label: 'Copy metadata', icon: 'i-lucide-copy', onSelect: () => copyText(formatMetadataJson(log), 'Metadata') },
                      { label: 'Copy IP', icon: 'i-lucide-globe', onSelect: () => copyText(log.ip_address ? String(log.ip_address) : '', 'IP') }
                    ]"
                  />
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div
          v-if="lastPage > 1 || total > 0"
          class="flex flex-col gap-3 border-t border-slate-100 px-5 py-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between"
        >
          <p class="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            <template v-if="total === 0">
              0 entries
            </template>
            <template v-else>
              Showing {{ paginationFrom }}-{{ paginationTo }} of {{ total.toLocaleString() }} entries
            </template>
          </p>
          <nav
            v-if="lastPage > 1"
            class="flex flex-wrap items-center justify-center gap-1"
            aria-label="Pagination"
          >
            <button
              type="button"
              class="rounded-lg px-3 py-1.5 text-sm font-bold text-slate-600 enabled:hover:bg-slate-100 disabled:opacity-40 dark:text-slate-300 dark:enabled:hover:bg-slate-800"
              :disabled="page <= 1"
              @click="goPage(page - 1)"
            >
              ‹
            </button>
            <template
              v-for="(p, i) in pagesToShow"
              :key="i"
            >
              <span
                v-if="p === 'ellipsis'"
                class="px-2 text-slate-400"
              >…</span>
              <button
                v-else
                type="button"
                :class="[
                  'min-w-[2.25rem] rounded-lg px-2 py-1.5 text-sm font-bold transition',
                  p === page
                    ? 'bg-primary-500 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                ]"
                @click="goPage(p)"
              >
                {{ p }}
              </button>
            </template>
            <button
              type="button"
              class="rounded-lg px-3 py-1.5 text-sm font-bold text-slate-600 enabled:hover:bg-slate-100 disabled:opacity-40 dark:text-slate-300 dark:enabled:hover:bg-slate-800"
              :disabled="page >= lastPage"
              @click="goPage(page + 1)"
            >
              ›
            </button>
          </nav>
        </div>
      </template>
    </div>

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
                v-if="rowEntityHref(selected)"
                :to="rowEntityHref(selected) || undefined"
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
          <div
            v-if="workspace === 'admin' && selected.user_id"
            class="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60"
          >
            <dt class="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Actor
            </dt>
            <dd class="mt-1">
              <NuxtLink
                v-if="actorHref(String(selected.user_id), workspace)"
                :to="actorHref(String(selected.user_id), workspace) || undefined"
                class="break-all font-mono text-xs font-semibold text-primary-600 hover:underline"
              >
                {{ selected.user_id }}
              </NuxtLink>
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
