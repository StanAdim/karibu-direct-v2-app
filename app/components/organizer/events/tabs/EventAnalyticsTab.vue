<script setup lang="ts">
import type { Event } from '~/types'

defineProps<{
  event: Event
}>()
</script>

<template>
  <AnalyticsBoard
    audience="organizer"
    heading="Event analytics"
    :description="`Live registrations, check-ins, sessions, feedback and recognized revenue for ${event.title}.`"
    :locked-event-id="event.id"
  />
</template>
