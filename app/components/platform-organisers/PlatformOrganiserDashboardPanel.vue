<script setup lang="ts">
import type { OrganiserLifecycle } from '~/types/platformOrganiser'
import {
  LIFECYCLE_META,
  LIFECYCLE_ORDER,
  formatDate,
  formatNumber,
  formatPercent,
  formatRevenue,
  isoDay
} from '~/utils/platformOrganiser'

const emit = defineEmits<{
  /** Drill down: apply these lifecycle filters in the directory below. */
  filter: [lifecycle: OrganiserLifecycle[]]
}>()

const store = usePlatformOrganisersStore()

const preset = ref<'7' | '30' | '90' | 'custom'>('30')
const dateFrom = ref('')
const dateTo = ref('')
const compare = ref(true)
const error = ref<string | null>(null)

function applyPreset(days: number): void {
  const end = new Date()
  const start = new Date()
  start.setDate(end.getDate() - (days - 1))
  dateFrom.value = isoDay(start)
  dateTo.value = isoDay(end)
}

async function load(): Promise<void> {
  error.value = null
  try {
    await store.fetchDashboard({
      date_from: dateFrom.value || undefined,
      date_to: dateTo.value || undefined,
      compare: compare.value
    })
  }
  catch {
    error.value = 'Could not load the dashboard.'
  }
}

function choosePreset(value: '7' | '30' | '90'): void {
  preset.value = value
  applyPreset(Number(value))
  void load()
}

function onCustomDate(): void {
  preset.value = 'custom'
  if (dateFrom.value && dateTo.value && dateFrom.value <= dateTo.value) void load()
}

onMounted(() => {
  applyPreset(30)
  void load()
})

watch(compare, () => {
  void load()
})

const data = computed(() => store.dashboard)
const loading = computed(() => store.loadingDashboard && !data.value)

function change(key: string): number | null {
  return data.value?.comparison?.change_percent?.[key] ?? null
}

function changeLabel(key: string): string | undefined {
  const value = change(key)
  if (value === null || value === undefined) return data.value?.comparison ? 'No prior data' : undefined
  const sign = value > 0 ? '+' : ''
  return `${sign}${value}% vs previous period`
}

const lifecycleBars = computed(() => {
  const counts = data.value?.lifecycle ?? {}
  const total = Object.values(counts).reduce((a, b) => a + b, 0)
  return LIFECYCLE_ORDER.map(key => ({
    key,
    meta: LIFECYCLE_META[key],
    count: counts[key] ?? 0,
    percent: total ? ((counts[key] ?? 0) / total) * 100 : 0
  })).filter(b => b.count > 0)
})

const totals = computed(() => data.value?.totals)
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-end gap-3">
      <div class="inline-flex overflow-hidden rounded-xl border border-slate-200 bg-white text-sm dark:border-slate-700 dark:bg-slate-900">
        <button
          v-for="d in (['7', '30', '90'] as const)"
          :key="d"
          type="button"
          class="px-3 py-1.5 font-semibold transition"
          :class="preset === d ? 'bg-primary-500 text-white' : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'"
          @click="choosePreset(d)"
        >
          {{ d }}d
        </button>
      </div>
      <div class="w-40">
        <AppInput v-model="dateFrom" type="date" label="From" size="sm" @update:model-value="onCustomDate" />
      </div>
      <div class="w-40">
        <AppInput v-model="dateTo" type="date" label="To" size="sm" @update:model-value="onCustomDate" />
      </div>
      <AppCheckbox v-model="compare" label="Compare with previous period" class="pb-2" />
      <p v-if="data" class="pb-2 text-xs text-slate-500 dark:text-slate-400">
        {{ formatDate(data.range.from) }} – {{ formatDate(data.range.to) }}
      </p>
    </div>

    <div v-if="error" class="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-900/10 dark:text-red-300">
      {{ error }}
      <AppButton size="sm" color="neutral" @click="load">
        Retry
      </AppButton>
    </div>

    <PlatformOrganiserSkeleton v-if="loading" variant="cards" :rows="8" />

    <template v-else-if="data && totals">
      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <AdminStatCard
          label="Total organisers"
          :value="totals.organisers"
          icon="i-lucide-building"
          clickable
          @click="emit('filter', [])"
        />
        <AdminStatCard
          label="Active"
          :value="totals.active"
          icon="i-lucide-check-circle"
          icon-wrap="bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-300"
          clickable
          @click="emit('filter', ['active'])"
        />
        <AdminStatCard
          label="Pending approvals"
          :value="totals.pending_approval"
          :hint="`${totals.pending_verification} awaiting verification`"
          icon="i-lucide-clipboard-list"
          icon-wrap="bg-sky-100 text-sky-600 dark:bg-sky-900/30 dark:text-sky-300"
          clickable
          @click="emit('filter', ['pending_verification', 'pending_approval'])"
        />
        <AdminStatCard
          label="Suspended"
          :value="totals.suspended"
          :hint="`${totals.inactive} inactive`"
          icon="i-lucide-ban"
          icon-wrap="bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-300"
          clickable
          @click="emit('filter', ['suspended'])"
        />
        <AdminStatCard
          label="Events managed"
          :value="data.events.total"
          :hint="`${data.events.published} published · ${data.events.completed} completed`"
          icon="i-lucide-calendar"
        />
        <AdminStatCard
          label="Registrations"
          :value="formatNumber(data.period.registrations)"
          :hint="changeLabel('registrations')"
          :hint-icon="(change('registrations') ?? 0) >= 0 ? 'i-lucide-trending-up' : 'i-lucide-trending-down'"
          icon="i-lucide-ticket"
        />
        <AdminStatCard
          label="Participants"
          :value="formatNumber(data.period.participants)"
          :hint="changeLabel('participants')"
          icon="i-lucide-users"
        />
        <AdminStatCard
          label="Revenue in period"
          :value="formatRevenue(data.period.revenue)"
          icon="i-lucide-wallet"
        />
      </div>

      <div class="grid gap-4 lg:grid-cols-3">
        <PlatformOrganiserPanel title="Activity trend" description="Daily registrations, events and new organisers" class="lg:col-span-2">
          <PlatformOrganiserTrendChart v-if="data.trend.length" :points="data.trend" />
          <EmptyState v-else title="No activity in this period" icon="i-lucide-activity" />
          <dl v-if="data.comparison" class="mt-3 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 text-xs sm:grid-cols-4 dark:border-slate-800">
            <div
v-for="item in [
              { key: 'organisers_created', label: 'New organisers' },
              { key: 'events_created', label: 'Events created' },
              { key: 'registrations', label: 'Registrations' },
              { key: 'participants', label: 'Participants' }
            ]" :key="item.key">
              <dt class="text-slate-500 dark:text-slate-400">
                {{ item.label }}
              </dt>
              <dd class="font-semibold text-slate-900 dark:text-white">
                {{ formatNumber(data.period[item.key as 'registrations']) }}
                <span
                  class="ml-1 font-semibold"
                  :class="(change(item.key) ?? 0) >= 0 ? 'text-emerald-600' : 'text-red-600'"
                >{{ change(item.key) === null ? '' : `${(change(item.key) ?? 0) > 0 ? '+' : ''}${change(item.key)}%` }}</span>
              </dd>
            </div>
          </dl>
        </PlatformOrganiserPanel>

        <PlatformOrganiserPanel title="Account status" description="Click a status to filter the directory">
          <div v-if="lifecycleBars.length" class="space-y-3">
            <div class="flex h-3 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                v-for="b in lifecycleBars"
                :key="b.key"
                :class="b.meta.dot"
                :style="{ width: `${b.percent}%` }"
                :title="`${b.meta.label}: ${b.count}`"
              />
            </div>
            <ul class="space-y-1.5">
              <li v-for="b in lifecycleBars" :key="b.key">
                <button
                  type="button"
                  class="flex w-full items-center justify-between rounded-lg px-2 py-1 text-sm hover:bg-slate-50 dark:hover:bg-slate-800"
                  @click="emit('filter', [b.key])"
                >
                  <span class="flex items-center gap-2 text-slate-700 dark:text-slate-200">
                    <span class="size-2 rounded-full" :class="b.meta.dot" />
                    {{ b.meta.label }}
                  </span>
                  <span class="font-semibold tabular-nums text-slate-900 dark:text-white">{{ b.count }}</span>
                </button>
              </li>
            </ul>
          </div>
          <EmptyState v-else title="No organisers yet" icon="i-lucide-building" />
        </PlatformOrganiserPanel>
      </div>

      <div class="grid gap-4 lg:grid-cols-3">
        <PlatformOrganiserPanel title="Subscription utilisation" description="Event credits across active subscriptions">
          <div class="space-y-3">
            <div>
              <div class="mb-1 flex items-baseline justify-between text-sm">
                <span class="font-semibold text-slate-900 dark:text-white">{{ formatPercent(data.subscriptions.utilisation_percent) }}</span>
                <span class="text-xs text-slate-500 dark:text-slate-400">
                  {{ data.subscriptions.credits_consumed }} of {{ data.subscriptions.credits_allocated }} credits used
                </span>
              </div>
              <div class="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  class="h-full rounded-full bg-primary-500"
                  :style="{ width: `${Math.min(data.subscriptions.utilisation_percent ?? 0, 100)}%` }"
                />
              </div>
            </div>
            <ul v-if="Object.keys(data.subscriptions.by_plan).length" class="space-y-1 text-sm">
              <li
                v-for="(count, plan) in data.subscriptions.by_plan"
                :key="plan"
                class="flex justify-between text-slate-600 dark:text-slate-300"
              >
                <span>{{ plan }}</span>
                <span class="font-semibold tabular-nums">{{ count }}</span>
              </li>
            </ul>
          </div>
        </PlatformOrganiserPanel>

        <PlatformOrganiserPanel title="Expiring soon" description="Subscriptions ending within 30 days">
          <ul v-if="data.subscriptions.expiring.length" class="divide-y divide-slate-100 dark:divide-slate-800">
            <li v-for="item in data.subscriptions.expiring" :key="item.organizer_id" class="py-2 text-sm">
              <NuxtLink
                v-if="item.organization_id"
                :to="`/platform/organisers/${item.organization_id}`"
                class="font-semibold text-slate-900 hover:text-primary-600 dark:text-white"
              >
                {{ item.organization_name ?? item.owner ?? 'Unknown organiser' }}
              </NuxtLink>
              <span v-else class="font-semibold text-slate-900 dark:text-white">
                {{ item.owner ?? 'Unknown organiser' }}
              </span>
              <p class="text-xs text-slate-500 dark:text-slate-400">
                {{ item.plan }} · ends {{ formatDate(item.ends_at) }}
              </p>
            </li>
          </ul>
          <p v-else class="text-sm text-slate-500 dark:text-slate-400">
            No subscriptions are due to expire.
          </p>
        </PlatformOrganiserPanel>

        <PlatformOrganiserPanel title="Most active organisers" description="By registrations in the period">
          <ol v-if="data.top_organisers.length" class="divide-y divide-slate-100 dark:divide-slate-800">
            <li v-for="(item, index) in data.top_organisers" :key="item.organization_id" class="flex items-center gap-3 py-2 text-sm">
              <span class="w-5 text-xs font-bold text-slate-400">{{ index + 1 }}</span>
              <NuxtLink
                :to="`/platform/organisers/${item.organization_id}`"
                class="min-w-0 flex-1 truncate font-semibold text-slate-900 hover:text-primary-600 dark:text-white"
              >
                {{ item.organization_name }}
              </NuxtLink>
              <span class="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                {{ formatNumber(item.registrations) }} reg · {{ item.events }} events
              </span>
            </li>
          </ol>
          <p v-else class="text-sm text-slate-500 dark:text-slate-400">
            No registrations in this period.
          </p>
        </PlatformOrganiserPanel>
      </div>
    </template>
  </div>
</template>
