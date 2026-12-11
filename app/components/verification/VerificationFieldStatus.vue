<script setup lang="ts">
import type { VerificationChannel } from '~/types'

interface Props {
  channel: VerificationChannel
}

const props = defineProps<Props>()
const store = useVerificationStore()

const status = computed(() => store.status?.[props.channel] ?? null)
</script>

<template>
  <span
    v-if="status?.enabled"
    class="inline-flex flex-wrap items-center gap-2"
  >
    <VerificationBadge :status="status" />
    <button
      v-if="status.action_required && status.has_value"
      type="button"
      class="text-xs font-semibold text-primary-600 underline-offset-2 hover:underline dark:text-primary-400"
      @click="store.openModal(channel, 'verify')"
    >
      Verify now
    </button>
  </span>
</template>
