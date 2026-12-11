<script setup lang="ts">
definePageMeta({
  layout: 'admin',
  middleware: 'admin'
})

useHead({ title: 'Export Centre' })
</script>

<template>
  <div class="space-y-4">
    <PageHeader
      title="Export Centre"
      description="Every export you or your team requested: progress, downloads, retries and when files expire."
    />
    <ExportCentre />
  </div>
</template>
