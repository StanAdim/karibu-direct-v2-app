<script setup lang="ts">
/**
 * Naming alias for checkout/order preview summary on the event page.
 */
import BookingSummary from './BookingSummary.vue'
import type { TicketType } from '~/types'

defineProps<{
  lines: { ticket_type_id: string; quantity: number }[]
  typesById: Map<string, TicketType>
  feeNote?: string
  dense?: boolean
}>()
</script>

<template>
  <BookingSummary
    :lines="lines"
    :types-by-id="typesById"
    :fee-note="feeNote"
    :dense="dense"
  />
</template>
