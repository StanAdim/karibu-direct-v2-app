<script setup lang="ts">
import { formatMoney } from '~/utils/money'

definePageMeta({
  layout: 'organizer',
  middleware: 'organizer'
})

const route = useRoute()
const router = useRouter()
const api = useApi()
const store = useSubscriptionStore()
const notifications = useNotifications()
const paying = ref(false)
const order = ref<{
  id: string
  status: string
  total: number
  currency: string
  expires_at: string
} | null>(null)

const orderId = computed(() => String(route.params.orderId || ''))

async function refresh() {
  const raw = await api.get<unknown>(`/orders/${orderId.value}`)
  const data = (raw as { data?: typeof order.value })?.data ?? (raw as typeof order.value)
  order.value = data
  if (data?.status === 'paid') {
    notifications.success({ title: 'Subscription payment confirmed' })
    await store.fetchCurrent()
    await store.fetchWorkspace()
    await router.replace('/organizer/billing')
  }
}

async function pay() {
  paying.value = true
  try {
    await store.initiatePayment(orderId.value, 'stub')
    await store.completeStub(orderId.value)
    await refresh()
  }
  finally {
    paying.value = false
  }
}

onMounted(() => {
  void refresh()
})
</script>

<template>
  <div class="mx-auto max-w-lg space-y-4">
    <h1 class="text-2xl font-bold text-slate-900 dark:text-white">
      Complete subscription payment
    </h1>
    <p class="text-sm text-slate-500">
      Confirm the stub payment to activate or renew your plan. Production payments use the same checkout and webhook flow as ticket sales.
    </p>
    <div
      v-if="order"
      class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
    >
      <p class="text-sm text-slate-500">
        Amount due
      </p>
      <p class="mt-1 text-3xl font-bold">
        {{ formatMoney(order.total, order.currency) }}
      </p>
      <p class="mt-2 text-xs uppercase tracking-wide text-slate-400">
        Status: {{ order.status }}
      </p>
      <AppButton
        class="mt-5"
        :disabled="order.status === 'paid'"
        :loading="paying"
        type="button"
        @click="pay"
      >
        Pay with test checkout
      </AppButton>
    </div>
  </div>
</template>
