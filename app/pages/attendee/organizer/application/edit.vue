<script setup lang="ts">
definePageMeta({
  layout: 'attendee',
  middleware: ['attendee', 'organizer-application-attendee']
})

const organizerApplicationStore = useOrganizerApplicationStore()
const wizard = useOrganizerWizardStore()

const ready = ref(false)
const statusHint = computed(() => {
  const s = organizerApplicationStore.application?.status
  if (s === 'REJECTED') {
    return 'Update the fields or documents called out in the rejection, then save to resubmit for review.'
  }
  if (s === 'UNDER_REVIEW') {
    return 'If a reviewer asked for changes, update those items and save. Your application stays under review until they decide.'
  }
  return 'You can update organization details and replace documents while your application is pending.'
})

onMounted(async () => {
  await organizerApplicationStore.fetchMine()
  const app = organizerApplicationStore.application
  if (!app) {
    await navigateTo('/attendee/organizer/apply', { replace: true })
    return
  }
  if (!['PENDING', 'UNDER_REVIEW', 'REJECTED'].includes(app.status)) {
    await navigateTo('/attendee/organizer/application', { replace: true })
    return
  }
  wizard.hydrateFromProfile(app)
  ready.value = true
})
</script>

<template>
  <div class="space-y-4">
    <div class="max-w-2xl mx-auto flex flex-wrap items-center justify-between gap-2">
      <AppButton
        to="/attendee/organizer/application"
        color="neutral"
        size="sm"
        icon="i-lucide-arrow-left"
      >
        Back to application
      </AppButton>
      <OrganizationStatusBadge
        v-if="organizerApplicationStore.application"
        :status="organizerApplicationStore.application.status"
        size="sm"
      />
    </div>

    <div
      v-if="!ready"
      class="max-w-2xl mx-auto rounded-2xl border border-slate-200 dark:border-slate-800 p-10 flex justify-center bg-white dark:bg-slate-900"
    >
      <span class="size-8 rounded-full border-2 border-primary-500 border-t-transparent animate-spin" />
    </div>
    <template v-else>
      <p class="max-w-2xl mx-auto text-sm text-slate-600 dark:text-slate-400 px-1">
        {{ statusHint }}
      </p>
      <OrganizerWizard variant="edit" />
    </template>
  </div>
</template>
