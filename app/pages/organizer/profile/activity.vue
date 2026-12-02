<script setup lang="ts">
import OrganizerAccountSubnav from '~/components/organizer/OrganizerAccountSubnav.vue'
import UserActivityLogPageContent from '~/components/profile/UserActivityLogPageContent.vue'

definePageMeta({
  layout: 'organizer',
  middleware: 'organizer'
})
</script>

<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-2xl font-bold text-slate-900 dark:text-white">
        Profile
      </h1>
      <p class="mt-1 text-sm text-slate-600 dark:text-slate-400">
        Track sign-ins, event changes, ticket activity, and other actions on this organizer account.
      </p>
    </div>

    <OrganizerAccountSubnav />

    <UserActivityLogPageContent
      workspace="organizer"
      :default-page-size="15"
    />
  </div>
</template>
