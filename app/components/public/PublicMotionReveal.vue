<script setup lang="ts">
import type { MotionRevealVariant } from '~/composables/useMotionReveal'

const props = withDefaults(defineProps<{
  tag?: string
  variant?: MotionRevealVariant
  delay?: number
  once?: boolean
  rootMargin?: string
}>(), {
  tag: 'div',
  variant: 'fade-up',
  delay: 0,
  once: true,
  rootMargin: '0px 0px -10% 0px',
})

const el = ref<HTMLElement | null>(null)
const { visible, armed, reduceMotion } = useMotionReveal(el, {
  once: props.once,
  rootMargin: props.rootMargin,
})
</script>

<template>
  <component
    :is="tag"
    ref="el"
    class="motion-reveal"
    :class="{ 'is-visible': visible || reduceMotion, 'is-armed': armed }"
    :data-motion="variant"
    :style="delay ? { '--motion-delay': `${delay}ms` } : undefined"
  >
    <slot />
  </component>
</template>
