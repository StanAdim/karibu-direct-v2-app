<script setup lang="ts">
import { computed } from 'vue'
import type { Session } from '~/types'
import type { TicketScanConfirmation } from '~/types'

const props = defineProps<{
  modelValue: boolean
  session: Session | null
  eventId?: string
  loading?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  submit: [payload: TicketScanConfirmation]
}>()

const isOpen = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value),
})
</script>

<template>
  <TicketCheckInScanner
    v-model="isOpen"
    mode="session"
    :event-id="eventId"
    :subtitle="session?.title"
    :loading="loading"
    @confirm="emit('submit', $event)"
  />
</template>
