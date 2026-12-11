<script setup lang="ts">
withDefaults(defineProps<{
  rows?: number
  variant?: 'lines' | 'cards'
}>(), { rows: 5, variant: 'lines' })
</script>

<template>
  <div
    v-if="variant === 'cards'"
    class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
    aria-busy="true"
  >
    <div
      v-for="n in rows"
      :key="n"
      class="h-20 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800"
    />
  </div>
  <div v-else class="space-y-2" aria-busy="true">
    <div
      v-for="n in rows"
      :key="n"
      class="h-10 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800"
    />
  </div>
</template>
