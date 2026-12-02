<script setup lang="ts">
definePageMeta({
  layout: 'admin',
  middleware: 'admin'
})

await navigateTo('/admin/dashboard', { replace: true })
</script>

<template>
  <div class="min-h-[40vh] flex items-center justify-center text-slate-500 text-sm">
    Redirecting…
  </div>
</template>
