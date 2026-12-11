<script setup lang="ts">
import { watchDebounced } from '@vueuse/core'
import type { ExportLaunchContext, Session, SessionType } from '~/types'

definePageMeta({
  layout: 'organizer',
  middleware: 'organizer'
})

const route = useRoute()
const sessionsStore = useSessionsStore()
const { confirm, isOpen, options, handleConfirm, handleCancel } = useConfirmDialog()
const notifications = useNotifications()
const router = useRouter()

const searchQuery = ref('')
const selectedType = ref<SessionType | ''>('')
const deleteLoading = ref(false)
const sessionToDelete = ref<Session | null>(null)

const eventId = computed(() => route.query.event_id as string | undefined)

const exportContext = computed<ExportLaunchContext>(() => ({
  dataset: 'sessions',
  relatedDatasets: ['tracks', 'speakers', 'session_signups', 'session_feedback', 'session_attendance'],
  title: 'Export schedule',
  name: `Schedule ${new Date().toISOString().slice(0, 10)}`,
  eventId: eventId.value ?? null,
  search: searchQuery.value.trim() || null,
  filters: { session_type: selectedType.value ? [selectedType.value] : undefined }
}))

const { options: sessionTypeOptions } = useReferenceCatalog('session_type')
const typeOptions = computed(() => [
  { value: '', label: 'All Types' },
  ...sessionTypeOptions.value.map(option => ({ value: option.value, label: option.label }))
])
const typeFilterModel = computed({
  get: () => selectedType.value,
  set: (value: string | null) => {
    selectedType.value = (value || '') as SessionType | ''
  }
})

async function loadSessions() {
  await sessionsStore.fetchSessions({
    event_id: eventId.value,
    session_type: selectedType.value || undefined,
    search: searchQuery.value || undefined
  })
}

function handleViewSession(session: Session) {
  router.push(`/organizer/sessions/${session.id}`)
}

function handleEditSession(session: Session) {
  router.push(`/organizer/sessions/${session.id}/edit`)
}

async function handleDeleteSession(session: Session) {
  sessionToDelete.value = session
  const confirmed = await confirm({
    title: 'Delete Session',
    message: `Are you sure you want to delete "${session.title}"? This action cannot be undone.`,
    confirmText: 'Delete',
    variant: 'danger'
  })

  if (confirmed && sessionToDelete.value) {
    deleteLoading.value = true
    try {
      await sessionsStore.deleteSession(sessionToDelete.value.id)
      notifications.success('Session deleted successfully')
    }
    catch {
      notifications.error('Failed to delete session')
    }
    finally {
      deleteLoading.value = false
      sessionToDelete.value = null
    }
  }
}

watchDebounced(
  [searchQuery, selectedType],
  () => {
    void loadSessions()
  },
  { debounce: 350, maxWait: 1200 }
)

watch(eventId, () => {
  void loadSessions()
})

onMounted(loadSessions)
</script>

<template>
  <div>
    <PageHeader
      title="Sessions"
      description="Manage event sessions and schedule"
    >
      <template #actions>
        <ExportButton :context="exportContext" />
        <UButton
          :to="eventId ? `/organizer/sessions/create?event_id=${eventId}` : '/organizer/sessions/create'"
        >
          <template #leading>
            <AppLucideIcon name="i-lucide-plus" class="h-4 w-4" :size="16" />
          </template>
          Add Session
        </UButton>
      </template>
    </PageHeader>

    <!-- Filters -->
    <UCard class="mb-6">
      <div class="flex flex-wrap items-center gap-4">
        <div class="flex-1 min-w-64">
          <UInput
            v-model="searchQuery"
            placeholder="Search sessions..."
          >
            <template #leading>
              <AppLucideIcon name="i-lucide-search" class="size-4" :size="16" />
            </template>
          </UInput>
        </div>

        <AppSingleSelect
          v-model="typeFilterModel"
          class="w-44"
          hide-label
          label="Session type"
          placeholder="Filter by type"
          :options="typeOptions"
          :show-selected-chip="false"
        />
      </div>
    </UCard>

    <!-- Loading State -->
    <div
      v-if="sessionsStore.loading"
      class="py-12"
    >
      <LoadingState text="Loading sessions..." />
    </div>

    <!-- Empty State -->
    <EmptyState
      v-else-if="sessionsStore.sessions.length === 0"
      icon="i-lucide-presentation"
      title="No sessions found"
      description="Create your first session to get started"
    >
      <template #actions>
        <UButton
          :to="eventId ? `/organizer/sessions/create?event_id=${eventId}` : '/organizer/sessions/create'"
        >
          <template #leading>
            <AppLucideIcon name="i-lucide-plus" class="h-4 w-4" :size="16" />
          </template>
          Add Session
        </UButton>
      </template>
    </EmptyState>

    <!-- Sessions List -->
    <div
      v-else
      class="space-y-4"
    >
      <SessionCard
        v-for="session in sessionsStore.sessions"
        :key="session.id"
        :session="session"
        show-actions
        @click="handleViewSession"
        @edit="handleEditSession"
        @delete="handleDeleteSession"
      />
    </div>

    <!-- Pagination -->
    <div
      v-if="sessionsStore.pagination.last_page > 1"
      class="mt-6 flex items-center justify-between"
    >
      <p class="text-sm text-gray-600 dark:text-gray-400">
        Showing {{ (sessionsStore.pagination.page - 1) * sessionsStore.pagination.per_page + 1 }} to
        {{ Math.min(sessionsStore.pagination.page * sessionsStore.pagination.per_page, sessionsStore.pagination.total) }}
        of {{ sessionsStore.pagination.total }} sessions
      </p>

      <UPagination
        :model-value="sessionsStore.pagination.page"
        :total="sessionsStore.pagination.total"
        :page-count="sessionsStore.pagination.per_page"
        @update:model-value="(page) => { sessionsStore.setPage(page); loadSessions() }"
      />
    </div>

    <!-- Delete Confirmation Modal -->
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
  </div>
</template>
