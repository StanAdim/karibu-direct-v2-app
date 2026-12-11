<script setup lang="ts">
definePageMeta({
  layout: 'organizer',
  middleware: ['organizer', 'org-permission'],
  orgPermission: 'org.export.view'
})

useHead({ title: 'Exports' })
</script>

<template>
  <div class="space-y-6 pb-6">
    <OrganizerWorkspaceHeader
      eyebrow="Reports"
      title="Export Centre"
      description="Download your participant, attendance, payment and event data. Files are kept for a limited time and every download is recorded."
    />
    <ExportCentre />
  </div>
</template>
