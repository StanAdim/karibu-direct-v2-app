<script setup lang="ts">
import { NuxtLink } from '#components'
import { computed } from 'vue'

interface Props {
  color?: 'primary' | 'neutral' | 'danger' | 'success'
  size?: 'sm' | 'md'
  /** Former Material Symbols ligature or any key handled by `~/utils/icons` */
  icon?: string
  iconPosition?: 'left' | 'right'
  type?: 'button' | 'submit' | 'reset'
  block?: boolean
  /** When set, renders as NuxtLink instead of button (for navigation CTAs). */
  to?: string
}

const props = withDefaults(defineProps<Props>(), {
  color: 'primary',
  size: 'md',
  iconPosition: 'left',
  type: 'button',
  block: false
})

const isLink = computed(() => Boolean(props.to))
/** String `'NuxtLink'` does not reliably resolve with `<component :is>`; use the concrete component. */
const tag = computed((): 'button' | typeof NuxtLink =>
  isLink.value ? NuxtLink : 'button'
)

type ButtonColor = NonNullable<Props['color']>
type ButtonSize = NonNullable<Props['size']>

const colorClasses: Record<ButtonColor, string> = {
  primary: 'bg-primary-500 text-white shadow-lg shadow-primary-500/30 hover:bg-primary-600 hover:shadow-xl hover:shadow-primary-500/40',
  neutral: 'bg-slate-100 text-slate-800 shadow-sm hover:bg-slate-200 hover:shadow-md dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700',
  danger: 'bg-red-500 text-white shadow-lg shadow-red-500/30 hover:bg-red-600 hover:shadow-xl hover:shadow-red-500/40',
  success: 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/30 hover:bg-emerald-600 hover:shadow-xl hover:shadow-emerald-500/40'
}

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'px-3 py-2 text-xs gap-1.5',
  md: 'px-4 py-2 text-sm gap-2'
}

</script>

<template>
  <component
    :is="tag"
    :type="isLink ? undefined : props.type"
    :to="isLink ? props.to : undefined"
    :class="[
      'ui-pressable inline-flex items-center rounded-xl font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary-400 disabled:opacity-60 disabled:cursor-not-allowed disabled:pointer-events-none no-underline',
      sizeClasses[props.size],
      colorClasses[props.color],
      props.block ? 'w-full justify-center' : ''
    ]"
    v-bind="$attrs"
  >
    <AppLucideIcon
      v-if="props.icon && props.iconPosition === 'left'"
      :name="props.icon"
      :class="props.size === 'sm' ? 'text-sm' : 'text-base'"
      :size="props.size === 'sm' ? 16 : 18"
    />

    <span>
      <slot />
    </span>

    <AppLucideIcon
      v-if="props.icon && props.iconPosition === 'right'"
      :name="props.icon"
      :class="props.size === 'sm' ? 'text-sm' : 'text-base'"
      :size="props.size === 'sm' ? 16 : 18"
    />
  </component>
</template>
