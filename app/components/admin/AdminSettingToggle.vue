<script setup lang="ts">
const model = defineModel<boolean>({ default: false })

withDefaults(
  defineProps<{
    label: string
    description?: string
    disabled?: boolean
  }>(),
  {
    description: undefined,
    disabled: false
  }
)
</script>

<template>
  <label
    :class="[
      'flex items-start justify-between gap-4 rounded-2xl border border-slate-100 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-800/30',
      disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
    ]"
  >
    <span class="min-w-0">
      <span class="block text-sm font-bold text-slate-900 dark:text-white">{{ label }}</span>
      <span
        v-if="description"
        class="mt-0.5 block text-sm font-medium text-slate-500 dark:text-slate-400"
      >{{ description }}</span>
    </span>
    <span class="relative mt-0.5 inline-flex h-7 w-12 shrink-0">
      <input
        v-model="model"
        type="checkbox"
        role="switch"
        class="peer sr-only"
        :disabled="disabled"
      >
      <span class="absolute inset-0 rounded-full bg-slate-300 transition peer-checked:bg-primary-500 peer-focus-visible:ring-2 peer-focus-visible:ring-primary-400 peer-focus-visible:ring-offset-2 dark:bg-slate-600" />
      <span class="pointer-events-none absolute left-0.5 top-0.5 z-10 h-6 w-6 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
    </span>
  </label>
</template>
