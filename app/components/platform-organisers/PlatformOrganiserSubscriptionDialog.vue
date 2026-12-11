<script setup lang="ts">
import type { OrganiserSubscriptionTab } from '~/types/platformOrganiser'

export type SubscriptionDialogKind =
  | 'assign'
  | 'change'
  | 'extend'
  | 'credits'
  | 'exception'
  | 'trial'
  | 'suspend'
  | 'restore'

/** All subscription administration dialogs share this component; each kind has its own fields. */
const props = defineProps<{
  modelValue: boolean
  kind: SubscriptionDialogKind
  organizationId: string
  tab: OrganiserSubscriptionTab
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  done: []
}>()

const store = usePlatformOrganisersStore()
const notifications = useNotifications()

const planId = ref('')
const cycle = ref<'monthly' | 'annual'>('monthly')
const status = ref<'active' | 'trialing' | 'pending'>('active')
const notes = ref('')
const limits = ref<Record<string, number | null>>({})
const extendUnit = ref<'days' | 'months'>('months')
const extendValue = ref<number | string>(1)
const creditDelta = ref<number | string>(0)
const cancelAtPeriodEnd = ref(false)
const reference = ref('')
const trialAction = ref<'grant' | 'extend' | 'revoke' | 'terminate'>('grant')
const trialUnit = ref<'days' | 'months'>('days')
const trialValue = ref<number | string>(14)
const overrideEligibility = ref(false)

const sub = computed(() => props.tab.subscription)
const extendN = computed(() => Number(extendValue.value))
const creditN = computed(() => Number(creditDelta.value))
const trialN = computed(() => Number(trialValue.value))

watch(() => props.modelValue, (open) => {
  if (!open) return
  planId.value = props.kind === 'assign' ? '' : (sub.value?.plan.id ?? '')
  cycle.value = (sub.value?.billing_cycle as 'monthly' | 'annual') ?? 'monthly'
  status.value = 'active'
  notes.value = ''
  limits.value = { ...(sub.value?.custom_limits ?? {}) }
  extendUnit.value = 'months'
  extendValue.value = 1
  creditDelta.value = 0
  cancelAtPeriodEnd.value = Boolean(sub.value?.cancel_at_period_end)
  reference.value = ''
  trialAction.value = sub.value?.is_trial ? 'extend' : 'grant'
  trialUnit.value = 'days'
  trialValue.value = 14
  overrideEligibility.value = false
})

const meta = computed(() => {
  const plan = sub.value?.plan.name
  switch (props.kind) {
    case 'assign': return { title: 'Assign a subscription', description: 'Start a subscription for this organiser. Billing and entitlement rules still apply.', confirm: 'Assign plan', icon: 'i-lucide-credit-card', tone: 'primary' as const }
    case 'change': return { title: 'Change plan or terms', description: `Currently on ${plan ?? 'no plan'}. Changes take effect immediately.`, confirm: 'Save changes', icon: 'i-lucide-refresh-cw', tone: 'primary' as const }
    case 'extend': return { title: 'Extend validity', description: 'Push the subscription end date forward without billing.', confirm: 'Extend subscription', icon: 'i-lucide-calendar-plus', tone: 'primary' as const }
    case 'credits': return { title: 'Adjust event allocation', description: 'Add or remove event credits. Use a negative number to remove credits.', confirm: 'Adjust credits', icon: 'i-lucide-ticket', tone: 'primary' as const }
    case 'exception': return { title: 'Apply a subscription exception', description: 'Override limits for this organiser. Record the approval reference.', confirm: 'Apply exception', icon: 'i-lucide-sliders-horizontal', tone: 'primary' as const }
    case 'trial': return { title: 'Manage trial', description: 'Grant, extend or end a trial period.', confirm: 'Apply', icon: 'i-lucide-clock', tone: 'primary' as const }
    case 'suspend': return { title: 'Suspend subscription access', description: 'Paid features are blocked until access is restored. Historical records are kept.', confirm: 'Suspend access', icon: 'i-lucide-ban', tone: 'danger' as const }
    case 'restore':
    default: return { title: 'Restore subscription access', description: 'Re-enable paid features for this organiser.', confirm: 'Restore access', icon: 'i-lucide-rotate-ccw', tone: 'success' as const }
  }
})

const blocker = computed<string | null>(() => {
  switch (props.kind) {
    case 'assign': return planId.value ? null : 'Choose a plan.'
    case 'extend': return extendN.value >= 1 ? null : 'Enter a number of days or months.'
    case 'credits': return Number.isInteger(creditN.value) && creditN.value !== 0 ? null : 'Enter a non-zero whole number.'
    case 'exception':
      return reference.value.trim().length < 3
        ? 'Enter the approval reference.'
        : Object.keys(limits.value).length ? null : 'Override at least one limit.'
    case 'trial':
      if (trialAction.value === 'grant') return planId.value && trialN.value >= 1 ? null : 'Choose a plan and a duration.'
      if (trialAction.value === 'extend') return trialN.value >= 1 ? null : 'Enter the number of days.'
      return null
    case 'change': {
      const s = sub.value
      if (!s) return 'No active subscription to change.'
      const changed = planId.value !== s.plan.id || cycle.value !== s.billing_cycle
        || cancelAtPeriodEnd.value !== s.cancel_at_period_end
        || JSON.stringify(limits.value) !== JSON.stringify(s.custom_limits ?? {})
        || notes.value.trim() !== ''
      return changed ? null : 'Change at least one field.'
    }
    default: return null
  }
})

async function run(reason: string): Promise<unknown> {
  const id = props.organizationId
  const body: Record<string, unknown> = { reason }
  switch (props.kind) {
    case 'assign':
      return store.subscriptionAction(id, 'assign', {
        ...body,
        plan_id: planId.value,
        billing_cycle: cycle.value,
        status: status.value,
        custom_limits: Object.keys(limits.value).length ? limits.value : null,
        notes: notes.value.trim() || null
      })
    case 'change':
      return store.subscriptionAction(id, 'change', {
        ...body,
        plan_id: planId.value && planId.value !== sub.value?.plan.id ? planId.value : null,
        billing_cycle: cycle.value !== sub.value?.billing_cycle ? cycle.value : null,
        custom_limits: JSON.stringify(limits.value) !== JSON.stringify(sub.value?.custom_limits ?? {}) ? limits.value : null,
        cancel_at_period_end: cancelAtPeriodEnd.value !== sub.value?.cancel_at_period_end ? cancelAtPeriodEnd.value : null,
        notes: notes.value.trim() || null
      })
    case 'extend':
      return store.subscriptionAction(id, 'change', {
        ...body,
        [extendUnit.value === 'months' ? 'extend_months' : 'extend_days']: extendN.value
      })
    case 'credits':
      return store.subscriptionAction(id, 'change', { ...body, credit_delta: creditN.value })
    case 'exception':
      return store.subscriptionAction(id, 'exception', { ...body, custom_limits: limits.value, reference: reference.value.trim() })
    case 'trial':
      return store.subscriptionAction(id, 'trial', {
        ...body,
        action: trialAction.value,
        plan_id: trialAction.value === 'grant' ? planId.value : null,
        duration_unit: trialAction.value === 'grant' ? trialUnit.value : null,
        duration_value: trialAction.value === 'grant' ? trialN.value : null,
        extend_days: trialAction.value === 'extend' ? trialN.value : null,
        override_eligibility: overrideEligibility.value
      })
    case 'suspend':
      return store.subscriptionAction(id, 'suspend', body)
    case 'restore':
      return store.subscriptionAction(id, 'restore', body)
  }
}

function onDone(): void {
  notifications.success('Subscription updated')
  emit('done')
}

const showPlan = computed(() => ['assign', 'change'].includes(props.kind) || (props.kind === 'trial' && trialAction.value === 'grant'))
const showLimits = computed(() => ['assign', 'change', 'exception'].includes(props.kind))
</script>

<template>
  <PlatformOrganiserReasonDialog
    :model-value="modelValue"
    :title="meta.title"
    :description="meta.description"
    :tone="meta.tone"
    :icon="meta.icon"
    :confirm-label="meta.confirm"
    :blocker="blocker"
    :handler="run"
    @update:model-value="emit('update:modelValue', $event)"
    @done="onDone"
  >
    <div class="space-y-3">
      <div v-if="kind === 'trial'" class="flex flex-col gap-1.5">
        <label class="ml-1 text-sm font-semibold text-slate-700 dark:text-slate-300">Trial action</label>
        <select v-model="trialAction" class="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
          <option value="grant">
            Grant a new trial
          </option>
          <option value="extend">
            Extend current trial
          </option>
          <option value="revoke">
            Revoke trial
          </option>
          <option value="terminate">
            Terminate trial now
          </option>
        </select>
      </div>

      <div v-if="showPlan" class="flex flex-col gap-1.5">
        <label class="ml-1 text-sm font-semibold text-slate-700 dark:text-slate-300">Plan</label>
        <select v-model="planId" class="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
          <option v-if="kind !== 'change'" value="">
            Select a plan…
          </option>
          <option v-for="p in tab.plans" :key="p.id" :value="p.id">
            {{ p.name }} · {{ p.currency }} {{ p.monthly_price }}/mo
          </option>
        </select>
      </div>

      <div v-if="kind === 'assign' || kind === 'change'" class="grid gap-3 sm:grid-cols-2">
        <div class="flex flex-col gap-1.5">
          <label class="ml-1 text-sm font-semibold text-slate-700 dark:text-slate-300">Billing cycle</label>
          <select v-model="cycle" class="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
            <option value="monthly">
              Monthly
            </option>
            <option value="annual">
              Annual
            </option>
          </select>
        </div>
        <div v-if="kind === 'assign'" class="flex flex-col gap-1.5">
          <label class="ml-1 text-sm font-semibold text-slate-700 dark:text-slate-300">Starting status</label>
          <select v-model="status" class="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
            <option value="active">
              Active
            </option>
            <option value="trialing">
              Trialing
            </option>
            <option value="pending">
              Pending payment
            </option>
          </select>
        </div>
      </div>

      <AppCheckbox
        v-if="kind === 'change'"
        v-model="cancelAtPeriodEnd"
        label="Cancel at the end of the current period"
      />

      <div v-if="kind === 'extend'" class="grid gap-3 sm:grid-cols-2">
        <AppInput v-model="extendValue" type="number" min="1" label="Extend by" />
        <div class="flex flex-col gap-1.5">
          <label class="ml-1 text-sm font-semibold text-slate-700 dark:text-slate-300">Unit</label>
          <select v-model="extendUnit" class="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
            <option value="days">
              Days
            </option>
            <option value="months">
              Months
            </option>
          </select>
        </div>
      </div>
      <p v-if="kind === 'extend' && sub" class="text-xs text-slate-500 dark:text-slate-400">
        Currently valid until {{ new Date(sub.current_period_end).toLocaleDateString() }}.
      </p>

      <AppInput v-if="kind === 'credits'" v-model="creditDelta" type="number" label="Credits to add (negative to remove)" />
      <p v-if="kind === 'credits' && sub" class="text-xs text-slate-500 dark:text-slate-400">
        Currently {{ sub.credits.available ?? '—' }} available of {{ sub.credits.allocated }} allocated.
      </p>

      <AppInput v-if="kind === 'exception'" v-model="reference" label="Approval reference" placeholder="e.g. CONTRACT-2026-14" required />

      <template v-if="kind === 'trial' && trialAction !== 'revoke' && trialAction !== 'terminate'">
        <div class="grid gap-3 sm:grid-cols-2">
          <AppInput v-model="trialValue" type="number" min="1" :label="trialAction === 'extend' ? 'Extend by (days)' : 'Duration'" />
          <div v-if="trialAction === 'grant'" class="flex flex-col gap-1.5">
            <label class="ml-1 text-sm font-semibold text-slate-700 dark:text-slate-300">Unit</label>
            <select v-model="trialUnit" class="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
              <option value="days">
                Days
              </option>
              <option value="months">
                Months
              </option>
            </select>
          </div>
        </div>
        <AppCheckbox
          v-model="overrideEligibility"
          label="Override trial eligibility"
          description="Allow a trial even if the organiser has used one before."
        />
      </template>

      <div v-if="showLimits">
        <p class="mb-2 ml-1 text-sm font-semibold text-slate-700 dark:text-slate-300">
          {{ kind === 'exception' ? 'Limit overrides' : 'Custom limits (optional)' }}
        </p>
        <PlatformOrganiserLimitsEditor v-model="limits" :keys="tab.limit_keys" />
      </div>

      <PlatformOrganiserTextarea
        v-if="kind === 'assign' || kind === 'change'"
        v-model="notes"
        label="Internal notes"
        :rows="2"
      />
    </div>
  </PlatformOrganiserReasonDialog>
</template>
