<script setup lang="ts">
import type { OrganiserGrant } from '~/types/platformOrganiser'
import { formatDate, formatRelative } from '~/utils/platformOrganiser'

const props = defineProps<{ organizationId: string }>()
const emit = defineEmits<{ changed: [] }>()

const store = usePlatformOrganisersStore()
const notifications = useNotifications()

const grants = ref<OrganiserGrant[]>([])
const loading = ref(true)
const error = ref<string | null>(null)
const open = ref(false)
const hours = ref<number | string>(4)
const revoking = ref<string | null>(null)

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    grants.value = await store.fetchGrants(props.organizationId)
  }
  catch {
    error.value = 'Could not load support access grants.'
  }
  finally {
    loading.value = false
  }
}

onMounted(load)

const blocker = computed(() => {
  const h = Number(hours.value)
  return Number.isInteger(h) && h >= 1 && h <= 168 ? null : 'Duration must be between 1 and 168 hours.'
})

function start(): void {
  hours.value = 4
  open.value = true
}

async function grant(purpose: string): Promise<unknown> {
  return store.grantSupportAccess(props.organizationId, { purpose, hours: Number(hours.value) })
}

async function onGranted(): Promise<void> {
  notifications.success('Support access granted')
  await load()
  emit('changed')
}

async function revoke(g: OrganiserGrant): Promise<void> {
  revoking.value = g.id
  try {
    await store.revokeSupportAccess(props.organizationId, g.id)
    notifications.success('Support access revoked')
    await load()
    emit('changed')
  }
  catch {
    // Toast by useApi.
  }
  finally {
    revoking.value = null
  }
}

const STATE_BADGE: Record<string, string> = {
  active: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
  expired: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  revoked: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'
}
</script>

<template>
  <PlatformOrganiserPanel
    title="Support access"
    description="Time-limited, read-only access to this organisation's data for troubleshooting. Every grant is attributed to you and audit-logged."
  >
    <template #actions>
      <AppButton size="sm" icon="i-lucide-key-round" @click="start">
        Grant access
      </AppButton>
    </template>

    <PlatformOrganiserSkeleton v-if="loading && !grants.length" :rows="2" />
    <div v-else-if="error" class="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-900/10 dark:text-red-300">
      {{ error }}
      <AppButton size="sm" color="neutral" @click="load">
        Retry
      </AppButton>
    </div>
    <p v-else-if="!grants.length" class="text-sm text-slate-500 dark:text-slate-400">
      No support access has been granted. Organiser passwords and tokens are never exposed.
    </p>
    <ul v-else class="divide-y divide-slate-100 dark:divide-slate-800">
      <li v-for="g in grants" :key="g.id" class="flex flex-wrap items-center justify-between gap-2 py-2.5">
        <div class="min-w-0">
          <p class="text-sm font-semibold text-slate-900 dark:text-white">
            {{ g.grantee.name ?? 'Staff member' }}
            <span class="ml-1 rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize" :class="STATE_BADGE[g.state]">{{ g.state }}</span>
          </p>
          <p class="text-xs text-slate-600 dark:text-slate-300">
            {{ g.purpose }}
          </p>
          <p class="text-[11px] text-slate-500">
            Granted {{ formatDate(g.created_at, true) }} ·
            <template v-if="g.state === 'active'">
              expires {{ formatRelative(g.expires_at) }}
            </template>
            <template v-else-if="g.revoked_at">
              revoked {{ formatDate(g.revoked_at, true) }}
            </template>
            <template v-else>
              expired {{ formatDate(g.expires_at, true) }}
            </template>
          </p>
        </div>
        <AppButton
          v-if="g.state === 'active'"
          size="sm"
          color="danger"
          :loading="revoking === g.id"
          @click="revoke(g)"
        >
          Revoke
        </AppButton>
      </li>
    </ul>

    <PlatformOrganiserReasonDialog
      v-model="open"
      title="Grant support access"
      description="Opens a time-limited, read-only window into this organisation. You are recorded as the grantee."
      icon="i-lucide-key-round"
      confirm-label="Grant access"
      reason-label="Purpose"
      reason-placeholder="Why is access needed? e.g. investigating ticket #4821"
      :blocker="blocker"
      :handler="grant"
      @done="onGranted"
    >
      <AppInput v-model="hours" type="number" min="1" max="168" label="Duration (hours)" hint="Up to 7 days. Access ends automatically." />
    </PlatformOrganiserReasonDialog>
  </PlatformOrganiserPanel>
</template>
