<script setup lang="ts">
// Settings now live under My account → Settings.
definePageMeta({
  layout: 'organizer',
  middleware: [
    'organizer',
    () => navigateTo('/organizer/profile/setting', { replace: true })
  ]
})
</script>

<template>
  <div />
</template>
