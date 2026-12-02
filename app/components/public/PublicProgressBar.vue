<script setup lang="ts">
const props = withDefaults(defineProps<{
  value: number
  max?: number
}>(), {
  max: 100,
})

const root = ref<HTMLElement | null>(null)
const on = ref(false)
const prefersReducedMotion = usePreferredReducedMotion()

const ratio = computed(() => {
  const max = props.max || 1
  return Math.max(0, Math.min(1, props.value / max))
})

let observer: IntersectionObserver | null = null

onMounted(() => {
  if (prefersReducedMotion.value === 'reduce') {
    on.value = true
    return
  }
  const node = root.value
  if (!node || typeof IntersectionObserver === 'undefined') {
    on.value = true
    return
  }
  observer = new IntersectionObserver(([entry]) => {
    if (entry?.isIntersecting) {
      on.value = true
      observer?.disconnect()
    }
  }, { threshold: 0.4 })
  observer.observe(node)
})

onUnmounted(() => observer?.disconnect())
</script>

<template>
  <div
    ref="root"
    class="public-progress"
    :class="{ 'is-on': on }"
    :style="{ '--progress': String(ratio) }"
    role="progressbar"
    :aria-valuenow="Math.round(ratio * 100)"
    aria-valuemin="0"
    aria-valuemax="100"
  >
    <div class="public-progress__bar" />
  </div>
</template>
