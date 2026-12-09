<script setup lang="ts">
definePageMeta({
  layout: 'attendee',
  middleware: ['attendee']
})
</script>

<template>
  <NotificationInbox preferences-dialog />
</template>
