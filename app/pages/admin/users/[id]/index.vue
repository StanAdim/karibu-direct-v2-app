<script setup lang="ts">
import { getFullName } from '~/types'
import AppButton from '~/components/ui/AppButton.vue'
import UserActivityLogPageContent from '~/components/profile/UserActivityLogPageContent.vue'

definePageMeta({
  layout: 'admin',
  middleware: 'admin'
})

const route = useRoute()
const router = useRouter()
const usersStore = useUsersStore()
const notifications = useNotifications()
const { confirm, isOpen, options, handleConfirm, handleCancel } = useConfirmDialog()

const userId = computed(() => String(route.params.id || ''))
const actionLoading = ref(false)
const editOpen = ref(false)

const user = computed(() => {
  const u = usersStore.currentUser
  return u && u.id === userId.value ? u : null
})

async function load() {
  if (!userId.value) return
  await usersStore.fetchUser(userId.value)
}

onMounted(() => {
  void load()
})

watch(userId, () => {
  void load()
})

onBeforeUnmount(() => {
  usersStore.clearCurrentUser()
})

async function toggleActive() {
  if (!user.value) return
  const nextIsActivate = user.value.status !== 'active'
  const restoring = user.value.status === 'suspended'
  if (!nextIsActivate) {
    const ok = await confirm({
      title: 'Deactivate user',
      message: `Deactivate ${getFullName(user.value)}? They will not be able to sign in until activated.`,
      confirmText: 'Deactivate',
      variant: 'danger'
    })
    if (!ok) return
  }
  actionLoading.value = true
  try {
    if (nextIsActivate) {
      await usersStore.activateUser(user.value.id)
      notifications.success({
        title: restoring ? 'Account restored' : 'User activated'
      })
    }
    else {
      await usersStore.deactivateUser(user.value.id)
      notifications.success({ title: 'User deactivated' })
    }
    await load()
  }
  catch {
    notifications.error({ title: 'Could not update account status' })
  }
  finally {
    actionLoading.value = false
  }
}

async function suspendUser() {
  if (!user.value) return
  const ok = await confirm({
    title: 'Suspend user',
    message: `Suspend ${getFullName(user.value)}? This blocks access until the account is restored.`,
    confirmText: 'Suspend',
    variant: 'danger'
  })
  if (!ok) return
  actionLoading.value = true
  try {
    await usersStore.suspendUser(user.value.id)
    notifications.success({ title: 'User suspended' })
    await load()
  }
  catch {
    notifications.error({ title: 'Could not suspend user' })
  }
  finally {
    actionLoading.value = false
  }
}

async function verifyUser() {
  if (!user.value) return
  actionLoading.value = true
  try {
    await usersStore.verifyUser(user.value.id)
    notifications.success({ title: 'User marked verified' })
    await load()
  }
  catch {
    notifications.error({ title: 'Could not verify user' })
  }
  finally {
    actionLoading.value = false
  }
}

async function removeUser() {
  if (!user.value) return
  const ok = await confirm({
    title: 'Delete user',
    message: `Delete ${getFullName(user.value)}? This cannot be undone.`,
    confirmText: 'Delete',
    variant: 'danger'
  })
  if (!ok) return
  actionLoading.value = true
  try {
    await usersStore.deleteUser(user.value.id)
    notifications.success({ title: 'User deleted' })
    await router.push('/admin/users')
  }
  finally {
    actionLoading.value = false
  }
}
</script>

<template>
  <div class="mx-auto max-w-5xl space-y-4">
    <div class="flex flex-wrap items-center gap-3">
      <AppButton
        color="neutral"
        size="sm"
        type="button"
        @click="router.push('/admin/users')"
      >
        Back to directory
      </AppButton>
    </div>

    <div
      v-if="usersStore.loading && !user"
      class="flex justify-center rounded-2xl border border-slate-200 bg-white p-12 dark:border-slate-800 dark:bg-slate-900"
    >
      <span class="size-10 animate-spin rounded-full border-2 border-primary-500 border-t-transparent" />
    </div>

    <EmptyState
      v-else-if="!user"
      icon="i-lucide-user-x"
      title="User not found"
      description="This account may have been deleted or you do not have access."
    />

    <template v-else>
      <div class="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div class="flex items-center gap-4">
          <AppAvatar
            :src="user.avatar"
            :alt="getFullName(user)"
            size="lg"
          />
          <div>
            <h1 class="text-2xl font-bold text-slate-900 dark:text-white">
              {{ getFullName(user) }}
            </h1>
            <p class="text-sm text-slate-500">
              {{ user.email }}
            </p>
            <div class="mt-2 flex flex-wrap gap-2">
              <StatusBadge :status="user.status" />
              <span
                v-if="user.primary_role?.name"
                class="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {{ user.primary_role.name }}
              </span>
            </div>
          </div>
        </div>
        <div class="flex flex-wrap gap-2">
          <AppButton
            size="sm"
            icon="i-lucide-pencil"
            type="button"
            @click="editOpen = true"
          >
            Edit
          </AppButton>
          <AppButton
            color="neutral"
            size="sm"
            type="button"
            :icon="user.status === 'suspended' ? 'i-lucide-rotate-ccw' : user.status === 'active' ? 'i-lucide-user-slash' : 'i-lucide-user-check'"
            :disabled="actionLoading"
            @click="toggleActive"
          >
            {{ user.status === 'suspended' ? 'Restore' : user.status === 'active' ? 'Deactivate' : 'Activate' }}
          </AppButton>
          <AppButton
            v-if="user.status !== 'suspended'"
            color="neutral"
            size="sm"
            icon="i-lucide-ban"
            type="button"
            :disabled="actionLoading"
            @click="suspendUser"
          >
            Suspend
          </AppButton>
          <AppButton
            v-if="!user.is_verified"
            color="neutral"
            size="sm"
            icon="i-lucide-badge-check"
            type="button"
            :disabled="actionLoading"
            @click="verifyUser"
          >
            Mark verified
          </AppButton>
          <AppButton
            color="danger"
            size="sm"
            icon="i-lucide-trash-2"
            type="button"
            :disabled="actionLoading"
            @click="removeUser"
          >
            Delete
          </AppButton>
        </div>
      </div>

      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <AdminStatCard
          label="Account status"
          :value="user.status"
        />
        <AdminStatCard
          label="Verified"
          :value="user.is_verified ? 'Yes' : 'No'"
        />
        <AdminStatCard
          label="Joined"
          :value="new Date(user.created_at).toLocaleDateString()"
        />
        <AdminStatCard
          label="Last login"
          :value="user.last_login ? new Date(user.last_login).toLocaleDateString() : 'Never'"
        />
      </div>

      <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 class="mb-4 text-sm font-bold uppercase tracking-wide text-slate-500">
          Profile
        </h2>
        <dl class="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt class="text-slate-500">
              Phone
            </dt>
            <dd class="font-medium text-slate-900 dark:text-white">
              {{ user.phone || '—' }}
            </dd>
          </div>
          <div>
            <dt class="text-slate-500">
              User ID
            </dt>
            <dd class="font-mono text-xs font-medium text-slate-900 dark:text-white">
              {{ user.id }}
            </dd>
          </div>
          <div>
            <dt class="text-slate-500">
              Platform admin
            </dt>
            <dd class="font-medium text-slate-900 dark:text-white">
              {{ user.is_admin ? 'Yes' : 'No' }}
            </dd>
          </div>
          <div>
            <dt class="text-slate-500">
              Updated
            </dt>
            <dd class="font-medium text-slate-900 dark:text-white">
              {{ new Date(user.updated_at).toLocaleString() }}
            </dd>
          </div>
        </dl>
      </div>

      <div id="activity">
        <UserActivityLogPageContent :user-id="user.id" />
      </div>

      <AdminUserFormModal
        v-model="editOpen"
        mode="edit"
        :user="user"
        @saved="load"
      />
    </template>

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
