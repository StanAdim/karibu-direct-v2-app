<script setup lang="ts">
import { format } from 'date-fns'

definePageMeta({
  layout: 'organizer',
  middleware: ['organizer', 'org-permission'],
  orgPermission: 'org.finance.view'
})

const notifications = useNotifications()
const { formatMoney } = useDisplayMoney()
const store = useOrganizerFinanceStore()
const { primary } = useOrganizerPayoutMethods()
const methodsPanel = ref<{ openAdd: () => void } | null>(null)
const requesting = ref(false)

const finances = computed(() => store.finances)
const summary = computed(() => finances.value?.summary)
const currency = computed(() => summary.value?.currency || 'TZS')

onMounted(() => {
  void store.fetchFinances({ page: 1, size: 8, days: 90 })
})

const nextDates = computed(() => finances.value?.next_settlement_dates || [])

function formatDay(iso: string): string {
  try {
    return format(new Date(`${iso}T00:00:00Z`), 'EEEE, d MMM')
  }
  catch {
    return iso
  }
}

async function requestPayout() {
  if (!primary.value) {
    notifications.info('Add a payout method first.')
    methodsPanel.value?.openAdd()
    return
  }
  if (!(summary.value?.available_balance)) {
    notifications.info('There is no available balance to pay out yet.')
    return
  }
  requesting.value = true
  try {
    await new Promise(resolve => setTimeout(resolve, 400))
    notifications.info({
      title: 'Payout queued locally',
      description: `Disbursement to ${primary.value.name} is not live yet. Available balance remains ${formatMoney(summary.value?.available_balance ?? 0, currency.value)} until a payment provider is connected.`
    })
  }
  finally {
    requesting.value = false
  }
}
</script>

<template>
  <div class="space-y-6 pb-6">
    <OrganizerWorkspaceHeader
      eyebrow="Settlement"
      title="Payouts"
      description="Track net proceeds after fees and choose where captured ticket revenue should settle."
    >
      <template #actions>
        <AppButton
          color="neutral"
          size="sm"
          icon="refresh"
          :loading="store.financesLoading"
          @click="store.fetchFinances({ page: 1, size: 8, days: 90 })"
        >
          Refresh
        </AppButton>
        <AppButton
          size="sm"
          icon="payments"
          :loading="requesting"
          @click="requestPayout"
        >
          Request payout
        </AppButton>
      </template>
    </OrganizerWorkspaceHeader>

    <div
      v-if="store.financesError"
      class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/35 dark:text-red-100"
    >
      {{ store.financesError }}
    </div>

    <section class="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <OrganizerMetricCard
        accent
        label="Available to pay out"
        icon="account_balance_wallet"
        :value="store.financesLoading && !summary ? '—' : formatMoney(summary?.available_balance ?? 0, currency)"
        helper="Lifetime captures minus fees and refunds"
        :loading="store.financesLoading && !summary"
      />
      <OrganizerMetricCard
        label="Pending settlement"
        icon="hourglass_empty"
        :value="formatMoney(summary?.pending_amount ?? 0, currency)"
        :helper="`${summary?.pending_count ?? 0} checkouts still open`"
      />
      <OrganizerMetricCard
        label="Platform fees"
        icon="percent"
        :value="formatMoney(summary?.platform_fees ?? 0, currency)"
        helper="On paid orders in the last 90 days"
      />
    </section>

    <section class="grid gap-6 lg:grid-cols-3">
      <article class="space-y-4 lg:col-span-2">
        <div class="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 class="text-base font-semibold text-slate-900 dark:text-white">
            Settlement calendar
          </h2>
          <p class="mt-1 text-sm text-slate-500">
            Ticket funds are batched on Tuesdays and Fridays. Connecting a processor will use these windows.
          </p>
          <div class="mt-4 grid gap-3 sm:grid-cols-2">
            <div
              v-for="day in nextDates"
              :key="day"
              class="rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/50"
            >
              <p class="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                Next window
              </p>
              <p class="mt-1 font-semibold text-slate-900 dark:text-white">
                {{ formatDay(day) }}
              </p>
            </div>
            <div
              v-if="!nextDates.length"
              class="rounded-xl border border-dashed border-slate-200 px-4 py-3 text-sm text-slate-500 dark:border-slate-700"
            >
              Settlement dates will appear once finances load.
            </div>
          </div>
        </div>

        <div class="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div class="flex items-start justify-between gap-3">
            <div>
              <h2 class="text-base font-semibold text-slate-900 dark:text-white">
                Payout history
              </h2>
              <p class="mt-1 text-sm text-slate-500">
                Disbursements will list here after a payout provider is connected.
              </p>
            </div>
            <AppButton
              to="/organizer/payments"
              color="neutral"
              size="sm"
            >
              View payments
            </AppButton>
          </div>
          <EmptyState
            class="mt-4 border-0 bg-transparent py-10"
            icon="i-lucide-wallet"
            title="No payouts issued"
            description="Requesting a payout records your intent locally. Live bank transfers are not enabled in this environment."
          />
        </div>
      </article>

      <aside>
        <OrganizerPayoutMethodsPanel ref="methodsPanel" />
      </aside>
    </section>
  </div>
</template>
