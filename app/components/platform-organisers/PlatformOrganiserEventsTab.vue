<script setup lang="ts">
import { useDebounceFn } from '@vueuse/core'
import type { OrganiserEventsResponse } from '~/types/platformOrganiser'
import {
  formatDate,
  formatNumber,
  formatPercent,
  formatRevenue,
  humanize
} from '~/utils/platformOrganiser'

const props = defineProps<{ organizationId: string }>()

const store = usePlatformOrganisersStore()

const data = ref<OrganiserEventsResponse | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)
const status = ref('')
const search = ref('')
const page = ref(1)
const size = 10

const STATUSES = ['draft', 'published', 'ongoing', 'completed', 'cancelled']

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    data.value = await store.fetchEvents(props.organizationId, {
      status: status.value || undefined,
      search: search.value.trim() || undefined,
      page: page.value,
      size
    })
  }
  catch {
    error.value = 'Could not load events.'
  }
  finally {
    loading.value = false
  }
}

const debounced = useDebounceFn(() => {
  page.value = 1
  void load()
}, 350)

watch(search, () => debounced())
watch(status, () => {
  page.value = 1
  void load()
})
onMounted(load)

const counts = computed(() => data.value?.meta.status_counts ?? {})
const summary = computed(() => data.value?.meta.summary)
const pagination = computed(() => {
  const p = data.value?.meta.pagination
  const total = p?.total ?? 0
  const current = p?.page ?? 1
  return {
    page: current,
    lastPage: Math.max(p?.total_pages ?? 1, 1),
    total,
    from: total ? (current - 1) * size + 1 : 0,
    to: Math.min(current * size, total)
  }
})

function goPage(next: number): void {
  page.value = next
  void load()
}

const PHASE_BADGE: Record<string, string> = {
  draft: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  upcoming: 'bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300',
  ongoing: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
  completed: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300',
  cancelled: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'
}
</script>

<template>
  <div class="space-y-4">
    <div v-if="summary" class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <AdminStatCard label="Registrations" :value="formatNumber(summary.registrations)" icon="i-lucide-ticket" />
      <AdminStatCard label="Participants" :value="formatNumber(summary.participants)" icon="i-lucide-users" />
      <AdminStatCard
        label="Capacity utilisation"
        :value="formatPercent(summary.capacity.utilisation_percent)"
        :hint="`${formatNumber(summary.capacity.tickets_sold)} of ${formatNumber(summary.capacity.tickets_total)} tickets`"
        icon="i-lucide-layers"
      />
      <AdminStatCard label="Revenue" :value="formatRevenue(summary.revenue)" icon="i-lucide-wallet" />
    </div>

    <PlatformOrganiserPanel title="Events" description="Everything this organiser has created. Historical events are never removed.">
      <div class="mb-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          class="rounded-full border px-3 py-1 text-xs font-semibold transition"
          :class="status === '' ? 'border-primary-500 bg-primary-50 text-primary-700 dark:bg-primary-900/20 dark:text-primary-300' : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'"
          @click="status = ''"
        >
          All
        </button>
        <button
          v-for="s in STATUSES"
          :key="s"
          type="button"
          class="rounded-full border px-3 py-1 text-xs font-semibold capitalize transition"
          :class="status === s ? 'border-primary-500 bg-primary-50 text-primary-700 dark:bg-primary-900/20 dark:text-primary-300' : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'"
          @click="status = s"
        >
          {{ s }} <span class="tabular-nums opacity-70">{{ counts[s] ?? 0 }}</span>
        </button>
        <div class="ml-auto w-full sm:w-64">
          <AppSearchInput v-model="search" placeholder="Search events…" />
        </div>
      </div>

      <PlatformOrganiserSkeleton v-if="loading && !data" :rows="5" />
      <div v-else-if="error" class="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-900/10 dark:text-red-300">
        {{ error }}
        <AppButton size="sm" color="neutral" @click="load">
          Retry
        </AppButton>
      </div>
      <EmptyState
        v-else-if="data && !data.data.length"
        icon="i-lucide-calendar"
        :title="status || search ? 'No events match' : 'No events yet'"
        :description="status || search ? 'Try a different status or search term.' : 'This organiser has not created any events.'"
      />
      <div v-else-if="data" :class="loading ? 'opacity-60' : ''">
        <div class="overflow-x-auto">
          <table class="w-full min-w-[820px] text-left">
            <thead>
              <tr class="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                <th class="py-2 pr-3">
                  Event
                </th>
                <th class="px-3 py-2">
                  Status
                </th>
                <th class="px-3 py-2 text-right">
                  Registrations
                </th>
                <th class="px-3 py-2">
                  Capacity
                </th>
                <th class="px-3 py-2 text-right">
                  Checked in
                </th>
                <th class="px-3 py-2 text-right">
                  Revenue
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="e in data.data" :key="e.id" class="border-t border-slate-100 dark:border-slate-800">
                <td class="py-2.5 pr-3">
                  <NuxtLink :to="`/admin/events/${e.id}`" class="text-sm font-semibold text-slate-900 hover:text-primary-600 dark:text-white">
                    {{ e.title }}
                  </NuxtLink>
                  <p class="text-xs text-slate-500 dark:text-slate-400">
                    {{ formatDate(e.start_date) }}<template v-if="e.location">
                      · {{ e.location }}
                    </template>
                  </p>
                </td>
                <td class="px-3 py-2.5">
                  <span class="rounded-full px-2 py-0.5 text-xs font-semibold" :class="PHASE_BADGE[e.phase] ?? PHASE_BADGE.draft">
                    {{ humanize(e.phase) }}
                  </span>
                  <p v-if="e.phase !== e.status" class="mt-0.5 text-[11px] capitalize text-slate-400">
                    {{ e.status }}
                  </p>
                </td>
                <td class="px-3 py-2.5 text-right text-sm tabular-nums">
                  {{ formatNumber(e.registrations) }}
                </td>
                <td class="px-3 py-2.5">
                  <div class="h-1.5 w-28 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div class="h-full rounded-full bg-primary-500" :style="{ width: `${Math.min(e.utilisation_percent ?? 0, 100)}%` }" />
                  </div>
                  <p class="mt-1 text-[11px] text-slate-500">
                    {{ formatNumber(e.tickets_sold) }} / {{ e.capacity ? formatNumber(e.capacity) : '∞' }} · {{ formatPercent(e.utilisation_percent) }}
                  </p>
                </td>
                <td class="px-3 py-2.5 text-right text-sm tabular-nums">
                  {{ formatNumber(e.checked_in) }}
                </td>
                <td class="px-3 py-2.5 text-right text-sm tabular-nums">
                  {{ formatRevenue(e.revenue) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="mt-3">
          <AdminPagination
            :page="pagination.page"
            :last-page="pagination.lastPage"
            :from="pagination.from"
            :to="pagination.to"
            :total="pagination.total"
            noun="events"
            @page-change="goPage"
          />
        </div>
      </div>
    </PlatformOrganiserPanel>
  </div>
</template>
