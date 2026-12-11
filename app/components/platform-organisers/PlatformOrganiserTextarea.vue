<script setup lang="ts">
const model = defineModel<string>({ default: '' })

defineProps<{
  label?: string
  placeholder?: string
  hint?: string
  error?: string
  required?: boolean
  rows?: number
  maxlength?: number
}>()
</script>

<template>
  <div class="flex flex-col gap-1.5">
    <label v-if="label" class="ml-1 text-sm font-semibold text-slate-700 dark:text-slate-300">
      {{ label }}
      <span v-if="required" class="text-red-500">*</span>
    </label>
    <textarea
      v-model="model"
      :rows="rows ?? 3"
      :placeholder="placeholder"
      :maxlength="maxlength"
      class="w-full rounded-xl border bg-white px-3 py-2 text-sm text-slate-900 transition-colors hover:border-slate-300 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-primary-500 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-slate-600"
      :class="error ? 'border-red-400' : 'border-slate-200 dark:border-slate-700'"
    />
    <p v-if="error" class="ml-1 text-xs text-red-600 dark:text-red-400">
      {{ error }}
    </p>
    <p v-else-if="hint" class="ml-1 text-xs text-slate-500 dark:text-slate-400">
      {{ hint }}
    </p>
  </div>
</template>
