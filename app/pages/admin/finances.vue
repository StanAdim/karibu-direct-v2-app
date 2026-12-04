<script setup lang="ts">
import { useDebounceFn } from '@vueuse/core'
import { format } from 'date-fns'
import { formatMoney } from '~/utils/money'
import type { AdminTxStatus, AdminTxType } from '~/types'

definePageMeta({
  layout: 'admin',
  middleware: 'admin'
})

const notifications = useNotifications()
const config = useRuntimeConfig()
const brand = computed(() => config.public.appName || 'KaribuDirect')
const adminStore = useAdminStore()
const adminHeaderSearch = useState<string>('adminHeaderSearch', () => '')
const router = useRouter()

const rangePreset = ref<'30' | '90' | '365'>('30')
const filterType = ref<'all' | AdminTxType>('all')
const filterStatus = ref<'all' | AdminTxStatus>('all')
const page = ref(1)

const rangeModel = computed({
  get: () => rangePreset.value,
  set: (value: string | null) => {
    rangePreset.value = value === '90' || value === '365' ? value : '30'
  }
})
const typeModel = computed({
  get: () => filterType.value,
  set: (value: string | null) => {
    filterType.value = value === 'SALE' || value === 'REFUND' ? value : 'all'
  }
})
const statusModel = computed({
  get: () => filterStatus.value,
  set: (value: string | null) => {
    filterStatus.value = value === 'completed' || value === 'pending' || value === 'failed' ? value : 'all'
  }
})

const rangeOptions = [
  { label: 'Last 30 days', value: '30' },
  { label: 'Last 90 days', value: '90' },
  { label: 'Last 12 months', value: '365' }
]
const typeOptions = [
  { label: 'All types', value: 'all' },
  { label: 'Sale', value: 'SALE' },
  { label: 'Refund', value: 'REFUND' }
]
const statusOptions = [
  { label: 'All statuses', value: 'all' },
  { label: 'Completed', value: 'completed' },
  { label: 'Pending', value: 'pending' },
  { label: 'Failed', value: 'failed' }
]
const perPage = 10

const days = computed(() => Number(rangePreset.value))
const finances = computed(() => adminStore.finances)
const summary = computed(() => finances.value?.summary)
const currency = computed(() => summary.value?.currency || 'TZS')

async function load() {
  await adminStore.fetchFinances({
    page: page.value,
    size: perPage,
    tx_type: filterType.value,
    status: filterStatus.value,
    search: adminHeaderSearch.value || undefined,
    days: days.value
  })
}

watch([filterType, filterStatus, rangePreset], () => {
  page.value = 1
  void load()
})

watch(page, () => {
  void load()
})

watch(adminHeaderSearch, useDebounceFn(() => {
  page.value = 1
  void load()
}, 350))

onMounted(() => {
  void load()
})

const lastPage = computed(() => {
  const total = finances.value?.total ?? 0
  return Math.max(1, Math.ceil(total / perPage))
})

function typeBadge(t: AdminTxType): { label: string; class: string } {
  if (t === 'SALE') return { label: 'SALE', class: 'bg-primary-100 text-primary-700 dark:bg-primary-950/50 dark:text-primary-300' }
  return { label: 'REFUND', class: 'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200' }
}

function statusDisplay(s: AdminTxStatus): { label: string; dot: string; pill: string } {
  if (s === 'completed') {
    return { label: 'Completed', dot: 'bg-emerald-500', pill: 'text-emerald-700 dark:text-emerald-400' }
  }
  if (s === 'pending') {
    return { label: 'Pending', dot: 'bg-amber-500', pill: 'text-amber-700 dark:text-amber-400' }
  }
  return { label: 'Failed', dot: 'bg-rose-500', pill: 'text-rose-700 dark:text-rose-400' }
}

function formatTxDate(iso: string): string {
  try {
    return format(new Date(iso), 'MMM d, yyyy · h:mm a')
  }
  catch {
    return iso
  }
}

const commissionPercent = computed(() => {
  const fees = summary.value?.platform_fees ?? 0
  const rev = summary.value?.total_revenue ?? 0
  if (rev <= 0) return 0
  return Math.min(100, (fees / rev) * 100)
})

function visiblePages(current: number, last: number): (number | 'ellipsis')[] {
  if (last <= 7) return Array.from({ length: last }, (_, i) => i + 1)
  const out: (number | 'ellipsis')[] = []
  const push = (p: number | 'ellipsis') => {
    if (p === 'ellipsis' && out[out.length - 1] === 'ellipsis') return
    out.push(p)
  }
  push(1)
  if (current > 3) push('ellipsis')
  for (let i = Math.max(2, current - 1); i <= Math.min(last - 1, current + 1); i++) push(i)
  if (current < last - 2) push('ellipsis')
  push(last)
  return out
}

const pagesToShow = computed(() => visiblePages(page.value, lastPage.value))

function exportCsv() {
  const rows = finances.value?.transactions ?? []
  const headers = ['Transaction ID', 'Entity', 'Date', 'Type', 'Amount', 'Status']
  const csvRows = rows.map(t => [
    t.id,
    t.entity,
    t.date,
    t.type,
    String(t.amount),
    t.status
  ])
  const esc = (c: string) => `"${c.replace(/"/g, '""')}"`
  const csv = [headers.join(','), ...csvRows.map(r => r.map(esc).join(','))].join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `financial-export-${format(new Date(), 'yyyy-MM-dd')}.csv`
  a.click()
  URL.revokeObjectURL(url)
  notifications.success({ title: 'Export ready', description: 'CSV of the current page started downloading.' })
}

const showingFrom = computed(() => {
  const total = finances.value?.total ?? 0
  if (!total) return 0
  return (page.value - 1) * perPage + 1
})
const showingTo = computed(() => Math.min(page.value * perPage, finances.value?.total ?? 0))
</script>

<template>
  <div class="space-y-4 pb-6">
    <div class="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
          Financial reports
        </h1>
        <p class="mt-1 text-sm font-medium text-slate-500 dark:text-slate-400">
          Live ticket payments, refunds, and retained platform fees.
        </p>
      </div>
      <div class="flex flex-wrap items-end gap-2">
        <AppSingleSelect
          v-model="rangeModel"
          class="min-w-[12rem]"
          hide-label
          label="Date range"
          placeholder="Last 30 days"
          :options="rangeOptions"
          :show-selected-chip="false"
        />
        <button
          type="button"
          class="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white shadow-md transition hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100"
          @click="exportCsv"
        >
          Export CSV
        </button>
      </div>
    </div>

    <div class="grid gap-4 lg:grid-cols-3">
      <div class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <p class="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Total revenue
        </p>
        <p class="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          {{ adminStore.financesLoading ? '—' : formatMoney(summary?.total_revenue ?? 0, currency) }}
        </p>
        <p class="mt-3 text-xs font-semibold text-slate-500">
          Successful captures in this window
        </p>
      </div>
      <div class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <p class="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Pending payments
        </p>
        <p class="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          {{ adminStore.financesLoading ? '—' : formatMoney(summary?.pending_amount ?? 0, currency) }}
        </p>
        <p class="mt-3 text-xs font-semibold text-slate-500 dark:text-slate-400">
          {{ summary?.pending_count ?? 0 }} open · {{ summary?.failed_count ?? 0 }} failed
        </p>
      </div>
      <div class="rounded-2xl bg-primary-600 p-4 text-white shadow-lg shadow-primary-600/25 dark:bg-primary-700">
        <p class="text-[11px] font-bold uppercase tracking-wide text-white/80">
          Platform fees
        </p>
        <p class="mt-2 text-3xl font-bold tracking-tight">
          {{ adminStore.financesLoading ? '—' : formatMoney(summary?.platform_fees ?? 0, currency) }}
        </p>
        <p class="mt-2 text-xs font-semibold text-white/85">
          {{ commissionPercent.toFixed(1) }}% of captured revenue
        </p>
        <div class="mt-4 h-2 overflow-hidden rounded-full bg-white/25">
          <div
            class="h-full rounded-full bg-white transition-all"
            :style="{ width: `${commissionPercent}%` }"
          />
        </div>
      </div>
    </div>

    <div class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div class="flex flex-col gap-3 border-b border-slate-100 px-3 py-2.5 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
        <h2 class="text-lg font-bold text-slate-900 dark:text-white">
          Recent transactions
        </h2>
        <div class="flex flex-wrap items-end gap-2">
          <AppSingleSelect
            v-model="typeModel"
            class="min-w-[10rem]"
            hide-label
            label="Type"
            placeholder="All types"
            :options="typeOptions"
            :show-selected-chip="false"
          />
          <AppSingleSelect
            v-model="statusModel"
            class="min-w-[10rem]"
            hide-label
            label="Status"
            placeholder="All statuses"
            :options="statusOptions"
            :show-selected-chip="false"
          />
        </div>
      </div>
      <div class="overflow-x-auto">
        <table class="min-w-[960px] w-full border-collapse text-left">
          <thead>
            <tr class="bg-slate-50/90 dark:bg-slate-800/50">
              <th class="px-3 py-2 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                Transaction ID
              </th>
              <th class="px-3 py-2 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                Entity
              </th>
              <th class="px-3 py-2 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                Date
              </th>
              <th class="px-3 py-2 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                Type
              </th>
              <th class="px-3 py-2 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                Amount
              </th>
              <th class="px-3 py-2 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                Status
              </th>
              <th class="px-3 py-2 text-right text-[11px] font-bold uppercase tracking-wide text-slate-500">
                Action
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="adminStore.financesLoading">
              <td
                colspan="7"
                class="px-3 py-8 text-center text-sm font-medium text-slate-500"
              >
                Loading ledger…
              </td>
            </tr>
            <tr v-else-if="!finances?.transactions.length">
              <td
                colspan="7"
                class="px-3 py-8 text-center text-sm font-medium text-slate-500"
              >
                No transactions match these filters.
              </td>
            </tr>
            <tr
              v-for="(t, i) in finances?.transactions || []"
              v-else
              :key="t.payment_id"
              :class="[
                'border-t border-slate-100 dark:border-slate-800',
                i % 2 === 0 ? 'bg-white dark:bg-slate-900' : 'bg-slate-50/40 dark:bg-slate-900/80'
              ]"
            >
              <td class="px-3 py-2.5 font-mono text-sm font-semibold text-slate-800 dark:text-slate-200">
                {{ t.id }}
              </td>
              <td class="px-3 py-2.5">
                <div class="flex items-center gap-2">
                  <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-200 text-xs font-bold text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                    {{ t.entity_initials }}
                  </div>
                  <span class="text-sm font-bold text-slate-900 dark:text-white">{{ t.entity }}</span>
                </div>
              </td>
              <td class="whitespace-nowrap px-3 py-2.5 text-sm font-medium text-slate-600 dark:text-slate-400">
                {{ formatTxDate(t.date) }}
              </td>
              <td class="px-3 py-2.5">
                <span
                  class="inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide"
                  :class="typeBadge(t.type).class"
                >
                  {{ typeBadge(t.type).label }}
                </span>
              </td>
              <td
                class="px-3 py-2.5 text-sm font-bold tabular-nums"
                :class="t.amount < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white'"
              >
                {{ formatMoney(t.amount, t.currency) }}
              </td>
              <td class="px-3 py-2.5">
                <span
                  class="inline-flex items-center gap-1.5 text-xs font-bold"
                  :class="statusDisplay(t.status).pill"
                >
                  <span
                    class="h-1.5 w-1.5 rounded-full"
                    :class="statusDisplay(t.status).dot"
                  />
                  {{ statusDisplay(t.status).label }}
                </span>
              </td>
              <td class="relative px-3 py-2.5 text-right">
                <TableRowActions
                  :actions="[
                    { label: 'Open event', icon: 'i-lucide-calendar', onSelect: () => t.event_id && router.push(`/admin/events/${t.event_id}`) },
                    { label: 'Copy reference', icon: 'i-lucide-copy', onSelect: () => { void navigator.clipboard.writeText(t.id); notifications.success({ title: 'Copied' }) } }
                  ]"
                />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="flex flex-col gap-3 border-t border-slate-100 px-3 py-2.5 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
        <p class="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Showing {{ showingFrom }} to {{ showingTo }} of {{ (finances?.total ?? 0).toLocaleString() }} transactions
        </p>
        <nav
          class="flex flex-wrap items-center justify-center gap-1"
          aria-label="Pagination"
        >
          <button
            type="button"
            class="rounded-lg px-2 py-1.5 text-sm font-bold text-slate-600 enabled:hover:bg-slate-100 disabled:opacity-40 dark:text-slate-300 dark:enabled:hover:bg-slate-800"
            :disabled="page <= 1"
            @click="page = Math.max(1, page - 1)"
          >
            ‹
          </button>
          <template
            v-for="(p, idx) in pagesToShow"
            :key="idx"
          >
            <span
              v-if="p === 'ellipsis'"
              class="px-2 text-slate-400"
            >…</span>
            <button
              v-else
              type="button"
              :class="[
                'min-w-[2.25rem] rounded-lg px-2 py-1.5 text-sm font-bold',
                p === page
                  ? 'bg-primary-500 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              ]"
              @click="page = p"
            >
              {{ p }}
            </button>
          </template>
          <button
            type="button"
            class="rounded-lg px-2 py-1.5 text-sm font-bold text-slate-600 enabled:hover:bg-slate-100 disabled:opacity-40 dark:text-slate-300 dark:enabled:hover:bg-slate-800"
            :disabled="page >= lastPage"
            @click="page = Math.min(lastPage, page + 1)"
          >
            ›
          </button>
        </nav>
      </div>
    </div>

    <footer class="border-t border-slate-200/80 pt-8 dark:border-slate-800">
      <p class="text-[10px] font-bold uppercase tracking-wide text-slate-400">
        © {{ new Date().getFullYear() }} {{ brand.toUpperCase() }} BACKOFFICE
      </p>
    </footer>
  </div>
</template>
