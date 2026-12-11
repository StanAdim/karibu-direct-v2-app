<script setup lang="ts">
import type { ChannelVerificationStatus } from '~/types'

interface Props {
  status?: ChannelVerificationStatus | null
}

const props = defineProps<Props>()

/** Nothing to show while the admin has this channel switched off. */
const visible = computed(() => Boolean(props.status?.enabled))
</script>

<template>
  <span
    v-if="visible && status"
    :class="[
      'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold',
      status.verified
        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
        : 'bg-red-100 text-red-800 dark:bg-red-950/50 dark:text-red-300'
    ]"
  >
    <AppLucideIcon
      :name="status.verified ? 'i-lucide-check-circle' : 'i-lucide-alert-triangle'"
      class="text-xs"
    />
    {{ status.verified ? 'Verified' : 'Not verified' }}
  </span>
</template>
