<script setup lang="ts">
import type { PlatformRole, User, UserStatus } from '~/types'
import { getFullName } from '~/types'
import AppButton from '~/components/ui/AppButton.vue'
import AppInput from '~/components/ui/Input.vue'

const props = withDefaults(defineProps<{
  mode: 'create' | 'edit'
  user?: User | null
  roles: PlatformRole[]
  rolesLoading?: boolean
  saving?: boolean
}>(), {
  user: null,
  rolesLoading: false,
  saving: false
})

const emit = defineEmits<{
  submit: [payload: {
    email?: string
    password?: string
    first_name: string
    last_name: string
    phone?: string
    role_id?: string
    status?: UserStatus
    is_verified?: boolean
    is_admin?: boolean
  }]
  cancel: []
}>()

const firstName = ref('')
const lastName = ref('')
const email = ref('')
const phone = ref('')
const password = ref('')
const roleId = ref('')
const status = ref<UserStatus>('active')
const isVerified = ref(true)

function fillFromUser(u: User | null | undefined) {
  if (props.mode === 'create' || !u) {
    firstName.value = ''
    lastName.value = ''
    email.value = ''
    phone.value = ''
    password.value = ''
    status.value = 'active'
    isVerified.value = true
    roleId.value = props.roles[0]?.id || ''
    return
  }
  firstName.value = u.first_name
  lastName.value = u.last_name
  email.value = u.email
  phone.value = u.phone || ''
  password.value = ''
  status.value = u.status
  isVerified.value = Boolean(u.is_verified)
  const match = props.roles.find(r => r.id === u.primary_role?.id)
    || props.roles.find(r => r.name.toLowerCase() === (u.primary_role?.name || '').toLowerCase())
  roleId.value = match?.id || u.primary_role?.id || props.roles[0]?.id || ''
}

watch(
  () => [props.user, props.mode] as const,
  () => fillFromUser(props.user),
  { immediate: true }
)

watch(
  () => props.roles,
  () => {
    if (roleId.value) {
      const still = props.roles.some(r => r.id === roleId.value)
      if (still) return
    }
    fillFromUser(props.user)
  }
)

const selectedRole = computed(() => props.roles.find(r => r.id === roleId.value))

function onSubmit() {
  const payload: {
    email?: string
    password?: string
    first_name: string
    last_name: string
    phone?: string
    role_id?: string
    status?: UserStatus
    is_verified?: boolean
    is_admin?: boolean
  } = {
    first_name: firstName.value.trim(),
    last_name: lastName.value.trim(),
    phone: phone.value.trim() || undefined,
    role_id: roleId.value || undefined,
    status: status.value,
    is_verified: isVerified.value,
    is_admin: selectedRole.value?.name.toLowerCase() === 'admin'
  }
  if (props.mode === 'create') {
    payload.email = email.value.trim()
    payload.password = password.value
  }
  emit('submit', payload)
}
</script>

<template>
  <form
    class="space-y-6"
    @submit.prevent="onSubmit"
  >
    <div class="grid gap-4 sm:grid-cols-2">
      <AppInput
        v-model="firstName"
        label="First name"
        required
      />
      <AppInput
        v-model="lastName"
        label="Last name"
        required
      />
      <AppInput
        v-model="email"
        type="email"
        label="Email"
        required
        :disabled="mode === 'edit'"
        autocomplete="off"
      />
      <AppInput
        v-model="phone"
        type="tel"
        label="Phone"
        placeholder="+255…"
      />
      <AppInput
        v-if="mode === 'create'"
        v-model="password"
        type="password"
        label="Temporary password"
        required
        hint="Minimum 8 characters. The user can change this after first login."
        autocomplete="new-password"
      />
      <div>
        <label class="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-200">
          Status
        </label>
        <select
          v-model="status"
          class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-900 shadow-sm focus:border-primary-400 focus:outline-none focus:ring-2 focus:ring-primary-400/30 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
        >
          <option value="active">
            Active
          </option>
          <option value="pending">
            Pending
          </option>
          <option value="inactive">
            Inactive
          </option>
          <option value="suspended">
            Suspended
          </option>
        </select>
      </div>
    </div>

    <div>
      <p class="mb-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
        Primary role
      </p>
      <div class="flex flex-wrap gap-2">
        <button
          v-for="r in roles"
          :key="r.id"
          type="button"
          class="rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors"
          :class="roleId === r.id
            ? 'border-primary-500 bg-primary-50 text-primary-700 dark:border-primary-400 dark:bg-primary-950/50 dark:text-primary-300'
            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'"
          :disabled="rolesLoading"
          @click="roleId = r.id"
        >
          {{ r.name }}
        </button>
      </div>
      <p
        v-if="rolesLoading"
        class="mt-2 text-xs text-slate-500"
      >
        Loading roles…
      </p>
    </div>

    <label class="flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
      <input
        v-model="isVerified"
        type="checkbox"
        class="rounded border-slate-300"
      >
      Email verified
    </label>

    <p
      v-if="mode === 'edit' && user"
      class="text-xs text-slate-500"
    >
      Editing {{ getFullName(user) }}. Email cannot be changed from this screen.
    </p>

    <div class="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
      <AppButton
        color="neutral"
        type="button"
        @click="emit('cancel')"
      >
        Cancel
      </AppButton>
      <AppButton
        type="submit"
        :disabled="saving"
      >
        {{ saving ? 'Saving…' : mode === 'create' ? 'Create user' : 'Save changes' }}
      </AppButton>
    </div>
  </form>
</template>
