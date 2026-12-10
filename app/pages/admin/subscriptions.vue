<script setup lang="ts">
import { formatMoney } from '~/utils/money'
import type { SubscriptionAddOn, SubscriptionPlan } from '~/types'

definePageMeta({
  layout: 'admin',
  middleware: 'admin'
})

const store = useSubscriptionStore()
const notifications = useNotifications()
const tab = ref<'plans' | 'addons' | 'organizers'>('plans')
const saving = ref(false)
const editingPlan = ref<SubscriptionPlan | null>(null)
const editingAddon = ref<SubscriptionAddOn | null>(null)
const assignOpen = ref(false)
const assignForm = reactive({
  organizer_id: '',
  plan_id: '',
  billing_cycle: 'monthly' as 'monthly' | 'annual',
  status: 'active',
  notes: ''
})
const orgSearch = ref('')
const orgStatus = ref('')
const orgPage = ref(1)
const orgPageSize = 12

const orgStatusOptions = [
  { label: 'All statuses', value: '' },
  ...['active', 'trialing', 'past_due', 'suspended', 'expired', 'cancelled', 'pending'].map(status => ({
    label: status,
    value: status
  }))
]

const trialUnitOptions = [
  { label: 'Use platform default', value: '' },
  { label: 'Days', value: 'days' },
  { label: 'Months', value: 'months' }
]

const billingCycleOptions = [
  { label: 'Monthly', value: 'monthly' },
  { label: 'Annual', value: 'annual' }
]

const trialUnitModel = computed({
  get: () => editingPlan.value?.trial_duration_unit || '',
  set: (value: string | null) => {
    if (!editingPlan.value) return
    editingPlan.value.trial_duration_unit = value === 'days' || value === 'months' ? value : null
  }
})

const catalog = computed(() => store.catalog)
const plans = computed(() => catalog.value?.plans || [])
const planOptions = computed(() =>
  plans.value.map(plan => ({ label: plan.name, value: plan.id }))
)
const addons = computed(() => catalog.value?.add_ons || [])
const features = computed(() => catalog.value?.features || [])

const orgLastPage = computed(() => Math.max(1, Math.ceil(store.adminTotal / orgPageSize) || 1))
const orgFrom = computed(() => (store.adminTotal === 0 ? 0 : (orgPage.value - 1) * orgPageSize + 1))
const orgTo = computed(() => Math.min(orgPage.value * orgPageSize, store.adminTotal))

function loadOrganizerPage() {
  return store.fetchOrganizerSubscriptions({
    page: orgPage.value,
    size: orgPageSize,
    search: orgSearch.value || undefined,
    status: orgStatus.value || undefined
  })
}

onMounted(async () => {
  await store.fetchAdminCatalog()
  await loadOrganizerPage()
  await store.fetchRevenue().catch(() => null)
})

watch([orgSearch, orgStatus], () => {
  if (orgPage.value !== 1) {
    orgPage.value = 1
    return
  }
  void loadOrganizerPage()
})

watch(orgPage, () => {
  void loadOrganizerPage()
})

function emptyPlan(): SubscriptionPlan {
  const entitlements = {
    features: Object.fromEntries(features.value.map(f => [f.key, false])),
    limits: { max_events: 3, max_attendees_per_event: 100, max_team_members: 1 }
  }
  return {
    id: '',
    slug: '',
    name: '',
    tagline: '',
    description: '',
    sort_order: 40,
    is_active: true,
    is_public: true,
    is_system: false,
    is_default: false,
    monthly_enabled: true,
    annual_enabled: true,
    monthly_price: 0,
    annual_price: 0,
    onboarding_fee: 0,
    package_price: 0,
    event_allowance: 3,
    validity_months: 12,
    validity_options: [
      { months: 3, price: 0, label: '3 months', enabled: true },
      { months: 6, price: 0, label: '6 months', enabled: true },
      { months: 12, price: 0, label: '12 months', enabled: true }
    ],
    currency: 'TZS',
    transaction_fee_percent: 3.5,
    transaction_fee_flat: 0,
    entitlements,
    trial_enabled: true
  }
}

function startEditPlan(plan?: SubscriptionPlan) {
  editingPlan.value = plan
    ? JSON.parse(JSON.stringify(plan)) as SubscriptionPlan
    : emptyPlan()
}

async function savePlan() {
  if (!editingPlan.value) return
  saving.value = true
  try {
    const payload = { ...editingPlan.value }
    if (!payload.id) delete (payload as { id?: string }).id
    await store.savePlan(payload)
    await store.fetchAdminCatalog()
    editingPlan.value = null
    notifications.success({ title: 'Plan saved' })
  }
  finally {
    saving.value = false
  }
}

function startEditAddon(addon?: SubscriptionAddOn) {
  editingAddon.value = addon
    ? JSON.parse(JSON.stringify(addon)) as SubscriptionAddOn
    : {
        id: '',
        slug: '',
        name: '',
        description: '',
        kind: 'quota',
        is_active: true,
        monthly_price: 0,
        annual_price: 0,
        currency: 'TZS',
        extra_entitlements: { features: {}, limits: {} }
      }
}

async function saveAddon() {
  if (!editingAddon.value) return
  saving.value = true
  try {
    const payload = { ...editingAddon.value }
    if (!payload.id) delete (payload as { id?: string }).id
    await store.saveAddOn(payload)
    await store.fetchAdminCatalog()
    editingAddon.value = null
    notifications.success({ title: 'Add-on saved' })
  }
  finally {
    saving.value = false
  }
}

async function assign() {
  saving.value = true
  try {
    await store.assignOrganizer({
      organizer_id: assignForm.organizer_id.trim(),
      plan_id: assignForm.plan_id,
      billing_cycle: assignForm.billing_cycle,
      status: assignForm.status,
      notes: assignForm.notes || undefined
    })
    assignOpen.value = false
    await loadOrganizerPage()
    notifications.success({ title: 'Subscription assigned' })
  }
  finally {
    saving.value = false
  }
}

async function adjustCredits(id: string, delta: number) {
  await store.patchOrganizer(id, {
    credit_delta: delta,
    credit_reason: delta > 0 ? 'Manual credit grant' : 'Manual credit reduction'
  })
  await loadOrganizerPage()
  await store.fetchRevenue().catch(() => null)
  notifications.success({ title: 'Event credits updated' })
}

async function extendTerm(id: string) {
  await store.patchOrganizer(id, { extend_months: 1, credit_reason: 'Manual validity extension' })
  await loadOrganizerPage()
  notifications.success({ title: 'Validity extended by 1 month' })
}

async function setStatus(id: string, status: string) {
  await store.patchOrganizer(id, { status })
  await loadOrganizerPage()
  notifications.success({ title: `Marked ${status}` })
}

async function trialAction(id: string, action: 'grant' | 'extend' | 'revoke' | 'terminate') {
  await store.adminTrialAction(
    action === 'extend' ? { action, extend_days: 14 } : { action, override_eligibility: true },
    id
  )
  await loadOrganizerPage()
  notifications.success({ title: `Trial ${action}` })
}

function featureOn(plan: SubscriptionPlan, key: string) {
  return Boolean(plan.entitlements?.features?.[key])
}

function toggleFeature(key: string) {
  if (!editingPlan.value) return
  const current = Boolean(editingPlan.value.entitlements.features[key])
  editingPlan.value.entitlements.features[key] = !current
}
</script>

<template>
  <div class="space-y-5">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
          Subscriptions
        </h1>
        <p class="mt-1 text-sm font-medium text-slate-500">
          Configure packages, add-ons, transaction fees, and organiser entitlements.
        </p>
      </div>
      <div class="flex gap-2">
        <AppButton
          v-if="tab === 'plans'"
          type="button"
          @click="startEditPlan()"
        >
          New plan
        </AppButton>
        <AppButton
          v-else-if="tab === 'addons'"
          type="button"
          @click="startEditAddon()"
        >
          New add-on
        </AppButton>
        <AppButton
          v-else
          type="button"
          @click="assignOpen = true"
        >
          Assign plan
        </AppButton>
      </div>
    </div>

    <div class="flex gap-2">
      <button
        v-for="item in [
          { id: 'plans', label: 'Plans' },
          { id: 'addons', label: 'Add-ons' },
          { id: 'organizers', label: 'Organisers' }
        ]"
        :key="item.id"
        type="button"
        class="rounded-full px-4 py-1.5 text-sm font-bold"
        :class="tab === item.id ? 'bg-primary-500 text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'"
        @click="tab = item.id as typeof tab"
      >
        {{ item.label }}
      </button>
    </div>

    <div
      v-if="store.revenue"
      class="grid gap-3 sm:grid-cols-4"
    >
      <article class="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <p class="text-xs font-bold uppercase text-slate-400">Package revenue</p>
        <p class="mt-1 text-lg font-bold">{{ formatMoney(Number(store.revenue.subscription_revenue), store.revenue.currency) }}</p>
      </article>
      <article class="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <p class="text-xs font-bold uppercase text-slate-400">Onboarding revenue</p>
        <p class="mt-1 text-lg font-bold">{{ formatMoney(Number(store.revenue.onboarding_revenue), store.revenue.currency) }}</p>
      </article>
      <article class="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <p class="text-xs font-bold uppercase text-slate-400">Credit revenue</p>
        <p class="mt-1 text-lg font-bold">{{ formatMoney(Number(store.revenue.credit_revenue), store.revenue.currency) }}</p>
      </article>
      <article class="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <p class="text-xs font-bold uppercase text-slate-400">Credits consumed</p>
        <p class="mt-1 text-lg font-bold">{{ store.revenue.credits_consumed }} / {{ store.revenue.credits_allocated }}</p>
      </article>
    </div>

    <div v-if="tab === 'plans'" class="grid gap-4 lg:grid-cols-3">
      <article
        v-for="plan in plans"
        :key="plan.id"
        class="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        <div class="flex items-start justify-between gap-3">
          <div>
            <p class="text-lg font-bold text-slate-900 dark:text-white">
              {{ plan.name }}
            </p>
            <p class="text-sm text-slate-500">
              {{ plan.tagline }}
            </p>
          </div>
          <span
            class="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase"
            :class="plan.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'"
          >
            {{ plan.is_active ? 'Active' : 'Off' }}
          </span>
        </div>
        <p class="mt-4 text-2xl font-bold text-slate-900 dark:text-white">
          {{ formatMoney(Number(plan.package_price || plan.monthly_price), plan.currency) }}
          <span class="text-sm font-medium text-slate-400">/ {{ plan.validity_months || 12 }} mo</span>
        </p>
        <p class="text-xs font-medium text-slate-500">
          Onboarding {{ formatMoney(Number(plan.onboarding_fee || 0), plan.currency) }}
          · {{ plan.event_allowance == null ? 'Custom event allowance' : `${plan.event_allowance} event credits` }}
          · ticket fee {{ plan.transaction_fee_percent }}%
        </p>
        <ul class="mt-4 space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
          <li
            v-for="feature in features.filter(item => featureOn(plan, item.key))"
            :key="feature.key"
          >
            {{ feature.label }}
          </li>
        </ul>
        <AppButton
          class="mt-5"
          color="neutral"
          type="button"
          @click="startEditPlan(plan)"
        >
          Customize
        </AppButton>
      </article>
    </div>

    <div v-if="tab === 'addons'" class="grid gap-4 md:grid-cols-2">
      <article
        v-for="addon in addons"
        :key="addon.id"
        class="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        <div class="flex items-start justify-between">
          <div>
            <p class="font-bold text-slate-900 dark:text-white">
              {{ addon.name }}
            </p>
            <p class="mt-1 text-sm text-slate-500">
              {{ addon.description }}
            </p>
          </div>
          <span class="text-xs font-bold uppercase text-slate-400">{{ addon.kind }}</span>
        </div>
        <p class="mt-3 text-sm font-semibold">
          {{ formatMoney(addon.monthly_price, addon.currency) }}/mo
        </p>
        <AppButton
          class="mt-4"
          color="neutral"
          type="button"
          @click="startEditAddon(addon)"
        >
          Edit
        </AppButton>
      </article>
    </div>

    <div v-if="tab === 'organizers'" class="space-y-4">
      <div class="flex flex-col gap-3 sm:flex-row">
        <input
          v-model="orgSearch"
          class="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
          placeholder="Search organiser email or name"
        >
        <AppSingleSelect
          v-model="orgStatus"
          class="min-w-[12rem] sm:w-56"
          hide-label
          label="Status"
          :options="orgStatusOptions"
          :show-selected-chip="false"
        />
      </div>
      <div class="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table class="min-w-full text-left text-sm">
          <thead class="text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th class="px-4 py-3">
                Organiser
              </th>
              <th class="px-4 py-3">
                Plan
              </th>
              <th class="px-4 py-3">
                Status
              </th>
              <th class="px-4 py-3">
                Period
              </th>
              <th class="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in store.adminSubs"
              :key="row.id"
              class="border-t border-slate-100 dark:border-slate-800"
            >
              <td class="px-4 py-3">
                <p class="font-semibold">
                  {{ row.organizer_name || row.organizer_id }}
                </p>
                <p class="text-xs text-slate-500">
                  {{ row.organizer_email }}
                </p>
              </td>
              <td class="px-4 py-3">
                {{ row.plan.name }}
              </td>
              <td class="px-4 py-3 capitalize">
                {{ row.status.replace('_', ' ') }}
                <span
                  v-if="row.is_trial"
                  class="ml-1 text-[10px] font-bold uppercase text-primary-600"
                >trial · {{ row.trial_days_remaining }}d</span>
              </td>
              <td class="px-4 py-3 text-xs text-slate-500">
                {{ new Date(row.current_period_end).toLocaleDateString() }}
                <span
                  v-if="row.credits"
                  class="mt-1 block"
                >
                  {{ row.credits.unlimited ? 'Unlimited' : `${row.credits.available ?? 0} left` }}
                  · {{ row.credits.consumed }} used
                </span>
              </td>
              <td class="px-4 py-3 text-right">
                <div class="flex flex-wrap justify-end gap-2">
                  <button
                    class="text-xs font-bold text-primary-600"
                    type="button"
                    @click="adjustCredits(row.id, 1)"
                  >
                    +1 credit
                  </button>
                  <button
                    class="text-xs font-bold text-primary-600"
                    type="button"
                    @click="extendTerm(row.id)"
                  >
                    +1 month
                  </button>
                  <button
                    v-if="!row.is_trial"
                    class="text-xs font-bold text-primary-600"
                    type="button"
                    @click="trialAction(row.id, 'grant')"
                  >
                    Grant trial
                  </button>
                  <button
                    v-if="row.is_trial"
                    class="text-xs font-bold text-primary-600"
                    type="button"
                    @click="trialAction(row.id, 'extend')"
                  >
                    Extend 14d
                  </button>
                  <button
                    v-if="row.is_trial"
                    class="text-xs font-bold text-amber-600"
                    type="button"
                    @click="trialAction(row.id, 'revoke')"
                  >
                    Revoke
                  </button>
                  <button
                    v-if="row.is_trial"
                    class="text-xs font-bold text-rose-600"
                    type="button"
                    @click="trialAction(row.id, 'terminate')"
                  >
                    End trial
                  </button>
                  <button
                    v-if="row.status !== 'suspended'"
                    class="text-xs font-bold text-rose-600"
                    type="button"
                    @click="setStatus(row.id, 'suspended')"
                  >
                    Suspend
                  </button>
                  <button
                    v-else
                    class="text-xs font-bold text-emerald-600"
                    type="button"
                    @click="setStatus(row.id, 'active')"
                  >
                    Restore
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div
        v-if="store.adminTotal > 0"
        class="border-t border-slate-100 px-4 py-3 dark:border-slate-800"
      >
        <AdminPagination
          :page="orgPage"
          :last-page="orgLastPage"
          :from="orgFrom"
          :to="orgTo"
          :total="store.adminTotal"
          noun="organisers"
          @page-change="orgPage = $event"
        />
      </div>
    </div>

    <div
      v-if="editingPlan"
      class="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/50 p-4"
    >
      <div class="mt-8 w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl dark:bg-slate-900">
        <h2 class="text-lg font-bold">
          {{ editingPlan.id ? 'Edit plan' : 'New plan' }}
        </h2>
        <div class="mt-4 grid gap-3 sm:grid-cols-2">
          <input
            v-model="editingPlan.name"
            class="rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            placeholder="Name"
          >
          <input
            v-model="editingPlan.slug"
            :disabled="Boolean(editingPlan.id)"
            class="rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            placeholder="slug"
          >
          <input
            v-model="editingPlan.tagline"
            class="sm:col-span-2 rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            placeholder="Tagline"
          >
          <textarea
            v-model="editingPlan.description"
            class="sm:col-span-2 rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            rows="3"
          />
          <label class="text-sm">
            Onboarding fee
            <input
              v-model.number="editingPlan.onboarding_fee"
              class="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
              min="0"
              type="number"
            >
          </label>
          <label class="text-sm">
            Package price
            <input
              v-model.number="editingPlan.package_price"
              class="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
              min="0"
              type="number"
            >
          </label>
          <label class="text-sm">
            Event credits
            <input
              v-model.number="editingPlan.event_allowance"
              class="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
              min="0"
              type="number"
            >
          </label>
          <label class="text-sm">
            Default validity (months)
            <input
              v-model.number="editingPlan.validity_months"
              class="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
              min="1"
              type="number"
            >
          </label>
          <label class="text-sm">
            Legacy monthly price
            <input
              v-model.number="editingPlan.monthly_price"
              class="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
              type="number"
            >
          </label>
          <label class="text-sm">
            Legacy 12-month price
            <input
              v-model.number="editingPlan.annual_price"
              class="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
              type="number"
            >
          </label>
          <label class="text-sm">
            Ticket fee %
            <input
              v-model.number="editingPlan.transaction_fee_percent"
              class="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
              type="number"
            >
          </label>
          <label class="text-sm">
            Max events
            <input
              v-model.number="editingPlan.entitlements.limits.max_events"
              class="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
              type="number"
            >
          </label>
          <label class="text-sm">
            Max attendees / event
            <input
              v-model.number="editingPlan.entitlements.limits.max_attendees_per_event"
              class="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
              type="number"
            >
          </label>
          <label class="flex items-center gap-2 text-sm font-semibold">
            <input
              v-model="editingPlan.is_active"
              type="checkbox"
            >
            Active
          </label>
          <label class="flex items-center gap-2 text-sm font-semibold">
            <input
              v-model="editingPlan.is_public"
              type="checkbox"
            >
            Public
          </label>
          <label class="flex items-center gap-2 text-sm font-semibold">
            <input
              v-model="editingPlan.trial_enabled"
              type="checkbox"
            >
            Trial eligible
          </label>
          <label class="text-sm">
            Trial duration (optional)
            <input
              v-model.number="editingPlan.trial_duration_value"
              class="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
              type="number"
              min="1"
            >
          </label>
          <AppSingleSelect
            v-model="trialUnitModel"
            label="Trial unit"
            :options="trialUnitOptions"
            :show-selected-chip="false"
          />
        </div>
        <div class="mt-4 grid gap-2 sm:grid-cols-2">
          <label
            v-for="feature in features"
            :key="feature.key"
            class="flex items-center gap-2 text-sm"
          >
            <input
              :checked="featureOn(editingPlan, feature.key)"
              type="checkbox"
              @change="toggleFeature(feature.key)"
            >
            {{ feature.label }}
          </label>
        </div>
        <div class="mt-5 flex justify-end gap-2">
          <AppButton
            color="neutral"
            type="button"
            @click="editingPlan = null"
          >
            Cancel
          </AppButton>
          <AppButton
            :loading="saving"
            type="button"
            @click="savePlan"
          >
            Save
          </AppButton>
        </div>
      </div>
    </div>

    <div
      v-if="editingAddon"
      class="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/50 p-4"
    >
      <div class="mt-16 w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl dark:bg-slate-900">
        <h2 class="text-lg font-bold">
          {{ editingAddon.id ? 'Edit add-on' : 'New add-on' }}
        </h2>
        <div class="mt-4 grid gap-3">
          <input
            v-model="editingAddon.name"
            class="rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            placeholder="Name"
          >
          <input
            v-model="editingAddon.slug"
            :disabled="Boolean(editingAddon.id)"
            class="rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            placeholder="slug"
          >
          <textarea
            v-model="editingAddon.description"
            class="rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            rows="3"
          />
          <input
            v-model.number="editingAddon.monthly_price"
            class="rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            type="number"
          >
          <label class="flex items-center gap-2 text-sm font-semibold">
            <input
              v-model="editingAddon.is_active"
              type="checkbox"
            >
            Active
          </label>
        </div>
        <div class="mt-5 flex justify-end gap-2">
          <AppButton
            color="neutral"
            type="button"
            @click="editingAddon = null"
          >
            Cancel
          </AppButton>
          <AppButton
            :loading="saving"
            type="button"
            @click="saveAddon"
          >
            Save
          </AppButton>
        </div>
      </div>
    </div>

    <div
      v-if="assignOpen"
      class="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/50 p-4"
    >
      <div class="mt-16 w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl dark:bg-slate-900">
        <h2 class="text-lg font-bold">
          Assign organiser plan
        </h2>
        <div class="mt-4 grid gap-3">
          <input
            v-model="assignForm.organizer_id"
            class="rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            placeholder="Organiser user ID"
          >
          <AppSingleSelect
            v-model="assignForm.plan_id"
            hide-label
            label="Plan"
            placeholder="Select plan"
            :options="planOptions"
            :show-selected-chip="false"
          />
          <AppSingleSelect
            v-model="assignForm.billing_cycle"
            hide-label
            label="Billing cycle"
            :options="billingCycleOptions"
            :show-selected-chip="false"
          />
        </div>
        <div class="mt-5 flex justify-end gap-2">
          <AppButton
            color="neutral"
            type="button"
            @click="assignOpen = false"
          >
            Cancel
          </AppButton>
          <AppButton
            :disabled="!assignForm.organizer_id || !assignForm.plan_id"
            :loading="saving"
            type="button"
            @click="assign"
          >
            Assign
          </AppButton>
        </div>
      </div>
    </div>
  </div>
</template>
