<script setup lang="ts">
withDefaults(defineProps<{
  variant?: 'page' | 'cta'
}>(), {
  variant: 'page',
})
</script>

<template>
  <div
    class="pointer-events-none overflow-hidden"
    aria-hidden="true"
  >
    <template v-if="variant === 'page'">
      <div class="motion-orb motion-orb--a motion-float-slow" />
      <div class="motion-orb motion-orb--b motion-float-slower" />
      <div class="motion-orb motion-orb--c motion-drift" />
    </template>
    <template v-else>
      <div class="motion-cta-blob motion-cta-blob--left motion-float-slow" />
      <div class="motion-cta-blob motion-cta-blob--right motion-float-slower" />
      <div class="motion-cta-dots" />
    </template>
  </div>
</template>
