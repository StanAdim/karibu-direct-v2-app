<script setup lang="ts">
import type { AnalyticsRankingRow } from '~/types'
import { DEFAULT_CURRENCY } from '~/types/currency'

const props = withDefaults(defineProps<{
  title: string
  subtitle?: string
  rows: AnalyticsRankingRow[]
  columns: Array<{ key: string; label: string; money?: boolean; suffix?: string }>
  emptyLabel?: string
  loading?: boolean
  currency?: string
  /** Page rows client-side. Turn off when the server already paginates. */
  paginate?: boolean
}>(), {
  currency: DEFAULT_CURRENCY,
  paginate: true
})

const router = useRouter()
const currencyStore = useCurrencyStore()
const table = useClientTablePage(computed(() => props.rows), 8)
const visibleRows = computed(() => (props.paginate ? table.rows : props.rows))

watch(() => props.rows.map(row => row.id).join('|'), () => {
  table.reset()
})

function formatCell(value: string | number | null | undefined, col: { money?: boolean; suffix?: string }): string {
  if (value == null || value === '') return '—'
  if (col.money && typeof value === 'number') {
    return currencyStore.formatDisplayAmount(value, props.currency)
  }
  if (typeof value === 'number') {
    const text = Number.isInteger(value) ? value.toLocaleString() : value.toLocaleString(undefined, { maximumFractionDigits: 1 })
    return col.suffix ? `${text}${col.suffix}` : text
  }
  return humanize(String(value))
}

/** Status/type codes arrive as snake_case slugs; show them as words. */
function humanize(value: string): string {
  return /^[a-z]+(_[a-z]+)*$/.test(value)
    ? value.replace(/_/g, ' ').replace(/^\w/, c => c.toUpperCase())
    : value
}
</script>

<template>
  <article class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
    <div class="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
      <h3 class="text-base font-bold text-slate-900 dark:text-white">
        {{ title }}
      </h3>
      <p
        v-if="subtitle"
        class="mt-0.5 text-xs text-slate-500"
      >
        {{ subtitle }}
      </p>
    </div>
    <div class="overflow-x-auto">
      <table class="min-w-full text-left">
        <thead>
          <tr class="bg-slate-50/90 dark:bg-slate-800/50">
            <th class="px-5 py-3 text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Name
            </th>
            <th
              v-for="col in columns"
              :key="col.key"
              class="px-5 py-3 text-[11px] font-bold uppercase tracking-wide text-slate-500"
            >
              {{ col.label }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="loading">
            <td
              :colspan="columns.length + 1"
              class="px-5 py-10 text-center text-sm text-slate-500"
            >
              Loading…
            </td>
          </tr>
          <tr v-else-if="!rows.length">
            <td
              :colspan="columns.length + 1"
              class="px-5 py-10 text-center text-sm text-slate-500"
            >
              {{ emptyLabel || 'No rows yet.' }}
            </td>
          </tr>
          <tr
            v-for="row in visibleRows"
            v-else
            :key="row.id"
            class="border-t border-slate-100 dark:border-slate-800"
            :class="row.href ? 'cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40' : ''"
            @click="row.href && router.push(row.href)"
          >
            <td class="px-5 py-3 text-sm font-bold text-slate-900 dark:text-white">
              {{ row.name }}
            </td>
            <td
              v-for="col in columns"
              :key="col.key"
              class="px-5 py-3 text-sm font-medium tabular-nums text-slate-600 dark:text-slate-300"
            >
              {{ formatCell(row.metrics[col.key], col) }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div
      v-if="paginate && table.lastPage > 1"
      class="border-t border-slate-100 px-5 py-3 dark:border-slate-800"
    >
      <AdminPagination
        :page="table.page"
        :last-page="table.lastPage"
        :from="table.from"
        :to="table.to"
        :total="table.total"
        noun="rows"
        @page-change="table.onPageChange"
      />
    </div>
  </article>
</template>
