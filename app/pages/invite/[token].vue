<script setup lang="ts">
import AppButton from '~/components/ui/AppButton.vue'
import type { InvitationPreview } from '~/types'
import { unwrapResource } from '~/utils/unwrapApiResource'

definePageMeta({
  layout: 'auth'
})

const route = useRoute()
const router = useRouter()
const api = useApi()
const auth = useAuthStore()
const notifications = useNotifications()

const token = computed(() => String(route.params.token || ''))
const preview = ref<InvitationPreview | null>(null)
const error = ref<string | null>(null)
const loading = ref(true)
const accepting = ref(false)

onMounted(async () => {
  try {
    const response = await api.get<InvitationPreview | { data: InvitationPreview }>(
      '/organizer/team/invitations/preview',
      { params: { token: token.value } }
    )
    preview.value = unwrapResource(response)
  }
  catch (err: unknown) {
    error.value = normalizeFetchError(err).message
  }
  finally {
    loading.value = false
  }
})

async function accept() {
  if (!auth.isAuthenticated) {
    await router.push(`/auth/login?redirect=${encodeURIComponent(route.fullPath)}`)
    return
  }
  accepting.value = true
  try {
    await api.post('/organizer/team/invitations/accept', { token: token.value })
    await auth.fetchUser()
    notifications.success({
      title: 'Welcome to the team',
      description: `You joined ${preview.value?.organization_name || 'the organisation'}.`
    })
    await router.replace('/organizer/dashboard')
  }
  catch (err: unknown) {
    notifications.error({
      title: 'Could not join',
      description: normalizeFetchError(err).message
    })
  }
  finally {
    accepting.value = false
  }
}
</script>

<template>
  <div class="mx-auto max-w-lg px-4 py-16">
    <div class="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <p v-if="loading" class="text-sm text-slate-500">
        Loading invitation…
      </p>
      <div v-else-if="error" class="space-y-3">
        <h1 class="text-xl font-bold">
          Invitation unavailable
        </h1>
        <p class="text-sm text-slate-600 dark:text-slate-400">
          {{ error }}
        </p>
      </div>
      <div v-else-if="preview" class="space-y-4">
        <h1 class="text-2xl font-bold text-slate-900 dark:text-white">
          Join {{ preview.organization_name }}
        </h1>
        <p class="text-sm text-slate-600 dark:text-slate-400">
          You were invited as <strong>{{ preview.role_label }}</strong>
          ({{ preview.email }}). This invitation expires
          {{ new Date(preview.expires_at).toLocaleString() }}.
        </p>
        <AppButton type="button" :disabled="accepting" @click="accept">
          {{ auth.isAuthenticated ? 'Accept invitation' : 'Sign in to accept' }}
        </AppButton>
      </div>
    </div>
  </div>
</template>
