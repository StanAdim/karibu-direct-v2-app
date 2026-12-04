<script setup lang="ts">
import { formatMoney } from '~/utils/money'
import type { BillingCycle, SubscriptionPlan } from '~/types'

definePageMeta({
  layout: 'organizer',
  middleware: 'organizer'
})

const store = useSubscriptionStore()
const router = useRouter()
const notifications = useNotifications()
const cycle = ref<BillingCycle>('monthly')
const selectedAddOns = ref<string[]>([])
const working = ref(false)

onMounted(async () => {
  await Promise.all([
    store.fetchPublicCatalog(),
    store.fetchCurrent().catch(() => null),
    store.fetchInvoices(),
    store.fetchNotices()
  ])
})

const current = computed(() => store.current)
const plans = computed(() => store.catalog?.plans || [])
const addons = computed(() => store.catalog?.add_ons || [])
const features = computed(() => store.catalog?.features || [])

function priceFor(plan: SubscriptionPlan) {
  return cycle.value === 'annual' ? plan.annual_price : plan.monthly_price
}

function hasFeature(plan: SubscriptionPlan, key: string) {
  return Boolean(plan.entitlements?.features?.[key])
}

function limitLabel(plan: SubscriptionPlan, key: string) {
  const value = plan.entitlements?.limits?.[key]
  return value == null ? 'Unlimited' : String(value)
}

async function choosePlan(plan: SubscriptionPlan) {
  working.value = true
  try {
    const result = await store.checkout({
      plan_id: plan.id,
      billing_cycle: cycle.value,
      add_on_ids: selectedAddOns.value
    })
    if (result.payment_required) {
      await store.initiatePayment(result.order_id, 'stub')
      await router.push(`/organizer/billing/checkout/${result.order_id}`)
      return
    }
    await store.fetchCurrent()
    await store.fetchWorkspace()
    notifications.success({
      title: result.status === 'scheduled' ? 'Change scheduled' : 'Plan updated',
      description: result.status === 'scheduled'
        ? 'The downgrade takes effect at the end of the current period.'
        : 'Your subscription is active.'
    })
  }
  finally {
    working.value = false
  }
}

async function cancel() {
  working.value = true
  try {
    await store.cancelAtPeriodEnd()
    notifications.success({ title: 'Cancellation scheduled' })
  }
  finally {
    working.value = false
  }
}

async function markRead(id: string) {
  const api = useApi()
  await api.post(`/organizer/subscription/notices/${id}/read`, {})
  await store.fetchNotices()
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
      <div>
        <h1 class="text-2xl font-bold text-slate-900 dark:text-white">
          Billing
        </h1>
        <p class="mt-1 text-sm text-slate-500">
          Compare packages, track usage, and manage renewals from one place.
        </p>
      </div>
      <div class="inline-flex rounded-full bg-slate-100 p-1 dark:bg-slate-800">
        <button
          class="rounded-full px-4 py-1.5 text-sm font-bold"
          :class="cycle === 'monthly' ? 'bg-white shadow-sm dark:bg-slate-700' : 'text-slate-500'"
          type="button"
          @click="cycle = 'monthly'"
        >
          Monthly
        </button>
        <button
          class="rounded-full px-4 py-1.5 text-sm font-bold"
          :class="cycle === 'annual' ? 'bg-white shadow-sm dark:bg-slate-700' : 'text-slate-500'"
          type="button"
          @click="cycle = 'annual'"
        >
          Annual
        </button>
      </div>
    </div>

    <section
      v-if="current"
      class="rounded-2xl border border-primary-500/15 bg-white p-5 shadow-sm dark:bg-slate-900"
    >
      <div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p class="text-xs font-bold uppercase tracking-wide text-primary-500">
            Current plan
          </p>
          <h2 class="mt-1 text-xl font-bold text-slate-900 dark:text-white">
            {{ current.plan.name }}
          </h2>
          <p class="text-sm capitalize text-slate-500">
            {{ current.status.replace('_', ' ') }} · {{ current.billing_cycle }} · renews
            {{ new Date(current.current_period_end).toLocaleDateString() }}
          </p>
        </div>
        <AppButton
          v-if="!current.cancel_at_period_end"
          color="neutral"
          :disabled="working"
          type="button"
          @click="cancel"
        >
          Cancel at period end
        </AppButton>
      </div>
      <div class="mt-5 grid gap-3 sm:grid-cols-3">
        <div
          v-for="metric in current.usage"
          :key="metric.key"
          class="rounded-xl bg-slate-50 p-4 dark:bg-slate-800"
        >
          <p class="text-xs font-bold uppercase text-slate-400">
            {{ metric.label }}
          </p>
          <p class="mt-1 text-lg font-bold">
            {{ metric.used }}
            <span class="text-sm font-medium text-slate-400">/ {{ metric.limit ?? '∞' }}</span>
          </p>
          <div
            v-if="metric.percent != null"
            class="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
          >
            <div
              class="h-full rounded-full"
              :class="metric.warning ? 'bg-amber-500' : 'bg-primary-500'"
              :style="{ width: `${Math.min(100, metric.percent)}%` }"
            />
          </div>
        </div>
      </div>
    </section>

    <section
      v-if="store.notices.length"
      class="space-y-2"
    >
      <article
        v-for="notice in store.notices"
        :key="notice.id"
        class="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm dark:border-slate-800 dark:bg-slate-900"
      >
        <div class="flex items-start justify-between gap-3">
          <div>
            <p class="font-bold">
              {{ notice.title }}
            </p>
            <p class="text-slate-500">
              {{ notice.body }}
            </p>
          </div>
          <button
            v-if="!notice.read_at"
            class="text-xs font-bold text-primary-600"
            type="button"
            @click="markRead(notice.id)"
          >
            Dismiss
          </button>
        </div>
      </article>
    </section>

    <section class="grid gap-4 lg:grid-cols-3">
      <article
        v-for="plan in plans"
        :key="plan.id"
        class="flex flex-col rounded-2xl border bg-white p-5 shadow-sm dark:bg-slate-900"
        :class="current?.plan.id === plan.id ? 'border-primary-500' : 'border-slate-200/80 dark:border-slate-800'"
      >
        <p class="text-lg font-bold text-slate-900 dark:text-white">
          {{ plan.name }}
        </p>
        <p class="mt-1 min-h-10 text-sm text-slate-500">
          {{ plan.tagline }}
        </p>
        <p class="mt-4 text-3xl font-bold">
          {{ formatMoney(priceFor(plan), plan.currency) }}
          <span class="text-sm font-medium text-slate-400">/{{ cycle === 'annual' ? 'yr' : 'mo' }}</span>
        </p>
        <p class="mt-2 text-xs text-slate-500">
          {{ limitLabel(plan, 'max_events') }} events ·
          {{ limitLabel(plan, 'max_attendees_per_event') }} attendees/event ·
          {{ plan.transaction_fee_percent }}% ticket fee
        </p>
        <ul class="mt-4 flex-1 space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
          <li
            v-for="feature in features.filter(item => hasFeature(plan, item.key))"
            :key="feature.key"
          >
            {{ feature.label }}
          </li>
        </ul>
        <AppButton
          class="mt-5"
          :color="current?.plan.id === plan.id ? 'neutral' : undefined"
          :disabled="working"
          type="button"
          @click="choosePlan(plan)"
        >
          {{ current?.plan.id === plan.id ? 'Renew' : 'Choose plan' }}
        </AppButton>
      </article>
    </section>

    <section
      v-if="addons.length"
      class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
    >
      <h2 class="font-bold">
        Optional add-ons
      </h2>
      <div class="mt-3 grid gap-3 md:grid-cols-3">
        <label
          v-for="addon in addons"
          :key="addon.id"
          class="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700"
        >
          <input
            v-model="selectedAddOns"
            :value="addon.id"
            type="checkbox"
          >
          <span>
            <span class="block font-semibold">{{ addon.name }}</span>
            <span class="block text-xs text-slate-500">{{ addon.description }}</span>
            <span class="mt-1 block text-sm font-bold">{{ formatMoney(cycle === 'annual' ? addon.annual_price : addon.monthly_price, addon.currency) }}</span>
          </span>
        </label>
      </div>
    </section>

    <section class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <h2 class="font-bold">
        Invoices
      </h2>
      <div
        v-if="!store.invoices.length"
        class="mt-3 text-sm text-slate-500"
      >
        No subscription invoices yet.
      </div>
      <div
        v-else
        class="mt-3 overflow-x-auto"
      >
        <table class="min-w-full text-left text-sm">
          <thead class="text-xs uppercase text-slate-400">
            <tr>
              <th class="py-2">
                Date
              </th>
              <th class="py-2">
                Plan
              </th>
              <th class="py-2">
                Total
              </th>
              <th class="py-2">
                Status
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="invoice in store.invoices"
              :key="invoice.order_id"
              class="border-t border-slate-100 dark:border-slate-800"
            >
              <td class="py-2">
                {{ new Date(invoice.created_at).toLocaleDateString() }}
              </td>
              <td class="py-2">
                {{ invoice.plan_name }}
              </td>
              <td class="py-2">
                {{ formatMoney(invoice.total, invoice.currency) }}
              </td>
              <td class="py-2 capitalize">
                {{ invoice.status }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>
