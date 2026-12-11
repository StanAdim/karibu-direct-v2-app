<script setup lang="ts">
import type { OrganiserSubscriptionTab } from '~/types/platformOrganiser'
import type { SubscriptionDialogKind } from './PlatformOrganiserSubscriptionDialog.vue'
import { formatMoney } from '~/utils/money'
import { formatDate, formatPercent, humanize } from '~/utils/platformOrganiser'

const props = defineProps<{ organizationId: string }>()
const emit = defineEmits<{ changed: [] }>()

const store = usePlatformOrganisersStore()
const access = usePlatformOrganiserAccess()

const data = ref<OrganiserSubscriptionTab | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)
const dialogOpen = ref(false)
const dialogKind = ref<SubscriptionDialogKind>('assign')

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    data.value = await store.fetchSubscription(props.organizationId)
  }
  catch {
    error.value = 'Could not load subscription details.'
  }
  finally {
    loading.value = false
  }
}

onMounted(load)

function open(kind: SubscriptionDialogKind): void {
  dialogKind.value = kind
  dialogOpen.value = true
}

async function onDone(): Promise<void> {
  await load()
  emit('changed')
}

const sub = computed(() => data.value?.subscription ?? null)
const suspended = computed(() => sub.value?.status === 'suspended')

const STATUS_BADGE: Record<string, string> = {
  active: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
  trialing: 'bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300',
  pending: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
  past_due: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300',
  suspended: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
  cancelled: 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200',
  expired: 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
}

function money(value: string | number, currency: string): string {
  return formatMoney(Number(value), currency)
}

const ALERT_STYLES: Record<string, string> = {
  info: 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-900/50 dark:bg-sky-900/10 dark:text-sky-200',
  warning: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/50 dark:bg-amber-900/10 dark:text-amber-200',
  critical: 'border-red-200 bg-red-50 text-red-800 dark:border-red-900/50 dark:bg-red-900/10 dark:text-red-200'
}
</script>

<template>
  <div class="space-y-4">
    <PlatformOrganiserSkeleton v-if="loading && !data" :rows="5" />
    <div v-else-if="error" class="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-900/10 dark:text-red-300">
      {{ error }}
      <AppButton size="sm" color="neutral" @click="load">
        Retry
      </AppButton>
    </div>

    <template v-else-if="data">
      <div v-if="data.alerts.length" class="space-y-2">
        <div
          v-for="(alert, i) in data.alerts"
          :key="i"
          class="flex items-start gap-2 rounded-xl border px-3 py-2 text-sm"
          :class="ALERT_STYLES[alert.level] ?? ALERT_STYLES.info"
        >
          <AppLucideIcon name="i-lucide-alert-triangle" class="mt-0.5 size-4" />
          {{ alert.message }}
        </div>
      </div>

      <PlatformOrganiserPanel title="Current subscription">
        <template v-if="access.canManageSubscriptions.value" #actions>
          <template v-if="sub">
            <AppButton size="sm" color="neutral" icon="i-lucide-refresh-cw" @click="open('change')">
              Change plan
            </AppButton>
            <AppButton size="sm" color="neutral" icon="i-lucide-calendar-plus" @click="open('extend')">
              Extend
            </AppButton>
            <AppButton size="sm" color="neutral" icon="i-lucide-ticket" @click="open('credits')">
              Adjust credits
            </AppButton>
            <AppButton size="sm" color="neutral" icon="i-lucide-sliders-horizontal" @click="open('exception')">
              Exception
            </AppButton>
            <AppButton size="sm" color="neutral" icon="i-lucide-clock" @click="open('trial')">
              Trial
            </AppButton>
            <AppButton
              v-if="suspended"
              size="sm"
              color="success"
              icon="i-lucide-rotate-ccw"
              @click="open('restore')"
            >
              Restore access
            </AppButton>
            <AppButton v-else size="sm" color="danger" icon="i-lucide-ban" @click="open('suspend')">
              Suspend access
            </AppButton>
          </template>
          <AppButton v-else size="sm" icon="i-lucide-plus" @click="open('assign')">
            Assign plan
          </AppButton>
        </template>

        <template v-if="sub">
          <div class="flex flex-wrap items-center gap-2">
            <h4 class="text-lg font-bold text-slate-900 dark:text-white">
              {{ sub.plan.name }}
            </h4>
            <span class="rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize" :class="STATUS_BADGE[sub.status] ?? STATUS_BADGE.pending">
              {{ sub.status.replace('_', ' ') }}
            </span>
            <span v-if="sub.is_trial" class="rounded-full bg-violet-100 px-2.5 py-0.5 text-xs font-semibold text-violet-700">
              Trial<template v-if="sub.trial_days_remaining !== null">
                · {{ sub.trial_days_remaining }}d left
              </template>
            </span>
            <span v-if="sub.cancel_at_period_end" class="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-700">Cancels at period end</span>
          </div>
          <dl class="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <PlatformOrganiserField label="Billing cycle" :value="humanize(sub.billing_cycle)" />
            <PlatformOrganiserField label="Period start" :value="formatDate(sub.current_period_start)" />
            <PlatformOrganiserField label="Valid until" :value="formatDate(sub.current_period_end)" />
            <PlatformOrganiserField label="Onboarding fee" :value="sub.onboarding_fee_paid ? 'Paid' : 'Unpaid'" />
            <PlatformOrganiserField label="Event credits" :value="sub.credits.unlimited ? 'Unlimited' : `${sub.credits.available ?? '—'} available of ${sub.credits.allocated}`" />
            <PlatformOrganiserField label="Credits used" :value="sub.credits.consumed" />
            <PlatformOrganiserField label="Credits expired" :value="sub.credits.expired" />
            <PlatformOrganiserField label="Feature access" :value="sub.access_granted ? 'Enabled' : 'Blocked'" />
          </dl>
          <p v-if="sub.notes" class="mt-3 rounded-lg bg-slate-50 p-2 text-xs text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
            {{ sub.notes }}
          </p>

          <div v-if="sub.usage.length" class="mt-4 grid gap-3 sm:grid-cols-2">
            <div v-for="u in sub.usage" :key="u.key" class="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
              <div class="flex items-baseline justify-between text-sm">
                <span class="font-semibold text-slate-800 dark:text-slate-100">{{ u.label }}</span>
                <span class="tabular-nums text-slate-600 dark:text-slate-300">{{ u.used }} / {{ u.limit ?? '∞' }}</span>
              </div>
              <div class="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                <div
                  class="h-full rounded-full"
                  :class="u.warning ? 'bg-amber-500' : 'bg-primary-500'"
                  :style="{ width: `${Math.min(u.percent ?? 0, 100)}%` }"
                />
              </div>
              <p class="mt-1 text-[11px] text-slate-500">
                {{ formatPercent(u.percent) }} of {{ u.unit }}
              </p>
            </div>
          </div>
          <p v-if="Object.keys(sub.custom_limits ?? {}).length" class="mt-3 text-xs font-semibold text-violet-700 dark:text-violet-300">
            Custom limits are applied to this organiser.
          </p>
        </template>
        <EmptyState
          v-else
          icon="i-lucide-credit-card"
          title="No subscription"
          description="This organiser has no subscription. Assign a plan to let them publish events."
        />
      </PlatformOrganiserPanel>

      <div class="grid gap-3 sm:grid-cols-2">
        <AdminStatCard label="Total paid" :value="money(data.totals.paid, data.totals.currency)" icon="i-lucide-badge-check" icon-wrap="bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-300" />
        <AdminStatCard label="Outstanding balance" :value="money(data.totals.outstanding, data.totals.currency)" icon="i-lucide-wallet" icon-wrap="bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-300" />
      </div>

      <PlatformOrganiserPanel title="Payment history" description="Subscription and onboarding orders">
        <div v-if="data.invoices.length" class="overflow-x-auto">
          <table class="w-full min-w-[640px] text-left">
            <thead>
              <tr class="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                <th class="py-2 pr-3">
                  Date
                </th>
                <th class="px-3 py-2">
                  Description
                </th>
                <th class="px-3 py-2">
                  Status
                </th>
                <th class="px-3 py-2 text-right">
                  Total
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="inv in data.invoices" :key="inv.order_id" class="border-t border-slate-100 dark:border-slate-800">
                <td class="whitespace-nowrap py-2 pr-3 text-sm text-slate-600 dark:text-slate-300">
                  {{ formatDate(inv.paid_at ?? inv.created_at) }}
                </td>
                <td class="px-3 py-2 text-sm text-slate-800 dark:text-slate-100">
                  {{ humanize(inv.action) || 'Order' }}<template v-if="inv.plan_name">
                    · {{ inv.plan_name }}
                  </template>
                  <span v-if="inv.billing_cycle" class="text-xs text-slate-500"> ({{ inv.billing_cycle }})</span>
                </td>
                <td class="px-3 py-2 text-xs font-semibold capitalize">
                  {{ inv.payment_status ?? inv.status }}
                </td>
                <td class="px-3 py-2 text-right text-sm tabular-nums">
                  {{ money(inv.total, inv.currency) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-else class="text-sm text-slate-500 dark:text-slate-400">
          No payments recorded.
        </p>
      </PlatformOrganiserPanel>

      <div class="grid gap-4 lg:grid-cols-2">
        <PlatformOrganiserPanel title="Event allocation ledger" description="Credits granted and consumed">
          <ul v-if="data.credit_ledger.length" class="max-h-80 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
            <li v-for="entry in data.credit_ledger" :key="entry.id" class="flex items-center justify-between gap-3 py-2 text-sm">
              <div class="min-w-0">
                <p class="font-semibold text-slate-800 dark:text-slate-100">
                  {{ humanize(entry.entry_type) }}
                </p>
                <p class="truncate text-xs text-slate-500">
                  {{ entry.reason ?? '' }} {{ formatDate(entry.created_at) }}
                </p>
              </div>
              <div class="text-right tabular-nums">
                <p class="font-semibold" :class="entry.quantity < 0 ? 'text-red-600' : 'text-emerald-600'">
                  {{ entry.quantity > 0 ? '+' : '' }}{{ entry.quantity }}
                </p>
                <p class="text-[11px] text-slate-500">
                  balance {{ entry.balance_after }}
                </p>
              </div>
            </li>
          </ul>
          <p v-else class="text-sm text-slate-500 dark:text-slate-400">
            No credit movements yet.
          </p>
        </PlatformOrganiserPanel>

        <PlatformOrganiserPanel title="Subscription changes" description="Plan, validity and entitlement history">
          <ul v-if="data.audit.length" class="max-h-80 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
            <li v-for="a in data.audit" :key="a.id" class="py-2 text-sm">
              <p class="font-semibold text-slate-800 dark:text-slate-100">
                {{ humanize(a.action) }}
              </p>
              <p class="text-xs text-slate-500">
                {{ a.actor ?? 'System' }} · {{ formatDate(a.at, true) }}
              </p>
            </li>
          </ul>
          <p v-else class="text-sm text-slate-500 dark:text-slate-400">
            No changes recorded.
          </p>
        </PlatformOrganiserPanel>
      </div>

      <PlatformOrganiserSubscriptionDialog
        v-model="dialogOpen"
        :kind="dialogKind"
        :organization-id="organizationId"
        :tab="data"
        @done="onDone"
      />
    </template>
  </div>
</template>
