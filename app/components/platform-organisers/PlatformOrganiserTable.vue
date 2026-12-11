<script setup lang="ts">
import type { OrganiserAction, OrganiserDirectoryRow } from '~/types/platformOrganiser'
import type { TableRowActionItem } from '~/components/common/TableRowActions.vue'
import {
  ACTION_META,
  actionsFor,
  formatDate,
  formatNumber,
  formatRelative
} from '~/utils/platformOrganiser'

const props = defineProps<{
  rows: OrganiserDirectoryRow[]
  loading: boolean
  selected: string[]
  sort: string
  order: 'asc' | 'desc'
}>()

const emit = defineEmits<{
  'update:selected': [ids: string[]]
  sort: [key: string]
  action: [action: OrganiserAction, row: OrganiserDirectoryRow]
  edit: [row: OrganiserDirectoryRow]
  message: [row: OrganiserDirectoryRow]
  clear: []
}>()

const access = usePlatformOrganiserAccess()

const allSelected = computed(() => props.rows.length > 0 && props.rows.every(r => props.selected.includes(r.id)))
const someSelected = computed(() => props.selected.length > 0 && !allSelected.value)

function toggleAll(value: boolean): void {
  const pageIds = props.rows.map(r => r.id)
  emit(
    'update:selected',
    value
      ? [...new Set([...props.selected, ...pageIds])]
      : props.selected.filter(id => !pageIds.includes(id))
  )
}

function toggleOne(id: string, value: boolean): void {
  emit('update:selected', value ? [...props.selected, id] : props.selected.filter(x => x !== id))
}

function rowActions(row: OrganiserDirectoryRow): TableRowActionItem[] {
  const items: TableRowActionItem[] = [
    { label: 'Open profile', icon: 'i-lucide-eye', to: `/platform/organisers/${row.id}` }
  ]
  if (access.canUpdate.value) {
    items.push({ label: 'Edit details', icon: 'i-lucide-pencil', onSelect: () => emit('edit', row) })
  }
  if (access.canManageSupport.value) {
    items.push({ label: 'Send message', icon: 'i-lucide-send', onSelect: () => emit('message', row) })
  }
  for (const action of actionsFor(row.lifecycle)) {
    if (!access.canRun(action)) continue
    const meta = ACTION_META[action]
    items.push({
      label: meta.label,
      icon: meta.icon,
      danger: meta.tone === 'danger',
      onSelect: () => emit('action', action, row)
    })
  }
  return items
}

const columns: Array<{ key: string, label: string, sortable?: boolean, class?: string }> = [
  { key: 'name', label: 'Organisation', sortable: true },
  { key: 'owner', label: 'Owner', sortable: true },
  { key: 'lifecycle', label: 'Status' },
  { key: 'plan', label: 'Subscription' },
  { key: 'events', label: 'Events', class: 'text-right' },
  { key: 'registrations', label: 'Registrations', class: 'text-right' },
  { key: 'health', label: 'Health' },
  { key: 'created_at', label: 'Registered', sortable: true },
  { key: 'last_activity', label: 'Last activity' }
]

function sortIcon(key: string): string {
  if (props.sort !== key) return 'i-lucide-chevron-down'
  return props.order === 'asc' ? 'i-lucide-chevron-up' : 'i-lucide-chevron-down'
}
</script>

<template>
  <div class="overflow-x-auto">
    <table class="w-full min-w-[1180px] border-collapse text-left">
      <thead>
        <tr class="bg-slate-50/90 dark:bg-slate-800/50">
          <th class="w-10 px-3 py-2">
            <AppCheckbox
              :model-value="allSelected"
              :indeterminate="someSelected"
              @update:model-value="toggleAll"
            />
          </th>
          <th
            v-for="col in columns"
            :key="col.key"
            class="px-3 py-2 text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400"
            :class="col.class"
          >
            <button
              v-if="col.sortable"
              type="button"
              class="inline-flex items-center gap-1 uppercase hover:text-slate-800 dark:hover:text-slate-200"
              @click="emit('sort', col.key)"
            >
              {{ col.label }}
              <AppLucideIcon
                :name="sortIcon(col.key)"
                class="size-3"
                :class="sort === col.key ? 'text-primary-600' : 'opacity-30'"
              />
            </button>
            <template v-else>
              {{ col.label }}
            </template>
          </th>
          <th class="w-12 px-3 py-2" />
        </tr>
      </thead>
      <tbody>
        <template v-if="loading && rows.length === 0">
          <tr v-for="n in 6" :key="`s${n}`" class="border-t border-slate-100 dark:border-slate-800">
            <td colspan="11" class="px-3 py-3">
              <div class="h-8 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
            </td>
          </tr>
        </template>
        <template v-else>
        <tr
          v-for="row in rows"
          :key="row.id"
          class="border-t border-slate-100 transition hover:bg-slate-50/70 dark:border-slate-800 dark:hover:bg-slate-800/30"
          :class="[
            selected.includes(row.id) ? 'bg-primary-50/40 dark:bg-primary-900/10' : '',
            loading ? 'opacity-60' : ''
          ]"
        >
          <td class="px-3 py-2.5">
            <AppCheckbox
              :model-value="selected.includes(row.id)"
              @update:model-value="toggleOne(row.id, $event)"
            />
          </td>
          <td class="px-3 py-2.5">
            <NuxtLink
              :to="`/platform/organisers/${row.id}`"
              class="font-semibold text-slate-900 hover:text-primary-600 dark:text-white"
            >
              {{ row.organization_name }}
            </NuxtLink>
            <p class="text-xs text-slate-500 dark:text-slate-400">
              {{ row.organization_type }} · {{ row.registration_number }}
            </p>
            <p v-if="row.country" class="text-xs text-slate-400">
              {{ [row.region, row.country].filter(Boolean).join(', ') }}
            </p>
          </td>
          <td class="px-3 py-2.5">
            <p class="text-sm text-slate-800 dark:text-slate-200">
              {{ row.owner.full_name }}
            </p>
            <p class="max-w-[200px] truncate text-xs text-slate-500 dark:text-slate-400" :title="row.owner.email">
              {{ row.owner.email }}
            </p>
          </td>
          <td class="px-3 py-2.5">
            <div class="flex flex-wrap items-center gap-1.5">
              <PlatformOrganiserLifecycleBadge :lifecycle="row.lifecycle" />
              <span
                v-if="row.verified"
                class="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400"
                title="Organisation verified"
              >
                <AppLucideIcon name="i-lucide-shield-check" class="size-3.5" />
                Verified
              </span>
              <span
                v-if="row.restricted"
                class="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400"
                title="Account restrictions applied"
              >
                <AppLucideIcon name="i-lucide-lock" class="size-3.5" />
                Restricted
              </span>
            </div>
          </td>
          <td class="px-3 py-2.5 text-sm">
            <template v-if="row.plan_name">
              <p class="text-slate-800 dark:text-slate-200">
                {{ row.plan_name }}
              </p>
              <p class="text-xs capitalize text-slate-500 dark:text-slate-400">
                {{ row.subscription_status?.replace('_', ' ') }}
                <template v-if="row.subscription_ends_at">
                  · ends {{ formatRelative(row.subscription_ends_at) }}
                </template>
              </p>
            </template>
            <span v-else class="text-xs text-slate-400">No subscription</span>
          </td>
          <td class="px-3 py-2.5 text-right text-sm tabular-nums">
            <p class="font-semibold text-slate-900 dark:text-white">
              {{ formatNumber(row.events_total) }}
            </p>
            <p class="text-xs text-slate-500 dark:text-slate-400">
              {{ row.events_published }} live · {{ row.events_completed }} done
            </p>
          </td>
          <td class="px-3 py-2.5 text-right text-sm tabular-nums text-slate-800 dark:text-slate-200">
            {{ formatNumber(row.registrations) }}
          </td>
          <td class="px-3 py-2.5">
            <PlatformOrganiserHealthBadge :level="row.health.level" :score="row.health.score" />
            <p v-if="row.open_issues" class="mt-0.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
              {{ row.open_issues }} open {{ row.open_issues === 1 ? 'issue' : 'issues' }}
            </p>
          </td>
          <td class="whitespace-nowrap px-3 py-2.5 text-xs text-slate-500 dark:text-slate-400">
            {{ formatDate(row.created_at) }}
          </td>
          <td class="px-3 py-2.5 text-xs text-slate-500 dark:text-slate-400">
            {{ formatRelative(row.last_activity_at) }}
          </td>
          <td class="px-3 py-2.5 text-right">
            <TableRowActions :actions="rowActions(row)" :aria-label="`Actions for ${row.organization_name}`" />
          </td>
        </tr>
        </template>
      </tbody>
    </table>
  </div>
</template>
