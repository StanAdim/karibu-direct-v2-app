<script setup lang="ts">
/**
 * Booking requests that are not tickets yet: waiting for payment, waiting for the organiser,
 * or declined. Confirmed requests turn into tickets and leave this list.
 */
import { computed, onMounted, ref } from 'vue'
import AppButton from '~/components/ui/AppButton.vue'
import AppModal from '~/components/common/AppModal.vue'
import CheckoutPanel from '~/components/attendee/events/CheckoutPanel.vue'
import type { CheckoutOrderPayload } from '~/composables/useCheckout'
import { formatMoney } from '~/utils/money'
import { unwrapList } from '~/utils/unwrapApiResource'

const emit = defineEmits<{
  /** An organiser confirmed a request, so the ticket list should reload. */
  confirmed: []
}>()

const api = useApi()
const orders = ref<CheckoutOrderPayload[]>([])
const loading = ref(false)
const openOrderId = ref<string | null>(null)
const modalOpen = computed({
  get: () => openOrderId.value != null,
  set: (v: boolean) => {
    if (!v) {
      openOrderId.value = null
      void load()
    }
  }
})

const RECENT_DAYS = 30

const visible = computed(() => {
  const cutoff = Date.now() - RECENT_DAYS * 86_400_000
  return orders.value.filter((o) => {
    if (o.status === 'requested') return true
    const created = o.created_at ? new Date(o.created_at).getTime() : 0
    return o.status === 'declined' && created >= cutoff
  })
})

async function load(): Promise<void> {
  loading.value = true
  try {
    const raw = await api.get<unknown>('/orders/me?status=requested&status=declined', { suppressErrorToast: true })
    orders.value = unwrapList<CheckoutOrderPayload>(raw).data
  }
  catch {
    orders.value = []
  }
  finally {
    loading.value = false
  }
}

function pill(o: CheckoutOrderPayload): { label: string, cls: string } {
  if (o.status === 'declined') {
    return { label: 'Declined', cls: 'bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-200' }
  }
  if (o.manual?.payment_report) {
    return { label: 'Awaiting confirmation', cls: 'bg-sky-100 text-sky-800 dark:bg-sky-950/50 dark:text-sky-200' }
  }
  return { label: 'Awaiting payment', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200' }
}

function actionLabel(o: CheckoutOrderPayload): string {
  if (o.status === 'declined') return 'View details'
  return o.manual?.payment_report ? 'View status' : 'Pay & confirm'
}

function seats(o: CheckoutOrderPayload): number {
  return (o.items ?? []).reduce((n, it) => n + it.quantity, 0)
}

function onPaid() {
  emit('confirmed')
}

defineExpose({ load })
onMounted(() => { void load() })
</script>

<template>
  <section v-if="visible.length" class="space-y-3" aria-labelledby="booking-requests-heading">
    <div class="flex items-center justify-between gap-3">
      <div>
        <h2 id="booking-requests-heading" class="text-lg font-bold text-slate-900 dark:text-white">
          Booking requests
        </h2>
        <p class="text-sm text-slate-600 dark:text-slate-400">
          These become tickets once the organiser confirms your payment.
        </p>
      </div>
    </div>

    <ul class="space-y-3">
      <li
        v-for="o in visible"
        :key="o.id"
        class="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900"
      >
        <div class="min-w-0 space-y-1">
          <div class="flex flex-wrap items-center gap-2">
            <NuxtLink
              v-if="o.event_id"
              :to="`/attendee/events/${o.event_id}`"
              class="truncate font-bold text-slate-900 hover:text-primary-600 dark:text-white dark:hover:text-primary-400"
            >
              {{ o.event_title || 'Event' }}
            </NuxtLink>
            <span :class="['rounded-full px-2.5 py-0.5 text-[11px] font-bold', pill(o).cls]">
              {{ pill(o).label }}
            </span>
          </div>
          <p class="text-sm text-slate-600 dark:text-slate-400">
            {{ seats(o) }} ticket{{ seats(o) === 1 ? '' : 's' }} · {{ formatMoney(o.total, o.currency) }}
            <span class="font-mono text-xs text-slate-400"> · {{ o.reference }}</span>
          </p>
        </div>
        <AppButton
          :color="o.status === 'requested' && !o.manual?.payment_report ? 'primary' : 'neutral'"
          size="sm"
          class="shrink-0"
          @click="openOrderId = o.id"
        >
          {{ actionLabel(o) }}
        </AppButton>
      </li>
    </ul>

    <AppModal v-model="modalOpen" max-width="lg" align="top">
      <CheckoutPanel
        v-if="openOrderId"
        embedded
        :order-id="openOrderId"
        @paid="onPaid"
        @close="modalOpen = false"
      />
    </AppModal>
  </section>
</template>
