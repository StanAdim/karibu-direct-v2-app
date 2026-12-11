<script setup lang="ts">
import type { OrganiserHealthLevel } from '~/types/platformOrganiser'
import { HEALTH_META } from '~/utils/platformOrganiser'

const props = defineProps<{
  level: OrganiserHealthLevel
  score?: number
}>()

const meta = computed(() => HEALTH_META[props.level] ?? HEALTH_META.inactive)
</script>

<template>
  <span
    class="inline-flex items-center gap-2 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold"
    :class="meta.badge"
  >
    {{ meta.label }}
    <span v-if="score !== undefined" class="tabular-nums opacity-70">{{ score }}</span>
  </span>
</template>
