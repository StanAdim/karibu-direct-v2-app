<script setup lang="ts">
import EventManagementHub from '~/components/events/EventManagementHub.vue'

definePageMeta({
  layout: 'admin',
  middleware: 'admin'
})
</script>

<template>
  <EventManagementHub
    workspace="admin"
    list-to="/admin/events"
    list-label="Events"
  />
</template>
