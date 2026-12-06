<script setup lang="ts">
definePageMeta({
  layout: 'organizer',
  middleware: ['organizer', 'org-permission'],
  orgPermission: 'org.analytics.view'
})
</script>

<template>
  <AnalyticsBoard
    audience="organizer"
    heading="Event analytics"
    description="Registrations, check-ins, sessions, engagement and payment performance for your events. Switch events to drill into a single listing."
  />
</template>
