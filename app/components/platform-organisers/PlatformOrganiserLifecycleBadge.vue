<script setup lang="ts">
import { lifecycleMeta } from '~/utils/platformOrganiser'

const props = withDefaults(defineProps<{
  lifecycle: string
  size?: 'xs' | 'sm'
}>(), { size: 'sm' })

const meta = computed(() => lifecycleMeta(props.lifecycle))
</script>

<template>
  <span
    class="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-semibold"
    :class="[meta.badge, size === 'xs' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-xs']"
    :title="meta.description"
  >
    <span class="size-1.5 rounded-full" :class="meta.dot" />
    {{ meta.label }}
  </span>
</template>
