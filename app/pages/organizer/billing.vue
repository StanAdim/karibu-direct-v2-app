<script setup lang="ts">
import AppModal from '~/components/common/AppModal.vue'
import type { SubscriptionPlan } from '~/types'

definePageMeta({
  layout: 'organizer',
  middleware: ['organizer', 'org-permission'],
  orgPermission: 'org.billing.view'
})

const store = useSubscriptionStore()
const { canManageBilling } = useSubscriptionAccess()
const { formatMoney } = useDisplayMoney()
const router = useRouter()
const notifications = useNotifications()
const validityMonths = ref(12)
const termChoices = [3, 6, 12]
const extraCredits = ref(1)
const promoCode = ref('')
const selectedAddOns = ref<string[]>([])
const working = ref(false)

onMounted(async () => {
  await Promise.all([
    store.fetchPublicCatalog(),
    store.fetchCurrent().catch(() => null),
    store.fetchInvoices(),
    store.fetchNotices(),
    store.fetchCreditHistory().catch(() => [])
  ])
})

const invoiceTable = useClientTablePage(computed(() => store.invoices), 10)
const current = computed(() => store.current)
const plans = computed(() => store.catalog?.plans || [])
const addons = computed(() => store.catalog?.add_ons || [])
const features = computed(() => store.catalog?.features || [])
const detailsPlan = ref<SubscriptionPlan | null>(null)
const FEATURE_PREVIEW_COUNT = 4

function planFeatures(plan: SubscriptionPlan) {
  return features.value.filter(item => hasFeature(plan, item.key))
}

function previewFeatures(plan: SubscriptionPlan) {
  return planFeatures(plan).slice(0, FEATURE_PREVIEW_COUNT)
}

function optionFor(plan: SubscriptionPlan, months = validityMonths.value) {
  return (plan.validity_options || []).find(option => option.months === months && option.enabled !== false)
}

function termAvailable(plan: SubscriptionPlan) {
  if (!plan.validity_options?.length) return true
  return Boolean(optionFor(plan))
}

function priceFor(plan: SubscriptionPlan) {
  const option = optionFor(plan)
  if (option) return Number(option.price)
  if (validityMonths.value >= 12) return Number(plan.annual_price)
  return Number(plan.monthly_price)
}

function allowanceLabel(plan: SubscriptionPlan) {
  if (plan.event_allowance == null) return limitLabel(plan, 'max_events')
  return String(plan.event_allowance)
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
      billing_cycle: validityMonths.value >= 12 ? 'annual' : 'monthly',
      validity_months: validityMonths.value,
      add_on_ids: selectedAddOns.value,
      promo_code: promoCode.value || undefined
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

async function buyCredits() {
  working.value = true
  try {
    const result = await store.checkout({
      action: 'buy_credits',
      extra_credits: extraCredits.value,
      promo_code: promoCode.value || undefined
    })
    if (result.payment_required) {
      await store.initiatePayment(result.order_id, 'stub')
      await router.push(`/organizer/billing/checkout/${result.order_id}`)
      return
    }
    await store.fetchCurrent()
    await store.fetchCreditHistory()
    notifications.success({ title: 'Event credits added' })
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
          Pay a one-time onboarding fee, then buy event credits for a 3, 6, or 12 month term.
          Drafts are free. One credit is used when an event is published. Published events stay available after the term ends.
        </p>
        <p
          v-if="!canManageBilling"
          class="mt-2 text-sm text-slate-600 dark:text-slate-300"
        >
          Renewals and plan changes are available to organisation administrators. You can review the current subscription here.
        </p>
      </div>
      <div class="inline-flex rounded-full bg-slate-100 p-1 dark:bg-slate-800">
        <button
          v-for="months in termChoices"
          :key="months"
          class="rounded-full px-4 py-1.5 text-sm font-bold"
          :class="validityMonths === months ? 'bg-white shadow-sm dark:bg-slate-700' : 'text-slate-500'"
          type="button"
          @click="validityMonths = months"
        >
          {{ months }} months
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
            {{ current.status.replace('_', ' ') }} · {{ current.validity_months || current.billing_cycle }} month term
            <template v-if="current.is_trial">
              · trial ends {{ new Date(current.trial_ends_at || current.current_period_end).toLocaleDateString() }}
              · {{ current.trial_days_remaining }} day(s) left
            </template>
            <template v-else-if="current.access_granted">
              · valid until {{ new Date(current.current_period_end).toLocaleDateString() }}
            </template>
            <template v-else>
              · expiry {{ new Date(current.current_period_end).toLocaleDateString() }}
            </template>
          </p>
          <p
            v-if="current.is_trial && current.trial_started_at"
            class="mt-1 text-xs text-slate-400"
          >
            Trial started {{ new Date(current.trial_started_at).toLocaleDateString() }}.
            Upgrade any time — your events stay intact.
          </p>
        </div>
        <AppButton
          v-if="canManageBilling && !current.cancel_at_period_end"
          color="neutral"
          :loading="working"
          type="button"
          @click="cancel"
        >
          Cancel at period end
        </AppButton>
      </div>
      <div
        v-if="current.credits"
        class="mt-5 grid gap-3 sm:grid-cols-4"
      >
        <div
          v-for="item in [
            ['Allocated', current.credits.allocated],
            ['Consumed', current.credits.consumed],
            ['Available', current.credits.unlimited ? 'Unlimited' : current.credits.available],
            ['Expired', current.credits.expired]
          ]"
          :key="item[0]"
          class="rounded-xl bg-slate-50 p-4 dark:bg-slate-800"
        >
          <p class="text-xs font-bold uppercase text-slate-400">
            {{ item[0] }}
          </p>
          <p class="mt-1 text-lg font-bold">
            {{ item[1] }}
          </p>
        </div>
      </div>
      <p
        v-if="current.credits && !current.credits.unlimited && current.credits.available === 0"
        class="mt-3 text-sm text-amber-700 dark:text-amber-300"
      >
        Event credits are exhausted. Buy more credits or upgrade before publishing another event.
        Events already published remain available.
      </p>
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

    <section
      id="subscription-plans"
      class="grid scroll-mt-24 gap-4 lg:grid-cols-3"
    >
      <article
        v-for="plan in plans"
        :key="plan.id"
        class="flex h-full min-h-[22rem] flex-col rounded-2xl border bg-white p-4 shadow-sm dark:bg-slate-900"
        :class="current?.plan.id === plan.id ? 'border-primary-500' : 'border-slate-200/80 dark:border-slate-800'"
      >
        <p class="text-base font-bold text-slate-900 dark:text-white">
          {{ plan.name }}
        </p>
        <p class="mt-0.5 min-h-10 line-clamp-2 text-sm text-slate-500">
          {{ plan.tagline }}
        </p>
        <p class="mt-3 text-2xl font-bold">
          {{ termAvailable(plan) ? formatMoney(priceFor(plan), plan.currency) : 'Not offered' }}
          <span class="text-sm font-medium text-slate-400">/ {{ validityMonths }} mo</span>
        </p>
        <p
          v-if="Number(plan.onboarding_fee || 0) > 0"
          class="mt-1 text-xs text-slate-500"
        >
          Onboarding {{ formatMoney(Number(plan.onboarding_fee), plan.currency) }} once
        </p>
        <p class="mt-1 min-h-8 text-xs text-slate-500">
          {{ allowanceLabel(plan) }} event credits ·
          {{ limitLabel(plan, 'max_attendees_per_event') }} attendees/event ·
          {{ plan.transaction_fee_percent }}% ticket fee
        </p>
        <ul class="mt-3 min-h-[6.5rem] space-y-1 text-sm text-slate-600 dark:text-slate-300">
          <li
            v-for="feature in previewFeatures(plan)"
            :key="feature.key"
          >
            {{ feature.label }}
          </li>
        </ul>
        <button
          class="mt-2 self-start text-sm font-semibold text-primary-600 hover:text-primary-700 dark:text-primary-400"
          type="button"
          @click="detailsPlan = plan"
        >
          View details
        </button>
        <AppButton
          v-if="canManageBilling"
          class="mt-auto"
          size="sm"
          :color="current?.plan.id === plan.id ? 'neutral' : undefined"
          :disabled="!termAvailable(plan)"
          :loading="working"
          type="button"
          @click="choosePlan(plan)"
        >
          {{
            current?.plan.id === plan.id
              ? (current?.is_trial ? 'Keep this plan' : 'Renew')
              : (current?.is_trial ? 'Upgrade' : 'Choose plan')
          }}
        </AppButton>
        <p
          v-else
          class="mt-auto text-xs leading-5 text-slate-500"
        >
          An organisation administrator can renew or change this plan.
        </p>
      </article>
    </section>

    <AppModal
      :model-value="Boolean(detailsPlan)"
      max-width="sm"
      @update:model-value="(open) => { if (!open) detailsPlan = null }"
    >
      <div
        v-if="detailsPlan"
        class="space-y-4 pr-6"
      >
        <div>
          <h2 class="text-lg font-bold text-slate-900 dark:text-white">
            {{ detailsPlan.name }}
          </h2>
          <p class="mt-1 text-sm text-slate-500">
            {{ detailsPlan.tagline }}
          </p>
          <p class="mt-3 text-2xl font-bold">
            {{ termAvailable(detailsPlan) ? formatMoney(priceFor(detailsPlan), detailsPlan.currency) : 'Not offered' }}
            <span class="text-sm font-medium text-slate-400">/ {{ validityMonths }} mo</span>
          </p>
          <p class="mt-1 text-xs text-slate-500">
            {{ allowanceLabel(detailsPlan) }} event credits ·
            {{ limitLabel(detailsPlan, 'max_attendees_per_event') }} attendees/event ·
            {{ detailsPlan.transaction_fee_percent }}% ticket fee
          </p>
        </div>
        <ul class="space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
          <li
            v-for="feature in planFeatures(detailsPlan)"
            :key="feature.key"
          >
            {{ feature.label }}
          </li>
        </ul>
        <AppButton
          v-if="canManageBilling"
          size="sm"
          :color="current?.plan.id === detailsPlan.id ? 'neutral' : undefined"
          :loading="working"
          type="button"
          @click="choosePlan(detailsPlan)"
        >
          {{
            current?.plan.id === detailsPlan.id
              ? (current?.is_trial ? 'Keep this plan' : 'Renew')
              : (current?.is_trial ? 'Upgrade' : 'Choose plan')
          }}
        </AppButton>
      </div>
    </AppModal>

    <section
      v-if="canManageBilling && addons.length"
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
            <span class="mt-1 block text-sm font-bold">{{ formatMoney(addon.monthly_price, addon.currency) }} once</span>
          </span>
        </label>
      </div>
    </section>

    <section
      v-if="canManageBilling && current?.access_granted"
      class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
    >
      <h2 class="font-bold">
        Buy event credits
      </h2>
      <p class="mt-1 text-sm text-slate-500">
        Extra credits are added to this term.
        <template v-if="store.catalog?.commercial">
          {{ formatMoney(Number(store.catalog.commercial.extra_event_price), store.catalog.commercial.extra_event_currency) }} each.
        </template>
        Published events are not removed when the subscription expires.
      </p>
      <div class="mt-3 flex flex-wrap items-end gap-3">
        <label class="text-sm">
          Credits
          <input
            v-model.number="extraCredits"
            class="mt-1 block w-28 rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
            min="1"
            type="number"
          >
        </label>
        <label class="text-sm">
          Promo code
          <input
            v-model="promoCode"
            class="mt-1 block w-40 rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
            type="text"
          >
        </label>
        <AppButton
          :disabled="extraCredits < 1"
          :loading="working"
          type="button"
          @click="buyCredits"
        >
          Buy credits
        </AppButton>
      </div>
    </section>

    <section class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <h2 class="font-bold">
        Credit history
      </h2>
      <div
        v-if="!store.creditHistory.length"
        class="mt-3 text-sm text-slate-500"
      >
        Allocations, purchases, and publishing consumption appear here.
      </div>
      <ul
        v-else
        class="mt-3 divide-y divide-slate-100 text-sm dark:divide-slate-800"
      >
        <li
          v-for="entry in store.creditHistory"
          :key="entry.id"
          class="flex items-center justify-between gap-3 py-2"
        >
          <span>
            <span class="font-semibold capitalize">{{ entry.entry_type.replaceAll('_', ' ') }}</span>
            <span class="block text-xs text-slate-500">{{ entry.reason || 'Credit movement' }}</span>
          </span>
          <span class="font-bold">{{ entry.quantity > 0 ? `+${entry.quantity}` : entry.quantity }}</span>
        </li>
      </ul>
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
              v-for="invoice in invoiceTable.rows"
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
        <div
          v-if="invoiceTable.total > 0"
          class="mt-3 border-t border-slate-100 pt-3 dark:border-slate-800"
        >
          <AdminPagination
            :page="invoiceTable.page"
            :last-page="invoiceTable.lastPage"
            :from="invoiceTable.from"
            :to="invoiceTable.to"
            :total="invoiceTable.total"
            noun="invoices"
            @page-change="invoiceTable.onPageChange"
          />
        </div>
      </div>
    </section>
  </div>
</template>
