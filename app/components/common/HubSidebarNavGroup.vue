<script setup lang="ts">
import HubSidebarNavItem from '~/components/common/HubSidebarNavItem.vue'

const props = withDefaults(
  defineProps<{
    /** Path used when the rail is collapsed (first child). */
    to: string
    icon: string
    label: string
    active?: boolean
    accent?: boolean
    collapsed?: boolean
    locked?: boolean
    open?: boolean
  }>(),
  {
    active: false,
    accent: false,
    collapsed: false,
    locked: false,
    open: false
  }
)

const emit = defineEmits<{
  toggle: []
  click: []
}>()

const headerClasses = computed(() => {
  if (props.locked) {
    return 'font-medium text-amber-800/80 hover:bg-amber-50 hover:text-amber-950 dark:text-amber-200/80 dark:hover:bg-amber-950/30 dark:hover:text-amber-50'
  }
  if (props.active) {
    return 'font-semibold text-primary-600 dark:text-primary-400'
  }
  if (props.accent) {
    return 'font-medium text-primary-600 dark:text-primary-400'
  }
  return 'font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 hover:shadow-sm dark:text-slate-400 dark:hover:bg-slate-800/80 dark:hover:text-white'
})

const iconWellClasses = computed(() => {
  if (props.locked) return 'bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-200'
  if (props.active || props.accent) return 'bg-primary-500/10 text-primary-600 dark:text-primary-400'
  return 'bg-slate-100 text-slate-500 group-hover:bg-primary-500/10 group-hover:text-primary-600 dark:bg-slate-800 dark:text-slate-400 dark:group-hover:text-primary-400'
})
</script>

<template>
  <!-- Collapsed rail: behave like a normal item that opens the first child. -->
  <HubSidebarNavItem
    v-if="collapsed"
    :to="to"
    :icon="icon"
    :label="label"
    :active="active"
    :accent="accent"
    :locked="locked"
    collapsed
    @click="emit('click')"
  />

  <div
    v-else
    class="flex flex-col"
  >
    <button
      type="button"
      :aria-expanded="open"
      :class="[
        'group relative flex w-full items-center gap-3 rounded-2xl px-2.5 py-2 text-left text-sm',
        'transition-all duration-200 ease-out',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40',
        'motion-reduce:transition-none',
        headerClasses
      ]"
      @click="emit('toggle')"
    >
      <span
        :class="[
          'flex size-8 shrink-0 items-center justify-center rounded-xl transition-all duration-200 ease-out',
          iconWellClasses
        ]"
      >
        <AppLucideIcon
          :name="icon"
          :size="18"
        />
      </span>
      <span class="min-w-0 flex-1 truncate">
        {{ label }}
      </span>
      <AppLucideIcon
        name="i-lucide-chevron-down"
        :size="16"
        :class="['shrink-0 text-slate-400 transition-transform duration-200', open ? 'rotate-180' : '']"
      />
    </button>

    <div
      v-show="open"
      class="ml-[1.375rem] mt-0.5 flex flex-col gap-0.5 border-l border-primary-500/20 pl-2"
    >
      <slot />
    </div>
  </div>
</template>
