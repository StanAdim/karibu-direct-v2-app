<script setup lang="ts">
import type { CatalogPermission } from '~/types'
import { unwrapList } from '~/utils/unwrapApiResource'
import RolePermissionsPicker from '~/components/admin/RolePermissionsPicker.vue'

definePageMeta({
  layout: 'admin',
  middleware: 'admin'
})

const exportContext = {
  dataset: 'roles',
  relatedDatasets: ['permissions', 'role_permissions', 'user_roles'],
  title: 'Export roles and permissions',
  name: `Roles and permissions ${new Date().toISOString().slice(0, 10)}`
}

const api = useApi()
const notifications = useNotifications()
const adminHeaderSearch = useState<string>('adminHeaderSearch', () => '')
const { confirm, isOpen, options, handleConfirm, handleCancel } = useConfirmDialog()

interface RolePermissionTag {
  id: string
  name: string
  description?: string | null
}

interface RoleRow {
  id: string
  name: string
  description?: string | null
  permissions: RolePermissionTag[]
  users_count: number
}

type PaginationState = {
  total: number
  page: number
  per_page: number
  last_page: number
}

const roles = ref<RoleRow[]>([])
const rolesLoading = ref(false)
const catalogPermissions = ref<CatalogPermission[]>([])
const catalogLoading = ref(false)

const pagination = ref<PaginationState>({
  total: 0,
  page: 1,
  per_page: 10,
  last_page: 1
})

const searchQuery = ref('')

function safeString(v: unknown): string {
  return v == null ? '' : String(v)
}

function safeNumber(v: unknown): number {
  const n = typeof v === 'number' ? v : Number(v)
  return Number.isFinite(n) ? n : 0
}

function normalizePermission(row: unknown): RolePermissionTag | null {
  if (typeof row === 'string' && row.trim()) {
    return { id: row, name: row }
  }
  if (!row || typeof row !== 'object') return null
  const o = row as Record<string, unknown>
  const id = o.id != null ? String(o.id) : ''
  const name = o.name != null ? String(o.name) : ''
  if (!id && !name) return null
  return {
    id: id || name,
    name: name || id,
    description: o.description == null ? null : safeString(o.description) || null
  }
}

function normalizeRole(row: unknown): RoleRow | null {
  if (!row || typeof row !== 'object') return null
  const o = row as Record<string, unknown>

  const idRaw = o.id ?? o.role_id ?? o.uuid
  const nameRaw = o.name ?? o.title ?? o.label
  const id = idRaw != null ? String(idRaw) : ''
  const name = nameRaw != null ? String(nameRaw) : ''
  if (!id || !name) return null

  const perms = o.permissions ?? o.permissions_list
  const permissions = Array.isArray(perms)
    ? perms.map(normalizePermission).filter((p): p is RolePermissionTag => p != null)
    : []

  const descriptionRaw = o.description ?? o.details ?? o.summary
  const description = descriptionRaw == null ? null : safeString(descriptionRaw) || null
  const users_count = safeNumber(o.users_count ?? o.user_count ?? o.members_count)

  return { id, name, description, permissions, users_count }
}

function paginationFromMeta(meta: unknown, itemCount: number): Pick<PaginationState, 'total' | 'page' | 'last_page'> {
  const m = (meta && typeof meta === 'object') ? meta as Record<string, unknown> : {}
  const nested = (m.pagination && typeof m.pagination === 'object')
    ? m.pagination as Record<string, unknown>
    : m
  const total = safeNumber(nested.total ?? m.total) || itemCount
  const page = safeNumber(nested.page ?? m.page) || 1
  const last = safeNumber(nested.total_pages ?? nested.last_page ?? m.last_page) || 1
  return { total, page, last_page: last }
}

function formatCompactCount(n: number): string {
  const safe = Math.max(0, Math.floor(n))
  return safe < 10 ? `0${safe}` : String(safe)
}

function roleInitials(name: string): string {
  const words = name.split(/\s+/).filter(Boolean)
  const letters = words.slice(0, 2).map(w => w[0]?.toUpperCase()).filter(Boolean)
  const out = letters.join('')
  return out || name.slice(0, 2).toUpperCase()
}

function prettifyPermission(p: string): string {
  const action = p.includes('.') ? p.split('.').slice(1).join(' ') : p
  const cleaned = action.replace(/[_-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').trim()
  if (!cleaned) return p
  return cleaned
    .split(/\s+/)
    .filter(Boolean)
    .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ')
}

function permissionGroupKey(name: string): string {
  return name.split('.')[0]?.trim().toLowerCase() || 'other'
}

function getPermissionTags(r: RoleRow): string[] {
  const perms = r.permissions.map(p => p.name).filter(Boolean)
  if (perms.length === 0) return []
  const first = perms.slice(0, 3).map(prettifyPermission)
  const remaining = perms.length - first.length
  if (remaining > 0) first.push(`+${remaining} more`)
  return first
}

const paginationFrom = computed(() => {
  const total = pagination.value.total
  if (total === 0) return 0
  return (pagination.value.page - 1) * pagination.value.per_page + 1
})

const paginationTo = computed(() => {
  const { page, per_page, total } = pagination.value
  return Math.min(page * per_page, total)
})

async function loadRoles() {
  rolesLoading.value = true
  try {
    const res = await api.get<unknown>('/roles/', {
      suppressErrorToast: true,
      params: {
        page: pagination.value.page,
        per_page: pagination.value.per_page,
        ...(searchQuery.value ? { search: searchQuery.value } : {})
      }
    })

    const unwrapped = unwrapList<unknown>(res)
    const items = unwrapped.data.map(normalizeRole).filter((r): r is RoleRow => r != null)
    const pageMeta = paginationFromMeta(unwrapped.meta, items.length)
    roles.value = items
    pagination.value.total = pageMeta.total
    pagination.value.page = pageMeta.page
    pagination.value.last_page = pageMeta.last_page
  }
  catch {
    roles.value = []
    pagination.value.total = 0
    pagination.value.page = 1
    pagination.value.last_page = 1
  }
  finally {
    rolesLoading.value = false
  }
}

async function loadCatalogPermissions() {
  catalogLoading.value = true
  try {
    const res = await api.get<unknown>('/permissions/', {
      suppressErrorToast: true,
      params: { page: 1, per_page: 100 }
    })
    const unwrapped = unwrapList<unknown>(res)
    catalogPermissions.value = unwrapped.data
      .map(normalizePermission)
      .filter((p): p is CatalogPermission => p != null && Boolean(p.id) && Boolean(p.name))
  }
  catch {
    catalogPermissions.value = []
    notifications.error({
      title: 'Could not load permissions',
      description: 'Role details can still be edited. Refresh to try loading the catalog again.'
    })
  }
  finally {
    catalogLoading.value = false
  }
}

function moveToPage(p: number) {
  pagination.value.page = p
  loadRoles()
}

watch(
  adminHeaderSearch,
  useDebounceFn((q) => {
    if (searchQuery.value === q) return
    searchQuery.value = q
    pagination.value.page = 1
    loadRoles()
  }, 350)
)

watch(searchQuery, (q) => {
  if (adminHeaderSearch.value !== q) adminHeaderSearch.value = q
})

const roleModalOpen = ref(false)
type RoleModalMode = 'create' | 'edit'
const roleModalMode = ref<RoleModalMode>('create')
const roleModalLoading = ref(false)
const permissionsFocus = ref(false)

const roleForm = reactive({
  name: '',
  description: '',
  permissionIds: [] as string[]
})

const roleForEdit = ref<RoleRow | null>(null)

function resetRoleForm() {
  roleForm.name = ''
  roleForm.description = ''
  roleForm.permissionIds = []
  roleForEdit.value = null
  permissionsFocus.value = false
}

function openCreateRole() {
  roleModalMode.value = 'create'
  resetRoleForm()
  roleModalOpen.value = true
}

function openEditRole(r: RoleRow, focusPermissions = false) {
  roleModalMode.value = 'edit'
  roleForEdit.value = r
  roleForm.name = r.name
  roleForm.description = safeString(r.description)
  roleForm.permissionIds = r.permissions.map(p => p.id)
  permissionsFocus.value = focusPermissions
  roleModalOpen.value = true
}

async function submitRole() {
  const name = roleForm.name.trim()
  if (!name) {
    notifications.error({ title: 'Role name is required' })
    return
  }

  roleModalLoading.value = true
  try {
    const payload = {
      name,
      description: roleForm.description.trim() || undefined,
      permission_ids: roleForm.permissionIds
    }

    if (roleModalMode.value === 'create') {
      await api.post('/roles/', payload, { suppressErrorToast: false })
      notifications.success({ title: 'Role created', description: `${roleForm.permissionIds.length} permission(s) assigned.` })
    }
    else if (roleModalMode.value === 'edit' && roleForEdit.value) {
      await api.put(`/roles/${roleForEdit.value.id}`, payload, { suppressErrorToast: false })
      notifications.success({ title: 'Role updated' })
    }

    roleModalOpen.value = false
    resetRoleForm()
    await loadRoles()
  }
  catch {
    notifications.error({ title: 'Could not save role' })
  }
  finally {
    roleModalLoading.value = false
  }
}

const deleteLoading = ref(false)
const roleToDelete = ref<RoleRow | null>(null)

async function handleDeleteRole(r: RoleRow) {
  roleToDelete.value = r

  const ok = await confirm({
    title: 'Delete Role',
    message: `Are you sure you want to delete "${r.name}"? Users with this role will lose its permissions.`,
    confirmText: 'Delete',
    variant: 'danger'
  })

  if (!ok || !roleToDelete.value) return
  deleteLoading.value = true
  try {
    await api.delete(`/roles/${roleToDelete.value.id}`, { suppressErrorToast: false })
    notifications.success({ title: 'Role deleted' })
    await loadRoles()
  }
  catch {
    notifications.error({ title: 'Delete failed' })
  }
  finally {
    deleteLoading.value = false
    roleToDelete.value = null
  }
}

const stats = computed(() => {
  const totalRoles = pagination.value.total || roles.value.length
  const catalog = catalogPermissions.value.length
  const assigned = roles.value.reduce((sum, r) => sum + r.permissions.length, 0)
  return { totalRoles, catalog, assigned }
})

const permissionCatalogGroups = computed(() => {
  const buckets = new Map<string, { name: string; assignedTo: string[] }[]>()
  for (const perm of catalogPermissions.value) {
    const key = permissionGroupKey(perm.name)
    const assignedTo = roles.value
      .filter(r => r.permissions.some(p => p.id === perm.id || p.name === perm.name))
      .map(r => r.name)
    const list = buckets.get(key) ?? []
    list.push({ name: perm.name, assignedTo })
    buckets.set(key, list)
  }
  return Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, items]) => ({
      key,
      label: key.charAt(0).toUpperCase() + key.slice(1),
      items: items.sort((a, b) => a.name.localeCompare(b.name))
    }))
})

function helpInfo() {
  notifications.info({
    title: 'Role management',
    description: 'Create or edit a role and tick the permissions it should grant. Group checkboxes select an entire resource.'
  })
}

onMounted(() => {
  if (adminHeaderSearch.value) {
    searchQuery.value = adminHeaderSearch.value
  }
  loadRoles()
  loadCatalogPermissions()
})
</script>

<template>
  <div class="space-y-5 pb-6">
    <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 class="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
          Role Management
        </h1>
        <p class="mt-1 max-w-xl text-sm font-medium text-slate-600 dark:text-slate-400">
          Define access levels and assign permissions with checkboxes.
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <ExportButton :context="exportContext" />
        <button
          type="button"
          class="inline-flex items-center gap-2 rounded-xl bg-primary-500 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-primary-500/25 transition hover:bg-primary-600 active:scale-95"
          @click="openCreateRole"
        >
          <AppLucideIcon name="add_circle" class="text-lg" />
          Create New Role
        </button>
      </div>
    </div>

    <section class="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <div class="rounded-2xl border border-primary-500/10 bg-white p-4 shadow-sm dark:bg-slate-900">
        <div class="flex items-start justify-between gap-4">
          <div>
            <p class="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">
              Total Roles
            </p>
            <p class="mt-1 text-3xl font-black text-slate-900 dark:text-white">
              {{ formatCompactCount(stats.totalRoles) }}
            </p>
          </div>
          <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-500/10 text-primary-600">
            <AppLucideIcon name="i-lucide-shield" :size="22" class="text-primary-600" />
          </div>
        </div>
      </div>

      <div class="rounded-2xl border border-tertiary/20 bg-white p-4 shadow-sm dark:bg-slate-900">
        <div class="flex items-start justify-between gap-4">
          <div>
            <p class="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">
              Permission Catalog
            </p>
            <p class="mt-1 text-3xl font-black text-slate-900 dark:text-white">
              {{ formatCompactCount(stats.catalog) }}
            </p>
          </div>
          <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-tertiary/10 text-tertiary">
            <AppLucideIcon name="i-lucide-lock" :size="22" class="text-tertiary" />
          </div>
        </div>
      </div>

      <div class="rounded-2xl border border-secondary/20 bg-white p-4 shadow-sm dark:bg-slate-900">
        <div class="flex items-start justify-between gap-4">
          <div>
            <p class="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">
              Assignments (this page)
            </p>
            <p class="mt-1 text-3xl font-black text-slate-900 dark:text-white">
              {{ formatCompactCount(stats.assigned) }}
            </p>
          </div>
          <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary/10 text-secondary">
            <AppLucideIcon name="i-lucide-badge-check" :size="22" class="text-secondary" />
          </div>
        </div>
      </div>
    </section>

    <section class="overflow-hidden rounded-2xl bg-white shadow-sm dark:bg-slate-900">
      <div class="flex items-center justify-between gap-3 border-b border-slate-200/60 bg-white/60 px-4 py-3">
        <h2 class="flex items-center gap-3 text-lg font-extrabold text-slate-900 dark:text-white">
          <span class="h-2 w-2 rounded-full bg-primary-500" />
          Access Control List
        </h2>
      </div>

      <div class="overflow-x-auto">
        <table class="min-w-[980px] w-full border-collapse text-left">
          <thead>
            <tr class="border-y border-slate-200/70 bg-slate-50/60 text-left dark:border-slate-800">
              <th class="px-4 py-2.5 text-[11px] font-black uppercase tracking-widest text-slate-500">
                Role &amp; Description
              </th>
              <th class="px-4 py-2.5 text-center text-[11px] font-black uppercase tracking-widest text-slate-500">
                Users
              </th>
              <th class="px-4 py-2.5 text-[11px] font-black uppercase tracking-widest text-slate-500">
                Permissions
              </th>
              <th class="px-4 py-2.5 text-right text-[11px] font-black uppercase tracking-widest text-slate-500">
                Action
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200/60 dark:divide-slate-800">
            <tr v-if="rolesLoading">
              <td colspan="4" class="px-8 py-16">
                <div class="flex flex-col items-center justify-center gap-3">
                  <div
                    class="h-10 w-10 animate-spin rounded-full border-2 border-primary-500 border-t-transparent"
                    role="status"
                    aria-label="Loading"
                  />
                  <p class="text-sm font-medium text-slate-500">Loading roles…</p>
                </div>
              </td>
            </tr>

            <tr v-else-if="roles.length === 0">
              <td colspan="4" class="px-8 py-16">
                <div class="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-4 py-8 text-center dark:border-slate-700 dark:bg-slate-800/30">
                  <AppLucideIcon name="admin_panel_settings" class="text-5xl text-slate-400" />
                  <p class="mt-3 font-bold text-slate-900 dark:text-white">No roles found</p>
                  <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">Create a role and assign permissions with checkboxes.</p>
                </div>
              </td>
            </tr>

            <tr
              v-for="r in roles"
              v-else
              :key="r.id"
              class="group transition-colors hover:bg-primary/[0.02]"
            >
              <td class="px-4 py-3 align-middle">
                <div class="flex items-center gap-4">
                  <div
                    class="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 font-bold text-slate-600 transition group-hover:bg-primary group-hover:text-white"
                  >
                    {{ roleInitials(r.name) }}
                  </div>
                  <div class="min-w-0">
                    <p class="font-bold text-slate-900 dark:text-white">
                      {{ r.name }}
                    </p>
                    <p class="max-w-[320px] truncate text-xs text-slate-500 dark:text-slate-400">
                      {{ safeString(r.description) || '—' }}
                    </p>
                  </div>
                </div>
              </td>

              <td class="px-4 py-3 text-center align-middle">
                <span class="inline-flex items-center justify-center rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-primary-700 dark:bg-slate-800 dark:text-primary-300">
                  {{ formatCompactCount(r.users_count) }}
                </span>
              </td>

              <td class="px-4 py-3 align-middle">
                <div class="flex max-w-[420px] flex-wrap items-center gap-1.5">
                  <button
                    v-if="r.permissions.length === 0"
                    type="button"
                    class="inline-flex items-center rounded-md border border-dashed border-slate-300 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-500 transition hover:border-primary-400 hover:text-primary-600"
                    @click="openEditRole(r, true)"
                  >
                    Assign permissions
                  </button>
                  <template v-else>
                    <span
                      v-for="tag in getPermissionTags(r)"
                      :key="tag"
                      class="inline-flex items-center rounded-md bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary-700 dark:bg-primary-950/40 dark:text-primary-300"
                    >
                      {{ tag }}
                    </span>
                    <button
                      type="button"
                      class="text-[10px] font-bold uppercase tracking-wide text-primary-600 hover:underline"
                      @click="openEditRole(r, true)"
                    >
                      Manage
                    </button>
                  </template>
                </div>
              </td>

              <td class="px-4 py-3 text-right align-middle">
                <TableRowActions
                  :actions="[
                    { label: 'Edit', icon: 'edit', onSelect: () => openEditRole(r) },
                    { label: 'Permissions', icon: 'shield', onSelect: () => openEditRole(r, true) },
                    {
                      label: 'Delete',
                      icon: 'delete',
                      danger: true,
                      disabled: deleteLoading && roleToDelete?.id === r.id,
                      onSelect: () => handleDeleteRole(r)
                    }
                  ]"
                />
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="flex flex-col gap-4 border-t border-slate-200/70 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <p class="text-xs font-medium text-slate-600">
          Showing {{ paginationFrom }}-{{ paginationTo }} of {{ pagination.total }} roles
        </p>
        <div class="flex gap-2">
          <button
            type="button"
            class="rounded-lg bg-white px-4 py-2 text-xs font-bold shadow-sm disabled:cursor-not-allowed disabled:opacity-50 dark:bg-slate-800"
            :disabled="pagination.page <= 1"
            @click="moveToPage(pagination.page - 1)"
          >
            Previous
          </button>
          <button
            type="button"
            class="rounded-lg bg-white px-4 py-2 text-xs font-bold shadow-sm transition hover:bg-primary-500 hover:text-white disabled:cursor-not-allowed disabled:opacity-50 dark:bg-slate-800"
            :disabled="pagination.page >= pagination.last_page"
            @click="moveToPage(pagination.page + 1)"
          >
            Next
          </button>
        </div>
      </div>
    </section>

    <section class="mt-2">
      <h2 class="mb-2 flex items-center gap-3 text-2xl font-extrabold text-slate-900 dark:text-white">
        <AppLucideIcon name="security_update_good" class="text-primary-500" />
        Permissions catalog
      </h2>
      <p class="mb-6 max-w-2xl text-sm font-medium text-slate-600 dark:text-slate-400">
        Live view of which roles on this page currently hold each permission. Use Manage on a role to change assignments.
      </p>

      <div
        v-if="catalogLoading && catalogPermissions.length === 0"
        class="rounded-2xl border border-dashed border-slate-200 py-8 text-center text-sm font-medium text-slate-500 dark:border-slate-700"
      >
        Loading catalog…
      </div>
      <div
        v-else
        class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
      >
        <div
          v-for="group in permissionCatalogGroups"
          :key="group.key"
          class="rounded-2xl border border-white/50 bg-white/70 p-4 dark:border-slate-800 dark:bg-slate-800/40"
        >
          <h4 class="mb-4 font-bold capitalize text-slate-900 dark:text-white">
            {{ group.label }}
          </h4>
          <ul class="space-y-3">
            <li
              v-for="item in group.items"
              :key="item.name"
              class="text-xs"
            >
              <div class="flex items-start justify-between gap-2">
                <span class="font-semibold text-slate-700 dark:text-slate-200">
                  {{ prettifyPermission(item.name) }}
                </span>
                <span class="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500 dark:bg-slate-900">
                  {{ item.assignedTo.length }}
                </span>
              </div>
              <p v-if="item.assignedTo.length" class="mt-1 text-[11px] font-medium text-slate-500">
                {{ item.assignedTo.join(', ') }}
              </p>
              <p v-else class="mt-1 text-[11px] font-medium text-slate-400">
                Not assigned on this page
              </p>
            </li>
          </ul>
        </div>
      </div>
    </section>

    <button
      type="button"
      class="fixed bottom-5 right-5 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-slate-900 text-white shadow-2xl transition hover:scale-110 active:scale-95"
      title="Help"
      @click="helpInfo"
    >
      <AppLucideIcon name="help_outline" class="text-2xl" />
    </button>

    <ConfirmModal
      :open="isOpen"
      :title="options?.title || ''"
      :message="options?.message || ''"
      :confirm-text="options?.confirmText"
      :variant="options?.variant"
      :loading="deleteLoading"
      @update:open="handleCancel"
      @confirm="handleConfirm"
      @cancel="handleCancel"
    />

    <AppModal
      v-model="roleModalOpen"
      max-width="4xl"
      align="top"
    >
      <div class="space-y-4">
        <div class="flex items-start justify-between gap-4 pr-8">
          <div>
            <h2 class="text-xl font-extrabold text-slate-900 dark:text-white">
              {{ roleModalMode === 'create' ? 'Create New Role' : 'Edit Role' }}
            </h2>
            <p class="mt-1 text-sm font-medium text-slate-600 dark:text-slate-400">
              {{ roleModalMode === 'create' ? 'Name the role and tick the permissions it should grant.' : 'Update details and the permission set for this role.' }}
            </p>
          </div>
          <AppLucideIcon name="admin_panel_settings" class="text-slate-400" />
        </div>

        <form class="space-y-4" @submit.prevent="submitRole">
          <div class="grid gap-4 sm:grid-cols-2">
            <div class="sm:col-span-1">
              <label class="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-500">
                Role name
              </label>
              <input
                v-model="roleForm.name"
                type="text"
                class="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-900 shadow-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-400/30 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                placeholder="e.g. Support Lead"
              >
            </div>
            <div class="sm:col-span-1">
              <label class="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-500">
                Description
              </label>
              <input
                v-model="roleForm.description"
                type="text"
                class="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-900 shadow-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-400/30 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                placeholder="Who this role is for…"
              >
            </div>
          </div>

          <div
            class="rounded-2xl border border-slate-200 p-4 dark:border-slate-800"
            :class="permissionsFocus ? 'ring-2 ring-primary-400/40' : ''"
          >
            <RolePermissionsPicker
              v-model="roleForm.permissionIds"
              :permissions="catalogPermissions"
              :loading="catalogLoading"
            />
          </div>

          <div class="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center sm:justify-end">
            <button
              type="button"
              class="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-bold text-slate-700 shadow-sm transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              :disabled="roleModalLoading"
              @click="roleModalOpen = false"
            >
              Cancel
            </button>
            <button
              type="submit"
              class="rounded-xl bg-primary-500 px-6 py-2.5 text-sm font-bold text-white shadow-lg shadow-primary-500/25 transition hover:bg-primary-600 disabled:cursor-not-allowed disabled:opacity-50"
              :disabled="roleModalLoading"
            >
              {{ roleModalLoading ? 'Saving…' : roleModalMode === 'create' ? 'Create Role' : 'Save Changes' }}
            </button>
          </div>
        </form>
      </div>
    </AppModal>
  </div>
</template>
