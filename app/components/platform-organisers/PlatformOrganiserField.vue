<script setup lang="ts">
/** Label/value pair used across the detail tabs. */
defineProps<{
  label: string
  value?: string | number | null
}>()
</script>

<template>
  <div class="min-w-0">
    <dt class="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
      {{ label }}
    </dt>
    <dd class="mt-0.5 break-words text-sm text-slate-900 dark:text-slate-100">
      <slot>{{ value === null || value === undefined || value === '' ? '—' : value }}</slot>
    </dd>
  </div>
</template>
