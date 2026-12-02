<script setup lang="ts">
import EventManagementHub from '~/components/events/EventManagementHub.vue'

definePageMeta({
  layout: 'organizer',
  middleware: 'organizer'
})
</script>

<template>
  <EventManagementHub
    workspace="organizer"
    list-to="/organizer/events"
    list-label="My Events"
  />
</template>
