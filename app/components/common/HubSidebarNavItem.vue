<script setup lang="ts">
withDefaults(
  defineProps<{
    to: string
    icon: string
    label: string
    active?: boolean
    accent?: boolean
    collapsed?: boolean
    locked?: boolean
  }>(),
  {
    active: false,
    accent: false,
    collapsed: false,
    locked: false
  }
)

const emit = defineEmits<{
  click: []
}>()

function itemClasses(active: boolean, accent: boolean, locked: boolean) {
  if (locked && active) {
    return 'bg-amber-50 font-semibold text-amber-900 ring-1 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-100 dark:ring-amber-900/50'
  }
  if (locked) {
    return 'font-medium text-amber-800/80 hover:bg-amber-50 hover:text-amber-950 dark:text-amber-200/80 dark:hover:bg-amber-950/30 dark:hover:text-amber-50'
  }
  if (active) {
    return 'bg-white text-primary-600 font-semibold shadow-md ring-1 ring-primary-500/15 dark:bg-slate-800 dark:text-primary-400 dark:ring-slate-700'
  }
  if (accent) {
    return 'font-medium text-primary-600 ring-1 ring-dashed ring-primary-500/25 hover:bg-primary-500/5 hover:shadow-sm hover:ring-primary-500/40 dark:text-primary-400 dark:ring-primary-500/20'
  }
  return 'font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 hover:shadow-sm dark:text-slate-400 dark:hover:bg-slate-800/80 dark:hover:text-white'
}

function iconWellClasses(active: boolean, accent: boolean, locked: boolean) {
  if (locked) {
    return 'bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-200'
  }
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
      itemClasses(active, accent, locked)
    ]"
    :title="locked ? `${label} is unavailable while the subscription is inactive` : (collapsed ? label : undefined)"
    @click="emit('click')"
  >
    <span
      :class="[
        'absolute left-0 top-1/2 w-1 -translate-y-1/2 rounded-full',
        locked ? 'bg-amber-500' : 'bg-primary-500',
        'origin-center transition-transform duration-200 ease-out motion-reduce:transition-none',
        active ? 'h-5 scale-y-100' : 'h-5 scale-y-0 group-hover:scale-y-75'
      ]"
    />
    <span
      :class="[
        'flex size-8 shrink-0 items-center justify-center rounded-xl',
        'transition-all duration-200 ease-out motion-reduce:transition-none motion-reduce:transform-none',
        'group-hover:scale-110 group-hover:-rotate-6 group-active:scale-95 group-active:rotate-0',
        iconWellClasses(active, accent, locked)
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
    <AppLucideIcon
      v-if="locked && !collapsed"
      name="i-lucide-lock"
      :size="14"
      class="shrink-0 text-amber-600 dark:text-amber-300"
    />
  </NuxtLink>
</template>
