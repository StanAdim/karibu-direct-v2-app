<script setup lang="ts">
import { useDebounceFn } from '@vueuse/core'
import type { ActivityLog } from '~/types'
import { extractPaginatedRows, normalizePagedMeta } from '~/utils/pagination'

definePageMeta({
  layout: 'admin',
  middleware: 'admin'
})

const api = useApi()
const adminHeaderSearch = useState<string>('adminHeaderSearch', () => '')

const items = ref<ActivityLog[]>([])
const loading = ref(false)
const page = ref(1)
const size = ref(20)
const total = ref(0)
const lastPage = ref(1)

async function load() {
  loading.value = true
  try {
    const raw = await api.get<unknown>('/activity-logs/', {
      params: {
        page: page.value,
        size: size.value
      },
      suppressErrorToast: true
    })
    const { rows, meta } = extractPaginatedRows<ActivityLog>(raw)
    const q = adminHeaderSearch.value.trim().toLowerCase()
    items.value = q
      ? rows.filter((row) => {
          const blob = `${row.action || ''} ${row.entity_type || ''} ${row.title || ''}`.toLowerCase()
          return blob.includes(q)
        })
      : rows
    const paged = normalizePagedMeta(meta, {
      total: rows.length,
      page: page.value,
      per_page: size.value,
      last_page: 1
    })
    total.value = paged.total
    lastPage.value = paged.last_page
  }
  catch {
    items.value = []
  }
  finally {
    loading.value = false
  }
}

watch(page, () => {
  void load()
})

watch(adminHeaderSearch, useDebounceFn(() => {
  page.value = 1
  void load()
}, 400))

onMounted(() => {
  void load()
})

function titleOf(row: ActivityLog): string {
  return String(row.title || row.action || row.type || 'Activity')
}

function whenOf(row: ActivityLog): string {
  const iso = String(row.created_at || row.timestamp || '')
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString()
}
</script>

<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
        Audit log
      </h1>
      <p class="mt-1 text-sm font-medium text-slate-500 dark:text-slate-400">
        Platform-wide activity. Use header search to filter by action name (for example LOGIN).
      </p>
    </div>

    <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <table class="min-w-full text-left text-sm">
        <thead class="bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:bg-slate-800/50">
          <tr>
            <th class="px-4 py-3">
              Action
            </th>
            <th class="px-4 py-3">
              Entity
            </th>
            <th class="px-4 py-3">
              Detail
            </th>
            <th class="px-4 py-3">
              Status
            </th>
            <th class="px-4 py-3">
              When
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="loading">
            <td
              colspan="5"
              class="px-4 py-10 text-center text-slate-500"
            >
              Loading…
            </td>
          </tr>
          <tr v-else-if="!items.length">
            <td
              colspan="5"
              class="px-4 py-10 text-center text-slate-500"
            >
              No audit rows yet.
            </td>
          </tr>
          <tr
            v-for="row in items"
            v-else
            :key="String(row.id)"
            class="border-t border-slate-100 dark:border-slate-800"
          >
            <td class="px-4 py-3 font-semibold text-slate-900 dark:text-white">
              {{ titleOf(row) }}
            </td>
            <td class="px-4 py-3 text-slate-600 dark:text-slate-300">
              {{ row.entity_type || '—' }}
            </td>
            <td class="max-w-xs truncate px-4 py-3 text-slate-500">
              {{ String(row.description || (row.metadata && typeof row.metadata === 'object' ? JSON.stringify(row.metadata) : '') || '—') }}
            </td>
            <td class="px-4 py-3 font-medium">
              {{ String(row.status || '—') }}
            </td>
            <td class="whitespace-nowrap px-4 py-3 text-slate-500">
              {{ whenOf(row) }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <AdminPagination
      :page="page"
      :last-page="lastPage"
      :from="total ? (page - 1) * size + 1 : 0"
      :to="Math.min(page * size, total)"
      :total="total"
      noun="entries"
      @page-change="page = $event"
    />
  </div>
</template>
