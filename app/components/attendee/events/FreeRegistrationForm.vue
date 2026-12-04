<script setup lang="ts">
/**
 * Naming alias for attendee free-registration attendee rows.
 */
import AttendeeSlotsForm from './AttendeeSlotsForm.vue'
import type { AttendeeSlotInput } from '~/composables/useAttendeeEventBooking'

defineProps<{
  attendees: AttendeeSlotInput[]
  disabled?: boolean
}>()

defineEmits<{
  'update:attendees': [value: AttendeeSlotInput[]]
}>()
</script>

<template>
  <AttendeeSlotsForm
    :attendees="attendees"
    :disabled="disabled"
    @update:attendees="$emit('update:attendees', $event)"
  />
</template>
