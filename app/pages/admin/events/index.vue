<script setup lang="ts">
import type { Event, EventStatus } from '~/types'
import AppButton from '~/components/ui/AppButton.vue'

definePageMeta({
  layout: 'admin',
  middleware: 'admin'
})

const eventsStore = useEventsStore()
const categoryStore = useEventCategoryStore()
const { confirm, isOpen, options, handleConfirm, handleCancel } = useConfirmDialog()
const notifications = useNotifications()
const adminHeaderSearch = useState<string>('adminHeaderSearch', () => '')

const searchQuery = ref('')
const selectedStatus = ref<EventStatus | ''>('')
const selectedCategory = ref('')
const filterOpen = ref(false)
const syncLoading = ref(false)
const rejectLoading = ref(false)
const deleteLoading = ref(false)
const actionLoadingId = ref<string | null>(null)
const featuredSliderRef = ref<{ reload: () => Promise<void> } | null>(null)
const eventToReject = ref<Event | null>(null)
const eventToDelete = ref<Event | null>(null)

const stats = ref({
  total: 0,
  draft: 0,
  published: 0,
  cancelled: 0,
  completed: 0,
  archived: 0
})
const statsLoading = ref(false)

const statusOptions = [
  { value: '' as const, label: 'All statuses' },
  { value: 'draft' as const, label: 'Draft' },
  { value: 'published' as const, label: 'Published' },
  { value: 'cancelled' as const, label: 'Cancelled' },
  { value: 'completed' as const, label: 'Completed' },
  { value: 'archived' as const, label: 'Archived' }
]

const statCards = computed(() => [
  {
    key: 'total',
    label: 'All events',
    value: stats.value.total,
    hint: `${stats.value.completed} completed`,
    hintIcon: 'i-lucide-calendar',
    icon: 'i-lucide-calendar-days',
    iconWrap: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    status: '' as EventStatus | ''
  },
  {
    key: 'pending',
    label: 'Drafts',
    value: stats.value.draft,
    hint: 'Awaiting publish',
    hintIcon: 'i-lucide-clipboard-list',
    icon: 'i-lucide-clipboard-list',
    iconWrap: 'bg-primary-100 text-primary-600 dark:bg-primary-950/50 dark:text-primary-400',
    status: 'draft' as EventStatus
  },
  {
    key: 'approved',
    label: 'Published',
    value: stats.value.published,
    hint: 'Live listings',
    hintIcon: 'i-lucide-check',
    icon: 'i-lucide-shield-check',
    iconWrap: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400',
    status: 'published' as EventStatus
  },
  {
    key: 'rejected',
    label: 'Cancelled',
    value: stats.value.cancelled,
    hint: stats.value.archived ? `${stats.value.archived} archived` : 'Withdrawn listings',
    hintIcon: 'i-lucide-shield-x',
    icon: 'i-lucide-shield-x',
    iconWrap: 'bg-rose-100 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400',
    status: 'cancelled' as EventStatus
  }
])

async function loadSubmissionStats() {
  statsLoading.value = true
  try {
    const data = await eventsStore.fetchPlatformStats()
    if (data) stats.value = data
  }
  finally {
    statsLoading.value = false
  }
}

async function loadEvents() {
  await eventsStore.fetchEvents({
    status: selectedStatus.value || undefined,
    search: searchQuery.value || undefined,
    category: selectedCategory.value || undefined
  })
}

function filterByCard(status: EventStatus | '') {
  selectedStatus.value = status
  eventsStore.setPage(1)
  loadEvents()
}

async function handleFeature(event: Event) {
  actionLoadingId.value = `${event.id}-feature`
  try {
    await eventsStore.featureEvent(event.id)
    notifications.success({
      title: 'Featured on landing',
      description: `${event.title} will appear in the homepage slider.`
    })
    await Promise.all([loadEvents(), featuredSliderRef.value?.reload()])
  }
  catch {
    notifications.error({ title: 'Could not feature this event.' })
  }
  finally {
    actionLoadingId.value = null
  }
}

async function handleUnfeature(event: Event) {
  actionLoadingId.value = `${event.id}-unfeature`
  try {
    await eventsStore.unfeatureEvent(event.id)
    notifications.success({ title: 'Removed from landing slider' })
    await Promise.all([loadEvents(), featuredSliderRef.value?.reload()])
  }
  catch {
    notifications.error({ title: 'Could not unfeature this event.' })
  }
  finally {
    actionLoadingId.value = null
  }
}

async function handleApprove(event: Event) {
  actionLoadingId.value = `${event.id}-approve`
  try {
    await eventsStore.publishEvent(event.id)
    notifications.success({
      title: 'Event published',
      description: `${event.title} is now live.`
    })
    await Promise.all([loadEvents(), loadSubmissionStats()])
  }
  catch {
    notifications.error({ title: 'Could not publish this event.' })
  }
  finally {
    actionLoadingId.value = null
  }
}

async function handleReject(event: Event) {
  eventToReject.value = event
  const ok = await confirm({
    title: 'Cancel event',
    message: `Cancel "${event.title}"? Organizers can still revise it later.`,
    confirmText: 'Cancel event',
    variant: 'danger'
  })
  if (!ok || !eventToReject.value) {
    eventToReject.value = null
    return
  }
  rejectLoading.value = true
  actionLoadingId.value = `${event.id}-reject`
  try {
    await eventsStore.cancelEvent(eventToReject.value.id)
    notifications.success({ title: 'Event cancelled' })
    await Promise.all([loadEvents(), loadSubmissionStats()])
  }
  catch {
    notifications.error({ title: 'Could not cancel this event.' })
  }
  finally {
    rejectLoading.value = false
    actionLoadingId.value = null
    eventToReject.value = null
  }
}

async function handleDelete(event: Event) {
  eventToDelete.value = event
  const ok = await confirm({
    title: 'Delete event',
    message: `Delete "${event.title}"? Events with registrations cannot be removed.`,
    confirmText: 'Delete',
    variant: 'danger'
  })
  if (!ok || !eventToDelete.value) {
    eventToDelete.value = null
    return
  }
  deleteLoading.value = true
  try {
    await eventsStore.deleteEvent(eventToDelete.value.id)
    notifications.success({ title: 'Event deleted' })
    await Promise.all([loadEvents(), loadSubmissionStats()])
  }
  catch {
    notifications.error({ title: 'Could not delete this event.' })
  }
  finally {
    deleteLoading.value = false
    eventToDelete.value = null
  }
}

async function syncAll() {
  syncLoading.value = true
  try {
    await Promise.all([loadEvents(), loadSubmissionStats()])
    notifications.success({ title: 'List refreshed' })
  }
  finally {
    syncLoading.value = false
  }
}

function applyFilters() {
  eventsStore.setPage(1)
  filterOpen.value = false
  loadEvents()
}

function clearFilters() {
  selectedStatus.value = ''
  selectedCategory.value = ''
  searchQuery.value = ''
  adminHeaderSearch.value = ''
  eventsStore.setPage(1)
  filterOpen.value = false
  loadEvents()
}

watch(adminHeaderSearch, useDebounceFn((q) => {
  if (searchQuery.value === q) return
  searchQuery.value = q
  eventsStore.setPage(1)
  loadEvents()
}, 350))

watch(searchQuery, (q) => {
  if (adminHeaderSearch.value !== q) {
    adminHeaderSearch.value = q
  }
})

onMounted(() => {
  loadSubmissionStats()
  void categoryStore.fetchCategories()
  if (adminHeaderSearch.value) {
    searchQuery.value = adminHeaderSearch.value
  }
  loadEvents()
})

const paginationFrom = computed(() => {
  const { page, per_page, total } = eventsStore.pagination
  if (total === 0) return 0
  return (page - 1) * per_page + 1
})

const paginationTo = computed(() => {
  const { page, per_page, total } = eventsStore.pagination
  return Math.min(page * per_page, total)
})
</script>

<template>
  <div class="relative pb-8">
    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <AdminStatCard
        v-for="card in statCards"
        :key="card.key"
        :label="card.label"
        :value="card.value"
        :loading="statsLoading"
        :hint="card.hint"
        :hint-icon="card.hintIcon"
        :icon="card.icon"
        :icon-wrap="card.iconWrap"
        clickable
        @click="filterByCard(card.status)"
      />
    </div>

    <div class="mt-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
          Events
        </h1>
        <p class="mt-1 max-w-xl text-sm font-medium text-slate-500 dark:text-slate-400">
          Moderate listings, feature events on the homepage slider, and set the slide order.
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <AppButton
          color="neutral"
          type="button"
          icon="i-lucide-sliders-horizontal"
          @click="filterOpen = true"
        >
          Filter
        </AppButton>
        <AppButton
          type="button"
          :disabled="syncLoading"
          icon="i-lucide-refresh-cw"
          @click="syncAll"
        >
          Refresh
        </AppButton>
      </div>
    </div>

    <AdminFeaturedSliderOrder
      ref="featuredSliderRef"
      class="mt-8"
      @changed="loadEvents"
    />

    <AdminEventReviewTable
      class="mt-8"
      :events="eventsStore.events"
      :loading="eventsStore.loading"
      :action-loading-id="actionLoadingId"
      @approve="handleApprove"
      @reject="handleReject"
      @delete="handleDelete"
      @feature="handleFeature"
      @unfeature="handleUnfeature"
    />

    <div class="mt-6">
      <AdminPagination
        :page="eventsStore.pagination.page"
        :last-page="eventsStore.pagination.last_page"
        :from="paginationFrom"
        :to="paginationTo"
        :total="eventsStore.pagination.total"
        noun="events"
        @page-change="(p) => { eventsStore.setPage(p); loadEvents() }"
      />
    </div>

    <AppModal
      v-model="filterOpen"
      max-width="md"
    >
      <div class="space-y-6">
        <h3 class="pr-10 text-lg font-bold text-slate-900 dark:text-white">
          Filters
        </h3>
        <div class="space-y-4">
          <div>
            <label
              for="admin-events-filter-status"
              class="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-200"
            >Status</label>
            <select
              id="admin-events-filter-status"
              v-model="selectedStatus"
              class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-900 shadow-sm focus:border-primary-400 focus:outline-none focus:ring-2 focus:ring-primary-400/30 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <option
                v-for="o in statusOptions"
                :key="o.label"
                :value="o.value"
              >
                {{ o.label }}
              </option>
            </select>
          </div>
          <div>
            <label
              for="admin-events-filter-category"
              class="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-200"
            >Category</label>
            <select
              id="admin-events-filter-category"
              v-model="selectedCategory"
              class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-900 shadow-sm focus:border-primary-400 focus:outline-none focus:ring-2 focus:ring-primary-400/30 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <option value="">
                All categories
              </option>
              <option
                v-for="c in categoryStore.categories"
                :key="c.id"
                :value="c.id"
              >
                {{ c.name }}
              </option>
            </select>
          </div>
        </div>
        <div class="flex flex-wrap justify-end gap-2 pt-2">
          <AppButton
            color="neutral"
            @click="clearFilters"
          >
            Clear
          </AppButton>
          <AppButton @click="applyFilters">
            Apply
          </AppButton>
        </div>
      </div>
    </AppModal>

    <ConfirmModal
      :open="isOpen"
      :title="options?.title || ''"
      :message="options?.message || ''"
      :confirm-text="options?.confirmText"
      :variant="options?.variant"
      :loading="rejectLoading || deleteLoading"
      @update:open="handleCancel"
      @confirm="handleConfirm"
      @cancel="handleCancel"
    />
  </div>
</template>
