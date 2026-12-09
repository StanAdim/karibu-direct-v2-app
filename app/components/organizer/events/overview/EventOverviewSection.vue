<script setup lang="ts">
defineProps<{
  title: string
  icon?: string
}>()
</script>

<template>
  <section class="flex h-full min-w-0 flex-col rounded-xl border border-gray-200/90 bg-surface-container-lowest p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900/40">
    <header class="mb-3 flex items-center gap-2.5">
      <span
        v-if="icon"
        class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-500/10 text-primary-600 dark:text-primary-300"
        aria-hidden="true"
      >
        <AppLucideIcon
          :name="icon"
          class="h-4 w-4"
        />
      </span>
      <h3 class="min-w-0 flex-1 text-sm font-semibold tracking-tight text-on-surface">
        {{ title }}
      </h3>
      <slot name="action" />
    </header>
    <div class="min-w-0 flex-1">
      <slot />
    </div>
  </section>
</template>
