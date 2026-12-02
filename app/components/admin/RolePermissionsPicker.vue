<script setup lang="ts">
import type { CatalogPermission } from '~/types'

const GROUP_META: Record<string, { label: string; icon: string; hint: string }> = {
  event: { label: 'Events', icon: 'i-lucide-calendar', hint: 'Create and manage events' },
  session: { label: 'Sessions', icon: 'i-lucide-presentation', hint: 'Session schedule and content' },
  registration: { label: 'Registrations', icon: 'i-lucide-ticket', hint: 'Attendee sign-up and cancellations' },
  checkpoint: { label: 'Checkpoints', icon: 'i-lucide-scan-line', hint: 'On-site scanning and gates' },
  attendance: { label: 'Attendance', icon: 'i-lucide-clipboard-list', hint: 'Attendance records and exports' },
  role: { label: 'Roles', icon: 'i-lucide-shield', hint: 'Role definitions and assignment' },
  permission: { label: 'Permissions', icon: 'i-lucide-lock', hint: 'Permission catalog administration' }
}

const props = withDefaults(defineProps<{
  permissions: CatalogPermission[]
  loading?: boolean
}>(), {
  loading: false
})

const selectedIds = defineModel<string[]>({ default: () => [] })

const searchQuery = ref('')

function permissionGroupKey(name: string): string {
  const head = name.split('.')[0]?.trim().toLowerCase()
  return head || 'other'
}

function groupMeta(key: string) {
  return GROUP_META[key] ?? {
    label: key.charAt(0).toUpperCase() + key.slice(1),
    icon: 'i-lucide-lock',
    hint: 'Custom permission group'
  }
}

function prettifyPermission(name: string): string {
  const action = name.includes('.') ? name.split('.').slice(1).join(' ') : name
  const cleaned = action.replace(/[_-]+/g, ' ').trim()
  if (!cleaned) return name
  return cleaned
    .split(/\s+/)
    .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ')
}

const filteredPermissions = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return props.permissions
  return props.permissions.filter((p) => {
    const hay = `${p.name} ${p.description ?? ''}`.toLowerCase()
    return hay.includes(q)
  })
})

const groupedPermissions = computed(() => {
  const buckets = new Map<string, CatalogPermission[]>()
  for (const perm of filteredPermissions.value) {
    const key = permissionGroupKey(perm.name)
    const list = buckets.get(key) ?? []
    list.push(perm)
    buckets.set(key, list)
  }
  return Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, items]) => ({
      key,
      ...groupMeta(key),
      items: items.slice().sort((x, y) => x.name.localeCompare(y.name))
    }))
})

const selectedSet = computed(() => new Set(selectedIds.value))

const selectedCount = computed(() => selectedIds.value.length)

const visibleCount = computed(() => filteredPermissions.value.length)

const allVisibleSelected = computed(() => {
  const visible = filteredPermissions.value
  if (visible.length === 0) return false
  return visible.every(p => selectedSet.value.has(p.id))
})

const someVisibleSelected = computed(() => {
  const visible = filteredPermissions.value
  if (visible.length === 0) return false
  const n = visible.filter(p => selectedSet.value.has(p.id)).length
  return n > 0 && n < visible.length
})

const selectAllRef = ref<HTMLInputElement | null>(null)

watch([allVisibleSelected, someVisibleSelected], () => {
  if (selectAllRef.value) {
    selectAllRef.value.indeterminate = someVisibleSelected.value && !allVisibleSelected.value
  }
}, { immediate: true })

function isSelected(id: string): boolean {
  return selectedSet.value.has(id)
}

function togglePermission(id: string, checked: boolean) {
  const next = new Set(selectedIds.value)
  if (checked) next.add(id)
  else next.delete(id)
  selectedIds.value = Array.from(next)
}

function setGroup(ids: string[], checked: boolean) {
  const next = new Set(selectedIds.value)
  for (const id of ids) {
    if (checked) next.add(id)
    else next.delete(id)
  }
  selectedIds.value = Array.from(next)
}

function toggleSelectAllVisible() {
  setGroup(filteredPermissions.value.map(p => p.id), !allVisibleSelected.value)
}

function groupState(ids: string[]): { checked: boolean; indeterminate: boolean } {
  const n = ids.filter(id => selectedSet.value.has(id)).length
  return {
    checked: ids.length > 0 && n === ids.length,
    indeterminate: n > 0 && n < ids.length
  }
}

function onGroupCheckbox(event: Event, ids: string[]) {
  const el = event.target as HTMLInputElement
  setGroup(ids, el.checked)
}

function bindIndeterminate(el: HTMLInputElement | null, indeterminate: boolean) {
  if (el) el.indeterminate = indeterminate
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p class="text-xs font-bold uppercase tracking-wide text-slate-500">
          Permissions
        </p>
        <p class="mt-0.5 text-sm font-medium text-slate-600 dark:text-slate-400">
          {{ selectedCount }} selected
          <span v-if="searchQuery">· {{ visibleCount }} matching</span>
        </p>
      </div>
      <label class="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
        <input
          ref="selectAllRef"
          type="checkbox"
          class="h-4 w-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
          :checked="allVisibleSelected"
          :disabled="loading || visibleCount === 0"
          @change="toggleSelectAllVisible"
        >
        {{ allVisibleSelected ? 'Clear visible' : 'Select visible' }}
      </label>
    </div>

    <div class="relative">
      <AppLucideIcon
        name="i-lucide-search"
        class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
      />
      <input
        v-model="searchQuery"
        type="search"
        class="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm font-medium text-slate-900 outline-none focus:border-primary-500 focus:bg-white focus:ring-2 focus:ring-primary-400/30 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        placeholder="Search permissions…"
      >
    </div>

    <div
      v-if="loading"
      class="flex items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-200 py-10 text-sm font-medium text-slate-500 dark:border-slate-700"
    >
      <div class="h-5 w-5 animate-spin rounded-full border-2 border-primary-500 border-t-transparent" />
      Loading permissions…
    </div>

    <div
      v-else-if="groupedPermissions.length === 0"
      class="rounded-2xl border border-dashed border-slate-200 py-10 text-center text-sm font-medium text-slate-500 dark:border-slate-700"
    >
      No permissions match your search.
    </div>

    <div
      v-else
      class="max-h-[min(52vh,28rem)] space-y-3 overflow-y-auto pr-1"
    >
      <section
        v-for="group in groupedPermissions"
        :key="group.key"
        class="overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-50/40 dark:border-slate-800 dark:bg-slate-800/30"
      >
        <header class="flex items-center justify-between gap-3 border-b border-slate-200/70 px-4 py-3 dark:border-slate-700">
          <div class="flex min-w-0 items-center gap-3">
            <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-500/10 text-primary-600">
              <AppLucideIcon :name="group.icon" :size="18" />
            </div>
            <div class="min-w-0">
              <p class="font-bold text-slate-900 dark:text-white">
                {{ group.label }}
              </p>
              <p class="truncate text-xs font-medium text-slate-500">
                {{ group.hint }}
              </p>
            </div>
          </div>
          <label class="inline-flex shrink-0 cursor-pointer items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500">
            <input
              :ref="(el) => bindIndeterminate(el as HTMLInputElement | null, groupState(group.items.map(i => i.id)).indeterminate)"
              type="checkbox"
              class="h-4 w-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
              :checked="groupState(group.items.map(i => i.id)).checked"
              @change="onGroupCheckbox($event, group.items.map(i => i.id))"
            >
            All
          </label>
        </header>

        <ul class="divide-y divide-slate-200/60 dark:divide-slate-800">
          <li
            v-for="perm in group.items"
            :key="perm.id"
          >
            <label
              class="flex cursor-pointer items-start gap-3 px-4 py-3 transition hover:bg-white/80 dark:hover:bg-slate-900/40"
              :class="isSelected(perm.id) ? 'bg-primary-500/[0.04]' : ''"
            >
              <input
                type="checkbox"
                class="mt-0.5 h-4 w-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
                :checked="isSelected(perm.id)"
                @change="togglePermission(perm.id, ($event.target as HTMLInputElement).checked)"
              >
              <span class="min-w-0 flex-1">
                <span class="flex flex-wrap items-center gap-2">
                  <span class="text-sm font-bold text-slate-900 dark:text-white">
                    {{ prettifyPermission(perm.name) }}
                  </span>
                  <code class="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                    {{ perm.name }}
                  </code>
                </span>
                <span
                  v-if="perm.description"
                  class="mt-0.5 block text-xs font-medium text-slate-500 dark:text-slate-400"
                >
                  {{ perm.description }}
                </span>
              </span>
            </label>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>
