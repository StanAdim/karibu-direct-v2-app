<script setup lang="ts">
import type { VerificationChannel } from '~/types'

const { profilePath = '/attendee/profile' } = defineProps<{
  /** Page where the user can add a missing phone number. */
  profilePath?: string
}>()

const store = useVerificationStore()
const router = useRouter()

const rows = computed(() =>
  store.pendingChannels.map((channel) => {
    const info = store.status?.[channel]
    const shortLabel = channel === 'email' ? 'email' : 'phone'
    return {
      channel,
      label: shortLabel,
      hasValue: Boolean(info?.has_value)
    }
  })
)

const pillLabel = computed(() => {
  if (!rows.value.length) return ''
  if (rows.value.length === 1) {
    const row = rows.value[0]!
    return row.hasValue ? `Verify ${row.label}` : `Add ${row.label}`
  }
  return 'Verify account'
})

const pillTitle = computed(() => {
  const names = rows.value.map(r => r.label)
  return `Verify your ${names.join(' and ')} to keep full access`
})

function activate() {
  const first = rows.value[0]
  if (!first) return
  if (!first.hasValue) {
    void router.push(profilePath)
    return
  }
  store.openModal(first.channel as VerificationChannel, 'verify')
}
</script>

<template>
  <button
    v-if="rows.length"
    type="button"
    role="alert"
    :title="pillTitle"
    data-testid="verification-banner"
    class="group relative flex min-w-0 max-w-[11rem] items-center gap-1.5 overflow-hidden rounded-full bg-gradient-to-r from-rose-600 to-orange-500 px-2.5 py-1.5 text-xs font-bold text-white shadow-lg shadow-rose-500/30 ring-2 ring-rose-300/60 transition hover:from-rose-700 hover:to-orange-600 sm:max-w-[14rem] dark:ring-rose-400/40"
    @click="activate"
  >
    <span class="relative flex size-2 shrink-0">
      <span class="absolute inline-flex size-full animate-ping rounded-full bg-white opacity-75" />
      <span class="relative inline-flex size-2 rounded-full bg-white" />
    </span>
    <AppLucideIcon
      name="i-lucide-alert-triangle"
      :size="14"
      class="shrink-0"
    />
    <span class="truncate">{{ pillLabel }}</span>
  </button>
</template>
