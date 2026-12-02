<script setup lang="ts">
definePageMeta({
  layout: 'admin',
  middleware: 'admin'
})
</script>

<template>
  <AnalyticsBoard
    audience="admin"
    heading="Platform analytics"
    description="Operational intelligence across events, organisers, registrations, attendance, engagement and recognized revenue."
  />
</template>
