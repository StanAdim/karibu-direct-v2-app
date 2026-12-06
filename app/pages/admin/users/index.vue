<script setup lang="ts">
import type { User, UserDirectoryStats, UserRole, UserStatus } from '~/types'
import { getFullName } from '~/types'
import AppButton from '~/components/ui/AppButton.vue'

definePageMeta({
  layout: 'admin',
  middleware: 'admin'
})

const usersStore = useUsersStore()
const { confirm, isOpen, options, handleConfirm, handleCancel } = useConfirmDialog()
const notifications = useNotifications()
const adminHeaderSearch = useState<string>('adminHeaderSearch', () => '')

const searchQuery = ref('')
const selectedRole = ref<UserRole | ''>('')
const selectedStatus = ref<UserStatus | ''>('')
const actionLoading = ref(false)
const userToDelete = ref<User | null>(null)
const userFormOpen = ref(false)
const userFormMode = ref<'create' | 'edit'>('create')
const userForForm = ref<User | null>(null)
const chartRange = ref<30 | 90>(30)
const chartRangeOptions = [
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' }
]
const chartRangeModel = computed({
  get: () => String(chartRange.value),
  set: (value: string | null) => {
    chartRange.value = value === '90' ? 90 : 30
  }
})

const emptyStats = (): UserDirectoryStats => ({
  total: 0,
  active: 0,
  pending: 0,
  inactive: 0,
  suspended: 0,
  organizer_count: 0,
  attendee_count: 0,
  admin_count: 0,
  registrations_per_day: []
})

const directoryStats = ref<UserDirectoryStats>(emptyStats())
const statsLoading = ref(false)

const velocityHeights = computed(() =>
  directoryStats.value.registrations_per_day.map(d => d.count)
)
const velocityMax = computed(() => Math.max(1, ...velocityHeights.value, 1))

async function loadDirectoryStats() {
  statsLoading.value = true
  try {
    directoryStats.value = await usersStore.fetchDirectoryStats(chartRange.value)
  }
  catch {
    directoryStats.value = emptyStats()
  }
  finally {
    statsLoading.value = false
  }
}

const organizerSharePercent = computed(() => {
  const o = directoryStats.value.organizer_count
  const a = directoryStats.value.attendee_count
  const sum = o + a
  if (sum === 0) return 0
  return Math.round((o / sum) * 1000) / 10
})

const ratioLabel = computed(() => {
  const o = directoryStats.value.organizer_count
  const a = directoryStats.value.attendee_count
  if (o <= 0) return a > 0 ? `0:${a}` : '—'
  const r = Math.max(1, Math.round(a / o))
  return `1:${r}`
})

async function loadUsers() {
  await usersStore.fetchUsers({
    role: selectedRole.value || undefined,
    status: selectedStatus.value || undefined,
    search: searchQuery.value || undefined
  })
}

function onRoleSelect(role: UserRole | '') {
  selectedRole.value = role
  usersStore.setPage(1)
  loadUsers()
}

function onStatusChange(s: UserStatus | '') {
  selectedStatus.value = s
  usersStore.setPage(1)
  loadUsers()
}

function onPageChange(page: number) {
  usersStore.setPage(page)
  loadUsers()
}

async function handleDeleteUser(user: User) {
  userToDelete.value = user
  const confirmed = await confirm({
    title: 'Delete User',
    message: `Are you sure you want to delete ${getFullName(user)}? This action cannot be undone.`,
    confirmText: 'Delete',
    variant: 'danger'
  })

  if (confirmed && userToDelete.value) {
    actionLoading.value = true
    try {
      await usersStore.deleteUser(userToDelete.value.id)
      notifications.success({ title: 'User removed', description: `${getFullName(user)} was deleted.` })
      await Promise.all([loadUsers(), loadDirectoryStats()])
    }
    catch {
      notifications.error({ title: 'Delete failed' })
    }
    finally {
      actionLoading.value = false
      userToDelete.value = null
    }
  }
}

async function runUserAction(
  user: User,
  title: string,
  work: () => Promise<unknown>,
  confirmOpts?: { title: string, message: string, confirmText: string, variant?: 'danger' | 'warning' | 'info' }
) {
  if (confirmOpts) {
    const ok = await confirm({
      title: confirmOpts.title,
      message: confirmOpts.message,
      confirmText: confirmOpts.confirmText,
      variant: confirmOpts.variant
    })
    if (!ok) return
  }
  actionLoading.value = true
  try {
    await work()
    notifications.success({ title, description: getFullName(user) })
    await Promise.all([loadUsers(), loadDirectoryStats()])
  }
  catch {
    notifications.error({ title: 'Action failed', description: `Could not update ${getFullName(user)}.` })
  }
  finally {
    actionLoading.value = false
  }
}

function handleActivateUser(user: User) {
  const restoring = user.status === 'suspended'
  return runUserAction(
    user,
    restoring ? 'Account restored' : 'User activated',
    () => usersStore.activateUser(user.id),
    restoring
      ? {
          title: 'Restore account',
          message: `Restore ${getFullName(user)} and allow them to sign in again?`,
          confirmText: 'Restore'
        }
      : undefined
  )
}

function handleDeactivateUser(user: User) {
  return runUserAction(
    user,
    'User deactivated',
    () => usersStore.deactivateUser(user.id),
    {
      title: 'Deactivate user',
      message: `Deactivate ${getFullName(user)}? They will not be able to sign in until activated.`,
      confirmText: 'Deactivate',
      variant: 'danger'
    }
  )
}

function handleSuspendUser(user: User) {
  return runUserAction(
    user,
    'User suspended',
    () => usersStore.suspendUser(user.id),
    {
      title: 'Suspend user',
      message: `Suspend ${getFullName(user)}? This blocks access until the account is restored.`,
      confirmText: 'Suspend',
      variant: 'danger'
    }
  )
}

function handleVerifyUser(user: User) {
  return runUserAction(
    user,
    'User marked verified',
    () => usersStore.verifyUser(user.id)
  )
}

function openCreateUser() {
  userFormMode.value = 'create'
  userForForm.value = null
  userFormOpen.value = true
}

function openEditUser(user: User) {
  userFormMode.value = 'edit'
  userForForm.value = user
  userFormOpen.value = true
}

async function onUserFormSaved() {
  await Promise.all([loadUsers(), loadDirectoryStats()])
}

function goToPendingReviews() {
  selectedRole.value = ''
  selectedStatus.value = 'pending'
  usersStore.setPage(1)
  loadUsers()
}

async function onDirectoryRefresh() {
  await Promise.all([loadUsers(), loadDirectoryStats()])
}

watch(adminHeaderSearch, useDebounceFn((q) => {
  if (searchQuery.value === q) return
  searchQuery.value = q
  usersStore.setPage(1)
  loadUsers()
}, 350))

watch(searchQuery, (q) => {
  if (adminHeaderSearch.value !== q) {
    adminHeaderSearch.value = q
  }
})

watch(chartRange, () => {
  void loadDirectoryStats()
})

onMounted(() => {
  loadDirectoryStats()
  if (adminHeaderSearch.value) {
    searchQuery.value = adminHeaderSearch.value
  }
  loadUsers()
})
</script>

<template>
  <div class="space-y-4 pb-4">
    <div class="grid gap-4 sm:grid-cols-3">
      <AdminStatCard
        label="Total users"
        :value="directoryStats.total"
        :loading="statsLoading"
        icon="i-lucide-users"
        :hint="`${directoryStats.admin_count} admins on the platform`"
      />
      <AdminStatCard
        label="Active accounts"
        :value="directoryStats.active"
        :loading="statsLoading"
        icon="i-lucide-user-check"
        icon-wrap="bg-emerald-100 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400"
        :hint="`${directoryStats.inactive + directoryStats.suspended} inactive or suspended`"
        hint-icon="i-lucide-activity"
      />
      <AdminStatCard
        label="Pending verification"
        :value="directoryStats.pending"
        :loading="statsLoading"
        icon="i-lucide-user-round-cog"
        icon-wrap="bg-amber-100 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400"
        hint="Filter the directory to pending accounts"
        clickable
        @click="goToPendingReviews"
      />
    </div>

    <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
          User directory
        </h1>
        <p class="mt-1 max-w-2xl text-sm font-medium text-slate-500 dark:text-slate-400">
          Manage attendees, organizers, and admins across every tenant.
        </p>
      </div>
      <AppButton
        icon="i-lucide-plus"
        type="button"
        @click="openCreateUser"
      >
        Add user
      </AppButton>
    </div>

    <AdminUsersTable
      :users="usersStore.users"
      :loading="usersStore.loading"
      :pagination="usersStore.pagination"
      :active-role="selectedRole"
      :selected-status="selectedStatus"
      @role-select="onRoleSelect"
      @status-change="onStatusChange"
      @page-change="onPageChange"
      @delete="handleDeleteUser"
      @edit="openEditUser"
      @activate="handleActivateUser"
      @deactivate="handleDeactivateUser"
      @suspend="handleSuspendUser"
      @verify="handleVerifyUser"
      @directory-refresh="onDirectoryRefresh"
    />

    <div class="grid gap-4 lg:grid-cols-5">
      <div class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:col-span-3">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <h2 class="text-lg font-bold text-slate-900 dark:text-white">
            Registration velocity
          </h2>
          <AppSingleSelect
            v-model="chartRangeModel"
            class="min-w-[9rem]"
            hide-label
            label="Range"
            :options="chartRangeOptions"
            :show-selected-chip="false"
          />
        </div>
        <p class="mt-1 text-xs font-medium text-slate-500">
          New accounts created per day
        </p>
        <div class="mt-6 h-48 w-full">
          <p
            v-if="!statsLoading && velocityHeights.length === 0"
            class="flex h-full items-center justify-center text-sm text-slate-500"
          >
            No registrations in this window.
          </p>
          <svg
            v-else
            class="h-full w-full text-primary-300 dark:text-primary-800"
            preserveAspectRatio="none"
            :viewBox="`0 0 ${Math.max(velocityHeights.length, 1) * 10} 120`"
          >
            <rect
              v-for="(h, i) in velocityHeights"
              :key="i"
              :x="2 + i * 10"
              :y="110 - (h / velocityMax) * 100"
              width="6"
              :height="Math.max(2, (h / velocityMax) * 100)"
              :class="i === velocityHeights.length - 1 ? 'fill-primary-500 dark:fill-primary-400' : 'fill-current'"
              rx="2"
            />
          </svg>
        </div>
      </div>
      <div class="rounded-2xl bg-primary-600 p-4 text-white shadow-lg shadow-primary-600/25 dark:bg-primary-700 lg:col-span-2">
        <h2 class="text-lg font-bold">
          Organizer-to-attendee ratio
        </h2>
        <p class="mt-1 text-sm font-medium text-white/85">
          {{ directoryStats.organizer_count.toLocaleString() }} organizers ·
          {{ directoryStats.attendee_count.toLocaleString() }} attendees
          <span v-if="ratioLabel !== '—'"> ({{ ratioLabel }})</span>
        </p>
        <div class="mt-6">
          <div class="flex items-center justify-between text-xs font-bold uppercase tracking-wide text-white/80">
            <span>Organizers</span>
            <span>{{ organizerSharePercent }}%</span>
          </div>
          <div class="mt-2 h-2.5 overflow-hidden rounded-full bg-white/20">
            <div
              class="h-full rounded-full bg-white transition-all duration-500"
              :style="{ width: `${Math.min(100, organizerSharePercent)}%` }"
            />
          </div>
        </div>
      </div>
    </div>

    <AdminUserFormModal
      v-model="userFormOpen"
      :mode="userFormMode"
      :user="userForForm"
      @saved="onUserFormSaved"
    />

    <ConfirmModal
      :open="isOpen"
      :title="options?.title || ''"
      :message="options?.message || ''"
      :confirm-text="options?.confirmText"
      :variant="options?.variant"
      :loading="actionLoading"
      @update:open="handleCancel"
      @confirm="handleConfirm"
      @cancel="handleCancel"
    />
  </div>
</template>
