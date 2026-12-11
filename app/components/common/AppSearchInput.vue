<script setup lang="ts">
import { computed, useAttrs } from 'vue'

defineOptions({ inheritAttrs: false })

const model = defineModel<string>({ default: '' })

const props = withDefaults(
  defineProps<{
    placeholder?: string
    id?: string
    /** Icon key for `AppLucideIcon` / `~/utils/icons`, e.g. i-lucide-search or search */
    iconName?: string
    /**
     * Control height/padding. Defaults to `sm` for table/filter toolbars;
     * use `md` for prominent header search.
     */
    size?: 'sm' | 'md'
  }>(),
  {
    placeholder: '',
    id: undefined,
    iconName: 'i-lucide-search',
    size: 'sm'
  }
)

const attrs = useAttrs()
const rootClass = computed(() => ['relative w-full', attrs.class].filter(Boolean))
const isCompact = computed(() => props.size === 'sm')
const iconSize = computed(() => (isCompact.value ? 16 : 18))

const iconWrapClass = computed(() =>
  isCompact.value
    ? 'pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500'
    : 'pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500'
)

const inputClass = computed(() =>
  isCompact.value
    ? 'w-full min-h-9 rounded-xl border-0 bg-sky-50/80 py-1.5 pl-9 pr-3 text-xs font-medium text-slate-900 shadow-inner ring-1 ring-slate-200/60 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-400 dark:bg-slate-800/80 dark:text-white dark:ring-slate-700 dark:placeholder:text-slate-500 dark:focus:ring-primary-500'
    : 'w-full rounded-2xl border-0 bg-sky-50/80 py-3 pl-10 pr-4 text-sm font-medium text-slate-900 shadow-inner ring-1 ring-slate-200/60 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-400 dark:bg-slate-800/80 dark:text-white dark:ring-slate-700 dark:placeholder:text-slate-500 dark:focus:ring-primary-500'
)
</script>

<template>
  <div :class="rootClass">
    <span :class="iconWrapClass">
      <AppLucideIcon
        :name="iconName"
        :size="iconSize"
      />
    </span>
    <input
      :id="id"
      v-model="model"
      type="search"
      autocomplete="off"
      :placeholder="placeholder"
      :class="inputClass"
      v-bind="{ ...attrs, class: undefined }"
    >
  </div>
</template>
