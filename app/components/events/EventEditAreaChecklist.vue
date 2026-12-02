<script setup lang="ts">
import { ADMIN_EVENT_EDIT_AREA_OPTIONS, type AdminEventEditArea } from '~/types'

const selected = defineModel<AdminEventEditArea[]>({ default: () => [] })

const props = withDefaults(defineProps<{
  allowed?: AdminEventEditArea[] | null
}>(), {
  allowed: null
})

const options = computed(() => {
  if (!props.allowed)
    return ADMIN_EVENT_EDIT_AREA_OPTIONS
  return ADMIN_EVENT_EDIT_AREA_OPTIONS.filter(o => props.allowed!.includes(o.id))
})

function isChecked(id: AdminEventEditArea) {
  return selected.value.includes(id)
}

function toggle(id: AdminEventEditArea) {
  if (isChecked(id))
    selected.value = selected.value.filter(a => a !== id)
  else
    selected.value = [...selected.value, id]
}
</script>

<template>
  <div class="space-y-2">
    <label
      v-for="opt in options"
      :key="opt.id"
      class="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5 dark:border-slate-700 dark:bg-slate-900"
    >
      <input
        type="checkbox"
        class="mt-1 h-4 w-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
        :checked="isChecked(opt.id)"
        @change="toggle(opt.id)"
      >
      <span>
        <span class="block text-sm font-semibold text-slate-900 dark:text-white">{{ opt.label }}</span>
        <span class="block text-xs text-slate-500 dark:text-slate-400">{{ opt.hint }}</span>
      </span>
    </label>
  </div>
</template>
