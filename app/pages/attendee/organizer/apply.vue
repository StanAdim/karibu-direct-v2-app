<script setup lang="ts">
definePageMeta({
  layout: 'attendee',
  middleware: ['attendee', 'organizer-application-attendee']
})

const organizerApplicationStore = useOrganizerApplicationStore()
const verificationStore = useVerificationStore()

const ready = ref(false)

const needsVerification = computed(() => {
  const status = verificationStore.status
  if (!status) return false
  if (!status.protected_actions.includes('organizer_application')) return false
  return status.pending_channels.length > 0
})

function openVerify(): void {
  const channel = verificationStore.pendingChannels[0]
  if (channel) verificationStore.openModal(channel, 'verify')
}

onMounted(async () => {
  await Promise.all([
    organizerApplicationStore.fetchMine(),
    verificationStore.refresh()
  ])
  if (organizerApplicationStore.application) {
    await navigateTo('/attendee/organizer/application', { replace: true })
    return
  }
  ready.value = true
})
</script>

<template>
  <div>
    <div
      v-if="!ready"
      class="max-w-2xl mx-auto rounded-2xl border border-slate-200 dark:border-slate-800 p-10 flex justify-center bg-white dark:bg-slate-900"
    >
      <span class="size-8 rounded-full border-2 border-primary-500 border-t-transparent animate-spin" />
    </div>
    <div
      v-else-if="needsVerification"
      class="max-w-2xl mx-auto rounded-2xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/90 dark:bg-amber-950/30 p-6 sm:p-8 space-y-4"
    >
      <h1 class="text-xl font-bold text-slate-900 dark:text-white">
        Verify your account first
      </h1>
      <p class="text-sm text-slate-700 dark:text-slate-300">
        Organizer applications require a verified email
        <template v-if="verificationStore.status?.phone.enabled">
          (and phone, when that channel is enabled)
        </template>
        before you can submit. Complete verification, then return here to continue.
      </p>
      <div class="flex flex-wrap gap-2">
        <AppButton
          color="primary"
          @click="openVerify"
        >
          Verify now
        </AppButton>
        <AppButton
          color="neutral"
          to="/attendee/profile"
        >
          Go to profile
        </AppButton>
      </div>
    </div>
    <OrganizerWizard
      v-else
      variant="create"
    />
  </div>
</template>
