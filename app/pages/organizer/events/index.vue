<script setup lang="ts">
import type { Event, EventStatus, EventCreateInput, EventUpdateInput, ExportLaunchContext } from '~/types'
import { getEventListingImageUrl } from '~/utils/eventImage'
import EventCreateModal from '~/components/events/EventCreateModal.vue'
import EventEditModal from '~/components/events/EventEditModal.vue'
import AppButton from '~/components/ui/AppButton.vue'

definePageMeta({
  layout: 'organizer',
  middleware: 'organizer'
})

const eventsStore = useEventsStore()
const config = useRuntimeConfig()
const { confirm, isOpen, options, handleConfirm, handleCancel } = useConfirmDialog()
const notifications = useNotifications()
const router = useRouter()

const searchQuery = ref('')
const selectedStatus = ref<EventStatus | ''>('')
const exportContext = computed<ExportLaunchContext>(() => ({
  dataset: 'events',
  relatedDatasets: ['ticket_types', 'sessions', 'tracks', 'speakers', 'event_performance', 'registrations', 'payments', 'checkpoints', 'event_attendance'],
  title: 'Export events',
  name: `Events ${new Date().toISOString().slice(0, 10)}`,
  search: searchQuery.value.trim() || null,
  filters: { status: selectedStatus.value ? [selectedStatus.value] : undefined }
}))
const deleteLoading = ref(false)
const eventToDelete = ref<Event | null>(null)

const showCreateModal = ref(false)
const showEditModal = ref(false)
const selectedEvent = ref<Event | null>(null)
const savingCreate = ref(false)
const savingUpdate = ref(false)

const statusOptions = [
  { value: 'all', label: 'All Statuses' },
  { value: 'draft', label: 'Draft' },
  { value: 'published', label: 'Published (Live)' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'completed', label: 'Completed' }
]

const statusModel = computed({
  get: () => selectedStatus.value || 'all',
  set: (value: string | null) => {
    const allowed: EventStatus[] = ['draft', 'published', 'cancelled', 'completed']
    selectedStatus.value = value && allowed.includes(value as EventStatus)
      ? (value as EventStatus)
      : ''
  }
})

async function loadEvents() {
  await eventsStore.fetchMyEvents({
    status: selectedStatus.value || undefined,
    search: searchQuery.value || undefined
  })
}

function handlePaginationUpdate(page: number) {
  eventsStore.setPage(page)
  void loadEvents()
}

function handleViewEvent(event: Event) {
  router.push(`/organizer/events/${event.id}`)
}

function handleEditEvent(event: Event) {
  selectedEvent.value = event
  showEditModal.value = true
}

function handleCreateEvent() {
  selectedEvent.value = null
  showCreateModal.value = true
}

async function handleCreateEventSubmit(payload: EventCreateInput) {
  try {
    savingCreate.value = true
    await eventsStore.createEvent(payload)
    notifications.success('Event created successfully')
    showCreateModal.value = false
    await loadEvents()
  }
  catch {
    notifications.error('Failed to create event')
  }
  finally {
    savingCreate.value = false
  }
}

async function handleEditEventSubmit(payload: EventUpdateInput) {
  if (!selectedEvent.value) return

  try {
    savingUpdate.value = true
    await eventsStore.updateEvent(selectedEvent.value.id, payload)
    notifications.success('Event updated successfully')
    showEditModal.value = false
    selectedEvent.value = null
    await loadEvents()
  }
  catch {
    notifications.error('Failed to update event')
  }
  finally {
    savingUpdate.value = false
  }
}

async function handleDeleteEvent(event: Event) {
  eventToDelete.value = event
  const confirmed = await confirm({
    title: 'Delete Event',
    message: `Are you sure you want to delete "${event.title}"? This action cannot be undone.`,
    confirmText: 'Delete',
    variant: 'danger'
  })

  if (confirmed && eventToDelete.value) {
    deleteLoading.value = true
    try {
      await eventsStore.deleteEvent(eventToDelete.value.id)
      notifications.success('Event deleted successfully')
    }
    catch {
      notifications.error('Failed to delete event')
    }
    finally {
      deleteLoading.value = false
      eventToDelete.value = null
    }
  }
}

const filteredEvents = computed(() => {
  return eventsStore.events.filter((event) => {
    const matchesSearch = !searchQuery.value ||
      event.title.toLowerCase().includes(searchQuery.value.toLowerCase())

    const matchesStatus = !selectedStatus.value || event.status === selectedStatus.value

    return matchesSearch && matchesStatus
  })
})

function getEventImage(event: Event): string {
  return getEventListingImageUrl(event, String(config.public.apiBase))
}

function getEventDateParts(event: Event): { date: string, time: string } {
  const anyEvent = event as Event & { start_date_formatted?: string, start_at?: string }
  const raw = event.start_date || anyEvent.start_at
  if (!raw) {
    return { date: anyEvent.start_date_formatted || 'Date TBA', time: '' }
  }
  const parsed = new Date(raw)
  if (Number.isNaN(parsed.getTime())) {
    return { date: anyEvent.start_date_formatted || 'Date TBA', time: '' }
  }
  return {
    date: parsed.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    }),
    time: parsed.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    })
  }
}

const paginationFrom = computed(() => {
  if (!eventsStore.pagination.total) return 0
  return (eventsStore.pagination.page - 1) * eventsStore.pagination.per_page + 1
})

const paginationTo = computed(() => {
  return Math.min(
    eventsStore.pagination.page * eventsStore.pagination.per_page,
    eventsStore.pagination.total
  )
})

function getEventLocationLabel(event: Event): string {
  const v = event.venue
  if (!v) {
    return 'Venue TBA'
  }

  if (v.type === 'virtual' || v.type === 'hybrid') {
    if (v.type === 'hybrid' && v.name) {
      const physical = [v.name, v.city].filter(Boolean).join(', ')
      if (physical) return physical
    }
    if (v.virtual_platform) return v.virtual_platform
    if (v.virtual_url) return 'Online'
    return 'Online event'
  }

  const parts = [v.name, v.city].filter(Boolean)
  if (parts.length) {
    return parts.join(', ')
  }
  if (v.address) {
    return v.address
  }
  if (v.country) {
    return v.country
  }
  return 'Venue TBA'
}

function getCapacityInfo(event: Event) {
  const registered = Number(event.registered_count ?? 0)
  const capacity = Number(event.capacity ?? 0)

  if (!capacity) {
    return {
      registered,
      capacity: 0,
      percent: 0,
      label: registered ? `${registered} registered` : 'No registrations yet'
    }
  }

  const percent = Math.min(100, Math.round((registered / capacity) * 100))

  return {
    registered,
    capacity,
    percent,
    label: `${percent}% full`
  }
}

function getStatusPill(event: Event) {
  const status = event.status as EventStatus

  if (status === 'draft') {
    return {
      label: 'Draft',
      classes: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-100'
    }
  }

  if (status === 'completed') {
    return {
      label: 'Completed',
      classes: 'bg-slate-900 text-white'
    }
  }

  if (status === 'cancelled') {
    return {
      label: 'Cancelled',
      classes: 'bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300'
    }
  }

  return {
    label: 'Live',
    classes: 'bg-primary-500 text-white'
  }
}

watch([searchQuery, selectedStatus], loadEvents)

onMounted(loadEvents)
</script>

<template>
  <div class="space-y-10">
    <!-- Page header -->
    <section class="flex flex-col justify-between gap-6 md:flex-row md:items-end">
      <div>
        <h1 class="font-black tracking-tight text-slate-900 dark:text-white text-3xl sm:text-4xl">
          My Events
        </h1>
        <p class="mt-2 text-sm font-medium text-slate-500 dark:text-slate-400">
          Manage and monitor your upcoming and past experiences.
        </p>
      </div>

      <div class="flex items-center gap-3">
        <AppButton
          color="neutral"
          icon="filter_list"
        >
          Filter
        </AppButton>
        <ExportButton :context="exportContext" size="md" />
        <AppButton
          icon="add"
          @click="handleCreateEvent"
        >
          New Event
        </AppButton>
      </div>
    </section>

    <!-- Filters row -->
    <section class="rounded-2xl bg-white/60 p-4 shadow-sm ring-1 ring-slate-100 backdrop-blur-sm dark:bg-slate-900/60 dark:ring-slate-800">
      <div class="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div class="flex flex-1 flex-wrap items-center gap-3">
          <div class="relative flex-1 min-w-[220px] max-w-md">
            <AppLucideIcon name="search" class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              v-model="searchQuery"
              type="search"
              placeholder="Search your events..."
              class="w-full rounded-full border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 shadow-inner focus:border-primary-400 focus:outline-none focus:ring-2 focus:ring-primary-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-primary-400 dark:focus:ring-primary-900/40"
            >
          </div>

          <AppSingleSelect
            v-model="statusModel"
            class="min-w-[13rem]"
            hide-label
            label="Status"
            placeholder="All Statuses"
            :options="statusOptions"
            :show-selected-chip="false"
          />
        </div>

        <div class="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span class="hidden sm:inline">
            {{ filteredEvents.length }} events
          </span>
          <span class="h-1 w-1 rounded-full bg-slate-300 dark:bg-slate-600" />
          <span>
            {{ eventsStore.loading ? 'Syncing with server…' : 'All systems operational' }}
          </span>
        </div>
      </div>
    </section>

    <section class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div class="overflow-x-auto">
        <table class="min-w-full text-left text-sm">
          <thead class="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:bg-slate-800/80 dark:text-slate-400">
            <tr>
              <th class="px-4 py-3 sm:px-6">
                Event
              </th>
              <th class="px-4 py-3 sm:px-6">
                Date
              </th>
              <th class="px-4 py-3 sm:px-6">
                Venue
              </th>
              <th class="px-4 py-3 sm:px-6">
                Capacity
              </th>
              <th class="px-4 py-3 sm:px-6">
                Status
              </th>
              <th class="px-4 py-3 text-right sm:px-6">
                Action
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-if="eventsStore.loading">
              <td
                colspan="6"
                class="px-4 py-10"
              >
                <LoadingState text="Loading events..." />
              </td>
            </tr>
            <tr v-else-if="filteredEvents.length === 0">
              <td
                colspan="6"
                class="px-4 py-10"
              >
                <EmptyState
                  icon="i-lucide-calendar"
                  title="No events found"
                  description="Create your first event to get started."
                >
                  <template #actions>
                    <AppButton
                      icon="add"
                      @click="handleCreateEvent"
                    >
                      Create Event
                    </AppButton>
                  </template>
                </EmptyState>
              </td>
            </tr>
            <tr
              v-for="event in filteredEvents"
              v-else
              :key="event.id"
              class="hover:bg-slate-50 dark:hover:bg-slate-800/60"
            >
              <td class="px-4 py-3 sm:px-6">
                <div class="flex items-center gap-3">
                  <div class="size-10 shrink-0 overflow-hidden rounded-lg">
                    <EventImage
                      :src="event.listing_image || event.cover_image ? getEventImage(event) : null"
                      :alt="event.title"
                      compact
                    />
                  </div>
                  <div class="min-w-0">
                    <button
                      type="button"
                      class="block max-w-[240px] truncate text-left text-sm font-semibold text-slate-900 hover:text-primary-600 dark:text-white dark:hover:text-primary-400"
                      @click="handleViewEvent(event)"
                    >
                      {{ event.title }}
                    </button>
                    <p
                      v-if="event.short_description"
                      class="max-w-[240px] truncate text-[11px] text-slate-400"
                    >
                      {{ event.short_description }}
                    </p>
                  </div>
                </div>
              </td>
              <td class="whitespace-nowrap px-4 py-3 sm:px-6">
                <p class="font-medium text-slate-900 dark:text-white">
                  {{ getEventDateParts(event).date }}
                </p>
                <p
                  v-if="getEventDateParts(event).time"
                  class="text-xs text-slate-500"
                >
                  {{ getEventDateParts(event).time }}
                </p>
              </td>
              <td class="max-w-[220px] px-4 py-3 sm:px-6">
                <p class="truncate text-slate-600 dark:text-slate-300">
                  {{ getEventLocationLabel(event) }}
                </p>
              </td>
              <td class="px-4 py-3 sm:px-6">
                <div class="h-2 w-full max-w-[120px] overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    class="h-full rounded-full bg-primary-500"
                    :style="{ width: `${getCapacityInfo(event).percent}%` }"
                  />
                </div>
                <p class="mt-1 text-[11px] font-semibold text-slate-500">
                  {{ getCapacityInfo(event).registered }}
                  <span v-if="getCapacityInfo(event).capacity">
                    / {{ getCapacityInfo(event).capacity }}
                  </span>
                  <span v-else> registered</span>
                </p>
              </td>
              <td class="px-4 py-3 sm:px-6">
                <span
                  class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold"
                  :class="getStatusPill(event).classes"
                >
                  <span
                    v-if="getStatusPill(event).label === 'Live'"
                    class="size-1.5 animate-pulse rounded-full bg-white"
                  />
                  {{ getStatusPill(event).label }}
                </span>
              </td>
              <td class="px-4 py-3 text-right sm:px-6">
                <TableRowActions
                  :actions="[
                    { label: 'Manage', icon: 'i-lucide-settings', onSelect: () => handleViewEvent(event) },
                    { label: 'Edit', icon: 'i-lucide-pencil', onSelect: () => handleEditEvent(event) },
                    { label: 'Attendees', icon: 'i-lucide-users', to: `/organizer/events/${event.id}?tab=attendees` },
                    { label: 'Analytics', icon: 'i-lucide-chart-line', to: `/organizer/events/${event.id}?tab=analytics` },
                    { label: 'Delete', icon: 'i-lucide-trash-2', danger: true, onSelect: () => handleDeleteEvent(event) }
                  ]"
                />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div
        v-if="!eventsStore.loading && eventsStore.pagination.total > 0"
        class="border-t border-slate-100 px-4 py-3 sm:px-6 dark:border-slate-800"
      >
        <AdminPagination
          :page="eventsStore.pagination.page"
          :last-page="eventsStore.pagination.last_page"
          :from="paginationFrom"
          :to="paginationTo"
          :total="eventsStore.pagination.total"
          noun="events"
          @page-change="handlePaginationUpdate"
        />
      </div>
    </section>

    <!-- Delete confirmation -->
    <ConfirmModal
      :open="isOpen"
      :title="options?.title || ''"
      :message="options?.message || ''"
      :confirm-text="options?.confirmText"
      :variant="options?.variant"
      :loading="deleteLoading"
      @update:open="handleCancel"
      @confirm="handleConfirm"
      @cancel="handleCancel"
    />

    <!-- Create Event Modal -->
    <EventCreateModal
      v-model="showCreateModal"
      :loading="savingCreate"
      @created="handleCreateEventSubmit"
    />

    <!-- Edit Event Modal -->
    <EventEditModal
      v-if="selectedEvent"
      v-model="showEditModal"
      :data="selectedEvent"
      :loading="savingUpdate"
      @updated="handleEditEventSubmit"
    />
  </div>
</template>
