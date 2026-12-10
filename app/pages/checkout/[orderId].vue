<script setup lang="ts">
import CheckoutPanel from '~/components/attendee/events/CheckoutPanel.vue'

definePageMeta({
  layout: 'attendee',
  middleware: 'attendee',
})

const route = useRoute()
const orderId = computed(() => String(route.params.orderId ?? ''))
</script>

<template>
  <CheckoutPanel :order-id="orderId" />
</template>
