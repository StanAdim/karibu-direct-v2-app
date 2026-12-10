<script setup lang="ts">
import type { BillingCycle, SubscriptionPlan } from '~/types'

definePageMeta({
  layout: 'public'
})

useSeoMeta({
  title: 'Pricing',
  description: 'Simple, transparent plans for event organizers. Start small and upgrade as your events grow.'
})

const store = useSubscriptionStore()
const { formatMoney } = useDisplayMoney()

const cycle = ref<BillingCycle>('monthly')
const status = ref<'loading' | 'ready' | 'error'>('loading')
const expandedPlans = ref<Set<string>>(new Set())
const FEATURE_PREVIEW_COUNT = 6

async function load() {
  status.value = 'loading'
  try {
    await store.fetchPublicCatalog()
    status.value = 'ready'
  }
  catch {
    status.value = 'error'
  }
}

onMounted(() => {
  void load()
})

const plans = computed(() =>
  [...(store.catalog?.plans || [])]
    .filter(plan => plan.is_public !== false && plan.is_active !== false)
    .sort((a, b) => a.sort_order - b.sort_order)
)
const features = computed(() => store.catalog?.features || [])
const limits = computed(() => store.catalog?.limits || [])

const featuredPlanId = computed(() => {
  const bySlug = plans.value.find(plan => /pro/i.test(plan.slug))
  if (bySlug) return bySlug.id
  return plans.value.length === 3 ? plans.value[1]?.id : null
})

const annualSavingsPercent = computed(() => {
  const savings = plans.value
    .filter(plan => Number(plan.monthly_price) > 0 && Number(plan.annual_price) > 0)
    .map(plan => Math.round((1 - Number(plan.annual_price) / (Number(plan.monthly_price) * 12)) * 100))
  const best = Math.max(0, ...savings)
  return best > 0 ? best : 0
})

const gridCols = computed(() => {
  if (plans.value.length === 1) return 'lg:grid-cols-1 lg:max-w-md'
  if (plans.value.length === 2) return 'lg:grid-cols-2 lg:max-w-4xl'
  return 'lg:grid-cols-3'
})

function priceFor(plan: SubscriptionPlan) {
  return Number(cycle.value === 'annual' ? plan.annual_price : plan.monthly_price)
}

function isCycleAvailable(plan: SubscriptionPlan) {
  return cycle.value === 'annual' ? plan.annual_enabled !== false : plan.monthly_enabled !== false
}

function monthlyEquivalent(plan: SubscriptionPlan) {
  return Number(plan.annual_price) / 12
}

function hasFeature(plan: SubscriptionPlan, key: string) {
  return Boolean(plan.entitlements?.features?.[key])
}

function includedFeatures(plan: SubscriptionPlan) {
  return features.value.filter(item => hasFeature(plan, item.key))
}

function visibleFeatures(plan: SubscriptionPlan) {
  const all = includedFeatures(plan)
  return expandedPlans.value.has(plan.id) ? all : all.slice(0, FEATURE_PREVIEW_COUNT)
}

function toggleExpanded(plan: SubscriptionPlan) {
  const next = new Set(expandedPlans.value)
  if (next.has(plan.id)) next.delete(plan.id)
  else next.add(plan.id)
  expandedPlans.value = next
}

function limitValue(plan: SubscriptionPlan, key: string) {
  const value = plan.entitlements?.limits?.[key]
  return value == null ? 'Unlimited' : value.toLocaleString()
}

function eventAllowance(plan: SubscriptionPlan) {
  if (plan.event_allowance == null) return limitValue(plan, 'max_events')
  return plan.event_allowance.toLocaleString()
}

function ctaLabel(plan: SubscriptionPlan) {
  if (plan.trial_enabled) return 'Start free trial'
  return priceFor(plan) === 0 ? 'Get started free' : 'Choose plan'
}

const faqs = [
  {
    q: 'Can I change plans later?',
    a: 'Yes. Upgrades apply immediately; downgrades take effect at the end of your current billing period so you never lose paid time.'
  },
  {
    q: 'What is the ticket fee?',
    a: 'Each plan includes a small percentage fee on paid ticket sales, shown on the plan card. Free events are never charged a ticket fee.'
  },
  {
    q: 'Do you offer a free trial?',
    a: 'Plans marked with a trial badge let you explore the full feature set before you pay. You can cancel at any time during the trial.'
  },
  {
    q: 'How do I cancel?',
    a: 'Open Billing in your organizer dashboard and cancel at the end of the period. Your events stay accessible until the term ends.'
  }
]
const openFaq = ref<number | null>(0)
</script>

<template>
  <div class="public-container public-section">
    <!-- Header -->
    <PublicMotionReveal
      tag="header"
      variant="fade-up"
      class="mx-auto max-w-3xl text-center"
    >
      <p class="public-eyebrow">
        For organizers
      </p>
      <h1 class="public-heading-xl mt-2">
        Simple pricing that grows with your events
      </h1>
      <p class="public-prose-muted mx-auto mt-3 max-w-2xl">
        Start small, upgrade when you need more. Every plan includes the tools to sell tickets and run your event.
      </p>

      <!-- Billing cycle toggle -->
      <div class="mt-6 flex flex-col items-center gap-2">
        <div
          class="inline-flex rounded-full bg-slate-100 p-1 dark:bg-slate-800"
          role="tablist"
          aria-label="Billing cycle"
        >
          <button
            v-for="option in (['monthly', 'annual'] as BillingCycle[])"
            :key="option"
            role="tab"
            type="button"
            :aria-selected="cycle === option"
            class="relative rounded-full px-5 py-2 text-sm font-bold capitalize transition focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
            :class="cycle === option
              ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white'
              : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'"
            @click="cycle = option"
          >
            {{ option }}
            <span
              v-if="option === 'annual' && annualSavingsPercent"
              class="ml-1.5 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
            >
              Save {{ annualSavingsPercent }}%
            </span>
          </button>
        </div>
      </div>
    </PublicMotionReveal>

    <!-- Loading -->
    <div
      v-if="status === 'loading'"
      class="mx-auto mt-10 grid gap-5 lg:grid-cols-3"
      aria-busy="true"
      aria-label="Loading plans"
    >
      <div
        v-for="n in 3"
        :key="n"
        class="public-card-surface animate-pulse space-y-4 p-6"
      >
        <div class="h-5 w-1/3 rounded bg-slate-200 dark:bg-slate-700" />
        <div class="h-3 w-2/3 rounded bg-slate-100 dark:bg-slate-800" />
        <div class="h-10 w-1/2 rounded bg-slate-200 dark:bg-slate-700" />
        <div class="h-10 w-full rounded-xl bg-slate-100 dark:bg-slate-800" />
        <div class="space-y-2 pt-2">
          <div
            v-for="m in 5"
            :key="m"
            class="h-3 w-full rounded bg-slate-100 dark:bg-slate-800"
          />
        </div>
      </div>
    </div>

    <!-- Error -->
    <div
      v-else-if="status === 'error'"
      class="public-card-surface mx-auto mt-10 max-w-lg p-8 text-center"
      role="alert"
    >
      <AppLucideIcon
        name="i-lucide-alert-triangle"
        class="mx-auto size-8 text-amber-500"
        aria-hidden="true"
      />
      <h2 class="mt-3 text-lg font-bold text-slate-900 dark:text-white">
        We couldn't load pricing
      </h2>
      <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
        Check your connection and try again.
      </p>
      <button
        type="button"
        class="btn-primary mt-5"
        @click="load"
      >
        Try again
      </button>
    </div>

    <!-- Empty -->
    <div
      v-else-if="!plans.length"
      class="public-card-surface mx-auto mt-10 max-w-lg p-8 text-center"
    >
      <h2 class="text-lg font-bold text-slate-900 dark:text-white">
        Plans are coming soon
      </h2>
      <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
        Contact us and we'll help you find the right fit.
      </p>
      <NuxtLink
        to="/support"
        class="btn-primary mt-5"
      >
        Contact support
      </NuxtLink>
    </div>

    <template v-else>
      <!-- Plan cards -->
      <div
        class="mx-auto mt-10 grid items-stretch gap-5"
        :class="gridCols"
      >
        <PublicMotionReveal
          v-for="(plan, index) in plans"
          :key="plan.id"
          variant="fade-up"
          :delay="index * 80"
          class="h-full"
        >
          <article
            class="relative flex h-full flex-col rounded-2xl border bg-white p-6 transition duration-200 hover:-translate-y-0.5 hover:shadow-lg dark:bg-slate-900"
            :class="plan.id === featuredPlanId
              ? 'border-primary-500 shadow-xl shadow-primary-500/10 ring-1 ring-primary-500 lg:scale-[1.02]'
              : 'border-slate-200 shadow-sm dark:border-slate-800'"
          >
            <span
              v-if="plan.id === featuredPlanId"
              class="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-primary-500 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white shadow"
            >
              Most popular
            </span>

            <div class="flex items-start justify-between gap-2">
              <h2 class="text-xl font-bold text-slate-900 dark:text-white">
                {{ plan.name }}
              </h2>
              <span
                v-if="plan.trial_enabled"
                class="shrink-0 rounded-full bg-primary-50 px-2.5 py-1 text-[11px] font-bold text-primary-700 dark:bg-primary-500/15 dark:text-primary-300"
              >
                {{ plan.trial_duration_value }}-{{ plan.trial_duration_unit === 'months' ? 'month' : 'day' }} trial
              </span>
            </div>
            <p class="mt-1 min-h-10 text-sm text-slate-500 dark:text-slate-400">
              {{ plan.tagline || plan.description }}
            </p>

            <!-- Price -->
            <div class="mt-5">
              <template v-if="isCycleAvailable(plan)">
                <p class="flex items-baseline gap-1">
                  <span class="text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                    {{ priceFor(plan) === 0 ? 'Free' : formatMoney(priceFor(plan), plan.currency) }}
                  </span>
                  <span
                    v-if="priceFor(plan) > 0"
                    class="text-sm font-medium text-slate-400"
                  >/{{ cycle === 'annual' ? 'year' : 'month' }}</span>
                </p>
                <p class="mt-1 h-4 text-xs text-slate-500 dark:text-slate-400">
                  <template v-if="cycle === 'annual' && priceFor(plan) > 0">
                    ≈ {{ formatMoney(monthlyEquivalent(plan), plan.currency) }} per month, billed yearly
                  </template>
                  <template v-else-if="Number(plan.onboarding_fee || 0) > 0">
                    + {{ formatMoney(Number(plan.onboarding_fee), plan.currency) }} one-time onboarding
                  </template>
                </p>
              </template>
              <p
                v-else
                class="py-2 text-sm font-semibold text-slate-500"
              >
                Not available for {{ cycle }} billing
              </p>
            </div>

            <NuxtLink
              to="/organizer/billing"
              class="mt-5 w-full"
              :class="plan.id === featuredPlanId ? 'btn-primary' : 'btn-outline'"
            >
              {{ ctaLabel(plan) }}
            </NuxtLink>

            <!-- Key limits -->
            <dl class="mt-6 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center dark:bg-slate-800/60">
              <div>
                <dt class="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  Events
                </dt>
                <dd class="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                  {{ eventAllowance(plan) }}
                </dd>
              </div>
              <div>
                <dt class="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  Attendees
                </dt>
                <dd class="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                  {{ limitValue(plan, 'max_attendees_per_event') }}
                </dd>
              </div>
              <div>
                <dt class="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  Ticket fee
                </dt>
                <dd class="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                  {{ plan.transaction_fee_percent }}%
                </dd>
              </div>
            </dl>

            <!-- Features -->
            <ul class="mt-5 flex-1 space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
              <li
                v-for="feature in visibleFeatures(plan)"
                :key="feature.key"
                class="flex items-start gap-2.5"
              >
                <AppLucideIcon
                  name="i-lucide-check"
                  class="mt-0.5 size-4 text-emerald-500"
                  aria-hidden="true"
                />
                <span>{{ feature.label }}</span>
              </li>
              <li
                v-if="!includedFeatures(plan).length"
                class="text-slate-400"
              >
                Core event tools included
              </li>
            </ul>
            <button
              v-if="includedFeatures(plan).length > FEATURE_PREVIEW_COUNT"
              type="button"
              class="mt-4 self-start text-sm font-semibold text-primary-600 hover:text-primary-700 dark:text-primary-400"
              :aria-expanded="expandedPlans.has(plan.id)"
              @click="toggleExpanded(plan)"
            >
              {{ expandedPlans.has(plan.id)
                ? 'Show less'
                : `Show all ${includedFeatures(plan).length} features` }}
            </button>
          </article>
        </PublicMotionReveal>
      </div>

      <!-- Comparison table -->
      <PublicMotionReveal
        v-if="plans.length > 1 && (features.length || limits.length)"
        class="mx-auto mt-16 max-w-5xl"
      >
        <h2 class="public-heading-lg text-center">
          Compare plans
        </h2>
        <div class="public-card-surface mt-6 overflow-x-auto">
          <table class="w-full min-w-[34rem] text-left text-sm">
            <thead>
              <tr class="border-b border-slate-200 dark:border-slate-800">
                <th
                  scope="col"
                  class="sticky left-0 bg-white/95 px-4 py-3 font-semibold text-slate-500 dark:bg-slate-900/95"
                >
                  <span class="sr-only">Feature</span>
                </th>
                <th
                  v-for="plan in plans"
                  :key="plan.id"
                  scope="col"
                  class="px-4 py-3 text-center font-bold text-slate-900 dark:text-white"
                >
                  {{ plan.name }}
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
              <tr
                v-for="limit in limits"
                :key="limit.key"
              >
                <th
                  scope="row"
                  class="sticky left-0 bg-white/95 px-4 py-3 font-medium text-slate-700 dark:bg-slate-900/95 dark:text-slate-300"
                >
                  {{ limit.label }}
                </th>
                <td
                  v-for="plan in plans"
                  :key="plan.id"
                  class="px-4 py-3 text-center font-semibold text-slate-900 dark:text-white"
                >
                  {{ limitValue(plan, limit.key) }}
                </td>
              </tr>
              <tr
                v-for="feature in features"
                :key="feature.key"
              >
                <th
                  scope="row"
                  class="sticky left-0 bg-white/95 px-4 py-3 font-medium text-slate-700 dark:bg-slate-900/95 dark:text-slate-300"
                >
                  {{ feature.label }}
                </th>
                <td
                  v-for="plan in plans"
                  :key="plan.id"
                  class="px-4 py-3 text-center"
                >
                  <template v-if="hasFeature(plan, feature.key)">
                    <AppLucideIcon
                      name="i-lucide-check"
                      class="mx-auto size-4 text-emerald-500"
                      aria-hidden="true"
                    />
                    <span class="sr-only">Included</span>
                  </template>
                  <template v-else>
                    <span
                      class="text-slate-300 dark:text-slate-600"
                      aria-hidden="true"
                    >—</span>
                    <span class="sr-only">Not included</span>
                  </template>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </PublicMotionReveal>
    </template>

    <!-- FAQ -->
    <PublicMotionReveal class="mx-auto mt-16 max-w-3xl">
      <h2 class="public-heading-lg text-center">
        Frequently asked questions
      </h2>
      <div class="public-card-surface mt-6 divide-y divide-slate-100 dark:divide-slate-800">
        <div
          v-for="(item, i) in faqs"
          :key="item.q"
        >
          <button
            type="button"
            class="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-semibold text-slate-900 focus:outline-none focus-visible:bg-slate-50 dark:text-white dark:focus-visible:bg-slate-800/60"
            :aria-expanded="openFaq === i"
            @click="openFaq = openFaq === i ? null : i"
          >
            {{ item.q }}
            <AppLucideIcon
              name="i-lucide-chevron-right"
              class="size-4 text-slate-400 transition-transform"
              :class="openFaq === i ? 'rotate-90' : ''"
              aria-hidden="true"
            />
          </button>
          <p
            v-show="openFaq === i"
            class="px-5 pb-4 text-sm leading-relaxed text-slate-600 dark:text-slate-400"
          >
            {{ item.a }}
          </p>
        </div>
      </div>
    </PublicMotionReveal>

    <!-- Bottom CTA -->
    <PublicMotionReveal class="mx-auto mt-12 max-w-3xl text-center">
      <p class="text-sm text-slate-600 dark:text-slate-400">
        Already subscribed?
        <NuxtLink
          class="link font-semibold"
          to="/organizer/billing"
        >
          Manage your subscription →
        </NuxtLink>
      </p>
      <p class="mt-2 text-sm text-slate-600 dark:text-slate-400">
        Need something custom?
        <NuxtLink
          class="link font-semibold"
          to="/support"
        >
          Talk to our team
        </NuxtLink>
      </p>
    </PublicMotionReveal>
  </div>
</template>
