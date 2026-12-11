<script setup lang="ts">
import { useDebounceFn } from '@vueuse/core'
import type { ExportLaunchContext } from '~/types'

definePageMeta({
  layout: 'admin',
  middleware: 'admin'
})

const store = useAdminStore()
const adminHeaderSearch = useState<string>('adminHeaderSearch', () => '')
const router = useRouter()
const status = ref('')
const page = ref(1)
const size = 15

const data = computed(() => store.registrations)

async function load() {
  await store.fetchRegistrations({
    page: page.value,
    size,
    status: status.value || undefined,
    search: adminHeaderSearch.value || undefined
  })
}

watch([status], () => {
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
  const total = data.value?.total ?? 0
  return Math.max(1, Math.ceil(total / size))
})

const exportContext = computed<ExportLaunchContext>(() => ({
  dataset: 'registrations',
  relatedDatasets: ['participants', 'checkins', 'issued_tickets', 'ticket_types', 'badges', 'registrations_daily'],
  title: 'Export registrations',
  name: `Registrations ${new Date().toISOString().slice(0, 10)}`,
  search: adminHeaderSearch.value.trim() || null,
  filters: { status: status.value ? [status.value] : undefined }
}))

function statusClass(s: string) {
  if (s === 'confirmed' || s === 'checked_in') return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
  if (s === 'pending' || s === 'waitlisted') return 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
  if (s === 'cancelled') return 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
  return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
}

function formatWhen(iso: string) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
}
</script>

<template>
  <div class="space-y-4 pb-6">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
          Registrations
        </h1>
        <p class="mt-1 text-sm font-medium text-slate-500 dark:text-slate-400">
          Every ticket issued on the platform. Search by ticket number, attendee, or event.
        </p>
      </div>
      <ExportButton :context="exportContext" />
    </div>

    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <AdminStatCard
        label="Confirmed"
        :value="data?.confirmed ?? 0"
        :loading="store.registrationsLoading"
        icon="i-lucide-check-circle"
        icon-wrap="bg-emerald-100 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400"
        clickable
        @click="status = 'confirmed'"
      />
      <AdminStatCard
        label="Pending"
        :value="data?.pending ?? 0"
        :loading="store.registrationsLoading"
        icon="i-lucide-clock"
        icon-wrap="bg-amber-100 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400"
        clickable
        @click="status = 'pending'"
      />
      <AdminStatCard
        label="Checked in"
        :value="data?.checked_in ?? 0"
        :loading="store.registrationsLoading"
        icon="i-lucide-scan-line"
        clickable
        @click="status = 'checked_in'"
      />
      <AdminStatCard
        label="Cancelled"
        :value="data?.cancelled ?? 0"
        :loading="store.registrationsLoading"
        icon="i-lucide-x-circle"
        icon-wrap="bg-rose-100 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400"
        clickable
        @click="status = 'cancelled'"
      />
    </div>

    <div class="flex flex-wrap gap-2">
      <button
        v-for="tab in [
          { label: 'All', value: '' },
          { label: 'Confirmed', value: 'confirmed' },
          { label: 'Pending', value: 'pending' },
          { label: 'Checked in', value: 'checked_in' },
          { label: 'Cancelled', value: 'cancelled' }
        ]"
        :key="tab.value || 'all'"
        type="button"
        class="rounded-full border px-4 py-2 text-sm font-semibold transition-colors"
        :class="status === tab.value
          ? 'border-primary-500 bg-primary-500 text-white shadow-md'
          : 'border-slate-200 bg-white text-slate-700 hover:border-primary-400/50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'"
        @click="status = tab.value"
      >
        {{ tab.label }}
      </button>
    </div>

    <div class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div class="overflow-x-auto">
        <table class="min-w-[880px] w-full text-left">
          <thead class="bg-slate-50/90 text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:bg-slate-800/50">
            <tr>
              <th class="px-3 py-2">
                Ticket
              </th>
              <th class="px-3 py-2">
                Attendee
              </th>
              <th class="px-3 py-2">
                Event
              </th>
              <th class="px-3 py-2">
                Type
              </th>
              <th class="px-3 py-2">
                Status
              </th>
              <th class="px-3 py-2">
                Issued
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="store.registrationsLoading">
              <td
                colspan="6"
                class="px-3 py-8 text-center text-sm text-slate-500"
              >
                Loading registrations…
              </td>
            </tr>
            <tr v-else-if="!data?.items.length">
              <td
                colspan="6"
                class="px-3 py-8 text-center text-sm text-slate-500"
              >
                No registrations match these filters.
              </td>
            </tr>
            <tr
              v-for="row in data?.items || []"
              v-else
              :key="row.id"
              class="cursor-pointer border-t border-slate-100 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50"
              @click="router.push(`/admin/events/${row.event_id}`)"
            >
              <td class="px-3 py-2.5 font-mono text-sm font-semibold text-slate-800 dark:text-slate-200">
                {{ row.ticket_number }}
              </td>
              <td class="px-3 py-2.5">
                <p class="text-sm font-bold text-slate-900 dark:text-white">
                  {{ row.attendee_name }}
                </p>
                <p class="text-xs text-slate-500">
                  {{ row.attendee_email }}
                </p>
              </td>
              <td class="px-3 py-2.5 text-sm font-semibold text-slate-800 dark:text-slate-200">
                {{ row.event_title }}
              </td>
              <td class="px-3 py-2.5 text-sm text-slate-600 dark:text-slate-400">
                {{ row.ticket_type || '—' }}
              </td>
              <td class="px-3 py-2.5">
                <span
                  class="inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide"
                  :class="statusClass(row.status)"
                >
                  {{ row.status.replace('_', ' ') }}
                </span>
              </td>
              <td class="whitespace-nowrap px-3 py-2.5 text-sm text-slate-500">
                {{ formatWhen(row.created_at) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <AdminPagination
      :page="page"
      :last-page="lastPage"
      :from="data?.total ? (page - 1) * size + 1 : 0"
      :to="Math.min(page * size, data?.total ?? 0)"
      :total="data?.total ?? 0"
      noun="registrations"
      @page-change="page = $event"
    />
  </div>
</template>
