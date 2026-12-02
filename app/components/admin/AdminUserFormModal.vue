<script setup lang="ts">
import type { User, UserStatus } from '~/types'
import { getFullName } from '~/types'
import AppModal from '~/components/common/AppModal.vue'

const props = withDefaults(defineProps<{
  modelValue: boolean
  mode: 'create' | 'edit'
  user?: User | null
}>(), {
  user: null
})

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  saved: [user: User]
}>()

const usersStore = useUsersStore()
const notifications = useNotifications()
const { roles, loading: rolesLoading, load: loadRoles } = usePlatformRoles()
const saving = ref(false)

const open = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value)
})

watch(
  () => props.modelValue,
  (isOpen) => {
    if (isOpen)
      void loadRoles()
  }
)

async function onSubmit(payload: {
  email?: string
  password?: string
  first_name: string
  last_name: string
  phone?: string
  role_id?: string
  status?: UserStatus
  is_verified?: boolean
  is_admin?: boolean
}) {
  saving.value = true
  try {
    let saved: User
    if (props.mode === 'create') {
      if (!payload.email || !payload.password) {
        notifications.error({ title: 'Email and password are required' })
        return
      }
      saved = await usersStore.createUser({
        email: payload.email,
        password: payload.password,
        first_name: payload.first_name,
        last_name: payload.last_name,
        phone: payload.phone,
        role: 'Attendee',
        role_id: payload.role_id,
        status: payload.status,
        is_verified: payload.is_verified,
        is_admin: payload.is_admin
      })
      notifications.success({ title: 'User created', description: getFullName(saved) })
    }
    else {
      if (!props.user) return
      saved = await usersStore.updateUser(props.user.id, {
        first_name: payload.first_name,
        last_name: payload.last_name,
        phone: payload.phone,
        status: payload.status,
        is_verified: payload.is_verified,
        is_admin: payload.is_admin
      })
      if (payload.role_id) {
        saved = await usersStore.setUserPrimaryRole(props.user.id, payload.role_id)
      }
      notifications.success({ title: 'User updated', description: getFullName(saved) })
    }
    open.value = false
    emit('saved', saved)
  }
  finally {
    saving.value = false
  }
}
</script>

<template>
  <AppModal
    v-model="open"
    max-width="lg"
    align="top"
  >
    <div class="space-y-5">
      <div class="pr-8">
        <h2 class="text-xl font-extrabold text-slate-900 dark:text-white">
          {{ mode === 'create' ? 'Add user' : 'Edit user' }}
        </h2>
        <p class="mt-1 text-sm font-medium text-slate-600 dark:text-slate-400">
          {{ mode === 'create'
            ? 'Provision an attendee, organizer, or admin account.'
            : 'Update profile, status, and primary role.' }}
        </p>
      </div>
      <AdminUserForm
        :mode="mode"
        :user="user"
        :roles="roles"
        :roles-loading="rolesLoading"
        :saving="saving"
        @submit="onSubmit"
        @cancel="open = false"
      />
    </div>
  </AppModal>
</template>
