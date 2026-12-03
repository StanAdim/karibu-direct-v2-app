<script setup lang="ts">
withDefaults(
  defineProps<{
    to: string
    icon: string
    label: string
    active?: boolean
    accent?: boolean
    collapsed?: boolean
  }>(),
  {
    active: false,
    accent: false,
    collapsed: false
  }
)

const emit = defineEmits<{
  click: []
}>()

function itemClasses(active: boolean, accent: boolean) {
  if (active) {
    return 'bg-white text-primary-600 font-semibold shadow-md ring-1 ring-primary-500/15 dark:bg-slate-800 dark:text-primary-400 dark:ring-slate-700'
  }
  if (accent) {
    return 'font-medium text-primary-600 ring-1 ring-dashed ring-primary-500/25 hover:bg-primary-500/5 hover:shadow-sm hover:ring-primary-500/40 dark:text-primary-400 dark:ring-primary-500/20'
  }
  return 'font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 hover:shadow-sm dark:text-slate-400 dark:hover:bg-slate-800/80 dark:hover:text-white'
}

function iconWellClasses(active: boolean, accent: boolean) {
  if (active) {
    return 'bg-primary-500/10 text-primary-600 dark:text-primary-400'
  }
  if (accent) {
    return 'bg-primary-500/10 text-primary-600 dark:text-primary-400'
  }
  return 'bg-slate-100 text-slate-500 group-hover:bg-primary-500/10 group-hover:text-primary-600 dark:bg-slate-800 dark:text-slate-400 dark:group-hover:text-primary-400'
}
</script>

<template>
  <NuxtLink
    :to="to"
    :class="[
      'group relative flex items-center rounded-2xl px-2.5 py-2 text-sm',
      'transition-all duration-200 ease-out will-change-transform',
      'hover:-translate-y-px active:translate-y-0 active:scale-[0.97]',
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40',
      'motion-reduce:transition-none motion-reduce:transform-none',
      collapsed ? 'justify-center' : 'gap-3',
      itemClasses(active, accent)
    ]"
    :title="collapsed ? label : undefined"
    @click="emit('click')"
  >
    <span
      :class="[
        'absolute left-0 top-1/2 w-1 -translate-y-1/2 rounded-full bg-primary-500',
        'origin-center transition-transform duration-200 ease-out motion-reduce:transition-none',
        active ? 'h-5 scale-y-100' : 'h-5 scale-y-0 group-hover:scale-y-75'
      ]"
    />
    <span
      :class="[
        'flex size-8 shrink-0 items-center justify-center rounded-xl',
        'transition-all duration-200 ease-out motion-reduce:transition-none motion-reduce:transform-none',
        'group-hover:scale-110 group-hover:-rotate-6 group-active:scale-95 group-active:rotate-0',
        iconWellClasses(active, accent)
      ]"
    >
      <AppLucideIcon :name="icon" :size="18" />
    </span>
    <span
      v-if="!collapsed"
      class="min-w-0 flex-1 truncate transition-transform duration-200 ease-out group-hover:translate-x-0.5 motion-reduce:transform-none"
    >
      {{ label }}
    </span>
  </NuxtLink>
</template>
