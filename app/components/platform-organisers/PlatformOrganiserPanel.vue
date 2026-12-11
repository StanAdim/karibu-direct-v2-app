<script setup lang="ts">
/** Titled card section used to group content inside the dashboard and detail tabs. */
defineProps<{
  title: string
  description?: string
}>()

defineSlots<{
  default?: () => unknown
  actions?: () => unknown
}>()
</script>

<template>
  <section class="rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
    <header class="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
      <div class="min-w-0">
        <h3 class="text-sm font-bold text-slate-900 dark:text-white">
          {{ title }}
        </h3>
        <p v-if="description" class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          {{ description }}
        </p>
      </div>
      <div v-if="$slots.actions" class="flex flex-wrap items-center gap-2">
        <slot name="actions" />
      </div>
    </header>
    <div class="p-4">
      <slot />
    </div>
  </section>
</template>
