<script setup lang="ts">
const props = withDefaults(defineProps<{
  mode?: 'page' | 'banner'
}>(), {
  mode: 'page'
})

const route = useRoute()
const store = useSubscriptionStore()
const governance = useGovernanceStore()
const {
  canManageBilling,
  canViewBilling,
  organizationName,
  workspace
} = useSubscriptionAccess()

const paymentState = ref<'idle' | 'loading' | 'ready' | 'unavailable'>('idle')

const onBilling = computed(() => route.path.startsWith('/organizer/billing'))

const statusLabel = computed(() => subscriptionStatusLabel(workspace.value?.status))

const expiryLabel = computed(() => formatSubscriptionDate(workspace.value?.current_period_end))

const planName = computed(() => workspace.value?.plan_name || 'No plan on file')

const paymentLabel = computed(() => {
  if (!canViewBilling.value) return 'Visible to organisation administrators'
  if (paymentState.value === 'loading' || paymentState.value === 'idle') return 'Checking payment status'
  if (paymentState.value === 'unavailable') return 'Payment details are unavailable right now'
  return outstandingPaymentLabel(store.invoices)
})

const paymentNeedsAttention = computed(() =>
  canViewBilling.value
  && paymentState.value === 'ready'
  && outstandingInvoices(store.invoices).length > 0
)

const showRenew = computed(() => canManageBilling.value)
const showViewDetails = computed(() => canViewBilling.value && !(props.mode === 'banner' && onBilling.value))
const showContact = computed(() => !canViewBilling.value)

onMounted(async () => {
  if (!canViewBilling.value) return
  paymentState.value = 'loading'
  try {
    await store.fetchInvoices()
    paymentState.value = 'ready'
  }
  catch {
    paymentState.value = 'unavailable'
  }
})

function focusAdministratorGuidance() {
  document.getElementById('subscription-administrator-guidance')?.focus()
}
</script>

<template>
  <section
    :class="mode === 'page'
      ? 'mx-auto w-full max-w-4xl overflow-hidden rounded-3xl border border-amber-200/90 bg-white shadow-sm dark:border-amber-900/50 dark:bg-slate-900'
      : 'overflow-hidden rounded-2xl border border-amber-200 bg-amber-50 dark:border-amber-900/40 dark:bg-amber-950/40'"
    role="status"
    aria-labelledby="subscription-inactive-heading"
  >
    <div
      :class="mode === 'page'
        ? 'border-b border-amber-100 bg-amber-50 px-5 py-6 sm:px-8 sm:py-8 dark:border-amber-900/40 dark:bg-amber-950/30'
        : 'px-4 py-4 sm:px-5'"
    >
      <div class="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div
          class="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-200"
          aria-hidden="true"
        >
          <AppLucideIcon
            name="warning"
            :size="22"
          />
        </div>
        <div class="min-w-0 flex-1">
          <p class="text-[11px] font-bold uppercase tracking-[0.16em] text-amber-700 dark:text-amber-300">
            Organisation subscription
          </p>
          <component
            :is="mode === 'page' ? 'h1' : 'h2'"
            id="subscription-inactive-heading"
            :class="mode === 'page'
              ? 'mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white'
              : 'mt-1 text-base font-bold text-amber-950 dark:text-amber-50'"
          >
            Subscription Inactive
          </component>
          <p
            v-if="organizationName"
            class="mt-1 text-sm font-medium text-amber-800/90 dark:text-amber-200/90"
          >
            {{ organizationName }}
          </p>
          <p
            :class="mode === 'page'
              ? 'mt-3 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-300'
              : 'mt-2 max-w-3xl text-sm leading-6 text-amber-950/90 dark:text-amber-100'"
          >
            This organisation's subscription is currently inactive, so operational access is temporarily suspended.
            Organisation data remains securely retained and will be available again when the subscription is reactivated.
          </p>
        </div>
      </div>
    </div>

    <div :class="mode === 'page' ? 'space-y-6 px-5 py-6 sm:px-8' : 'space-y-4 border-t border-amber-200/80 px-4 py-4 sm:px-5 dark:border-amber-900/40'">
      <div
        v-if="mode === 'page'"
        class="grid gap-3 sm:grid-cols-2"
      >
        <article class="rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-4 dark:border-emerald-900/40 dark:bg-emerald-950/20">
          <div class="flex items-center gap-2 text-emerald-800 dark:text-emerald-200">
            <AppLucideIcon
              name="i-lucide-shield-check"
              :size="16"
            />
            <h2 class="text-sm font-bold">
              Data retained
            </h2>
          </div>
          <p class="mt-2 text-sm leading-6 text-emerald-950/80 dark:text-emerald-100/90">
            Events, attendees, tickets, and organisation records stay securely stored. Nothing here is removed because the subscription is inactive.
          </p>
        </article>
        <article class="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 dark:border-amber-900/40 dark:bg-amber-950/20">
          <div class="flex items-center gap-2 text-amber-800 dark:text-amber-200">
            <AppLucideIcon
              name="i-lucide-lock"
              :size="16"
            />
            <h2 class="text-sm font-bold">
              Operations paused
            </h2>
          </div>
          <p class="mt-2 text-sm leading-6 text-amber-950/80 dark:text-amber-100/90">
            Publishing events, selling tickets, check-in, payouts, and other workspace tools stay unavailable until the subscription is active again.
          </p>
        </article>
      </div>

      <dl :class="mode === 'page' ? 'grid gap-3 sm:grid-cols-2 xl:grid-cols-4' : 'grid gap-3 sm:grid-cols-2 lg:grid-cols-4'">
        <div class="rounded-2xl bg-slate-50 px-4 py-3 dark:bg-slate-800/80">
          <dt class="text-[11px] font-bold uppercase tracking-wide text-slate-400">
            Plan
          </dt>
          <dd class="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
            {{ planName }}
          </dd>
        </div>
        <div class="rounded-2xl bg-slate-50 px-4 py-3 dark:bg-slate-800/80">
          <dt class="text-[11px] font-bold uppercase tracking-wide text-slate-400">
            Status
          </dt>
          <dd class="mt-1">
            <span class="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800 dark:bg-amber-900/50 dark:text-amber-100">
              {{ statusLabel }}
            </span>
          </dd>
        </div>
        <div class="rounded-2xl bg-slate-50 px-4 py-3 dark:bg-slate-800/80">
          <dt class="text-[11px] font-bold uppercase tracking-wide text-slate-400">
            Expiry date
          </dt>
          <dd class="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
            {{ expiryLabel || 'Not available' }}
          </dd>
        </div>
        <div class="rounded-2xl bg-slate-50 px-4 py-3 dark:bg-slate-800/80">
          <dt class="text-[11px] font-bold uppercase tracking-wide text-slate-400">
            Outstanding payment
          </dt>
          <dd
            class="mt-1 text-sm font-semibold"
            :class="paymentNeedsAttention ? 'text-amber-800 dark:text-amber-200' : 'text-slate-900 dark:text-white'"
          >
            {{ paymentLabel }}
          </dd>
        </div>
      </dl>

      <p
        v-if="governance.status?.agreement_required"
        class="text-sm leading-6 text-slate-600 dark:text-slate-300"
      >
        The tenant agreement needs to be accepted before subscription changes can be saved.
        <NuxtLink
          to="/organizer/governance"
          class="font-semibold text-primary-600 underline underline-offset-2 dark:text-primary-400"
        >
          Review agreement
        </NuxtLink>
      </p>

      <div class="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <AppButton
          v-if="showRenew"
          to="/organizer/billing#subscription-plans"
          icon="i-lucide-refresh-cw"
          class="w-full justify-center sm:w-auto"
        >
          Renew Subscription
        </AppButton>
        <AppButton
          v-if="showViewDetails"
          to="/organizer/billing"
          color="neutral"
          icon="i-lucide-credit-card"
          class="w-full justify-center sm:w-auto"
        >
          View Subscription Details
        </AppButton>
        <AppButton
          v-if="showContact"
          type="button"
          color="neutral"
          icon="i-lucide-mail"
          class="w-full justify-center sm:w-auto"
          aria-controls="subscription-administrator-guidance"
          @click="focusAdministratorGuidance"
        >
          Contact Administrator
        </AppButton>
        <AppButton
          v-if="mode === 'page'"
          to="/organizer/profile/setting"
          color="neutral"
          icon="i-lucide-settings"
          class="w-full justify-center sm:w-auto"
        >
          Account settings
        </AppButton>
      </div>

      <div
        v-if="showContact"
        id="subscription-administrator-guidance"
        tabindex="-1"
        class="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-600 outline-none focus-visible:ring-2 focus-visible:ring-amber-400 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300"
      >
        Ask an organisation owner or administrator to renew the subscription. Operational tools return after reactivation, and retained organisation data is waiting when they do. Account settings stay available to you in the meantime.
      </div>

      <p
        v-else-if="canViewBilling && !canManageBilling"
        class="text-sm leading-6 text-slate-600 dark:text-slate-300"
      >
        You can review subscription status, the expiry date, and outstanding payment. An organisation administrator needs to renew the subscription before operational tools are available again.
      </p>
    </div>
  </section>
</template>
