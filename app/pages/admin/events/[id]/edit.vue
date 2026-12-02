<script setup lang="ts">
definePageMeta({
  layout: 'admin',
  middleware: 'admin'
})

const route = useRoute()

await navigateTo(`/admin/events/${String(route.params.id || '')}`, { replace: true })
</script>

<template>
  <div />
</template>
