<script setup lang="ts">
definePageMeta({
  layout: 'auth'
})

const route = useRoute()
const api = useApi()
const { success, error: notifyError } = useNotifications()

const token = computed(() => String(route.query.token || ''))
const form = reactive({
  password: '',
  confirm: ''
})
const formError = ref('')
const loading = ref(false)
const done = ref(false)

async function submit() {
  formError.value = ''
  if (!token.value) {
    formError.value = 'This reset link is missing a token. Request a new one from the login page.'
    return
  }
  if (form.password.length < 8) {
    formError.value = 'Password must be at least 8 characters'
    return
  }
  if (form.password !== form.confirm) {
    formError.value = 'Passwords do not match'
    return
  }

  loading.value = true
  try {
    await api.post('/auth/reset-password', {
      token: token.value,
      new_password: form.password
    }, { suppressErrorToast: true })
    done.value = true
    success('Password updated. You can sign in now.')
    await navigateTo('/auth/login')
  }
  catch (err: unknown) {
    const fetchError = err as { data?: { message?: string }; message?: string }
    formError.value = fetchError.data?.message || fetchError.message || 'This reset link is invalid or has expired.'
    notifyError(formError.value)
  }
  finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="mx-auto flex max-w-md flex-col gap-6 py-12">
    <div class="text-center">
      <h1 class="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
        Choose a new password
      </h1>
      <p class="mt-2 text-sm text-slate-500 dark:text-slate-400">
        Use at least 8 characters. This link can be used only once.
      </p>
    </div>

    <form
      class="flex flex-col gap-4"
      @submit.prevent="submit"
    >
      <AppInput
        v-model="form.password"
        type="password"
        label="New password"
        autocomplete="new-password"
        required
      />
      <AppInput
        v-model="form.confirm"
        type="password"
        label="Confirm password"
        autocomplete="new-password"
        required
      />
      <p
        v-if="formError"
        class="text-sm text-red-600"
      >
        {{ formError }}
      </p>
      <AppButton
        type="submit"
        block
        :disabled="loading || done"
      >
        {{ loading ? 'Updating…' : 'Update password' }}
      </AppButton>
      <NuxtLink
        to="/auth/login"
        class="text-center text-sm text-slate-500 underline-offset-2 hover:underline"
      >
        Back to login
      </NuxtLink>
    </form>
  </div>
</template>
