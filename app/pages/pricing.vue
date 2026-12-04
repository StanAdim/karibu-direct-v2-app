<script setup lang="ts">
import { formatMoney } from '~/utils/money'
import type { BillingCycle, SubscriptionPlan } from '~/types'

definePageMeta({
  layout: 'public'
})

const store = useSubscriptionStore()
const cycle = ref<BillingCycle>('monthly')

onMounted(() => {
  void store.fetchPublicCatalog()
})

const plans = computed(() => store.catalog?.plans || [])
const features = computed(() => store.catalog?.features || [])

function priceFor(plan: SubscriptionPlan) {
  return cycle.value === 'annual' ? plan.annual_price : plan.monthly_price
}

function hasFeature(plan: SubscriptionPlan, key: string) {
  return Boolean(plan.entitlements?.features?.[key])
}
</script>

<template>
  <PublicContentPage
    title="Pricing"
    eyebrow="For organizers"
    subtitle="Starter, Professional, and Enterprise packages with usage limits you can grow into."
  >
    <div class="mb-8 inline-flex rounded-full bg-slate-100 p-1">
      <button
        class="rounded-full px-4 py-1.5 text-sm font-bold"
        :class="cycle === 'monthly' ? 'bg-white shadow-sm' : 'text-slate-500'"
        type="button"
        @click="cycle = 'monthly'"
      >
        Monthly
      </button>
      <button
        class="rounded-full px-4 py-1.5 text-sm font-bold"
        :class="cycle === 'annual' ? 'bg-white shadow-sm' : 'text-slate-500'"
        type="button"
        @click="cycle = 'annual'"
      >
        Annual
      </button>
    </div>

    <div class="grid gap-5 lg:grid-cols-3">
      <article
        v-for="plan in plans"
        :key="plan.id"
        class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <h2 class="text-xl font-bold">
          {{ plan.name }}
        </h2>
        <p class="mt-1 text-sm text-slate-500">
          {{ plan.description }}
        </p>
        <p class="mt-5 text-3xl font-bold">
          {{ formatMoney(priceFor(plan), plan.currency) }}
          <span class="text-sm font-medium text-slate-400">/{{ cycle === 'annual' ? 'yr' : 'mo' }}</span>
        </p>
        <ul class="mt-4 space-y-1.5 text-sm">
          <li
            v-for="feature in features.filter(item => hasFeature(plan, item.key))"
            :key="feature.key"
          >
            {{ feature.label }}
          </li>
        </ul>
      </article>
    </div>

    <p class="mt-8">
      <NuxtLink
        class="link font-semibold"
        to="/organizer/billing"
      >
        Manage your subscription →
      </NuxtLink>
    </p>
  </PublicContentPage>
</template>
