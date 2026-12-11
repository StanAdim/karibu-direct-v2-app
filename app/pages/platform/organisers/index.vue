<script setup lang="ts">
import { useDebounceFn } from '@vueuse/core'
import type { ExportLaunchContext } from '~/types'
import type {
  OrganiserAction,
  OrganiserDirectoryRow,
  OrganiserLifecycle
} from '~/types/platformOrganiser'
import { LIFECYCLE_META, LIFECYCLE_ORDER } from '~/utils/platformOrganiser'

definePageMeta({
  layout: 'admin',
  middleware: 'admin'
})

useHead({ title: 'Organisers' })

const store = usePlatformOrganisersStore()
const access = usePlatformOrganiserAccess()
const notifications = useNotifications()

const tab = ref<'directory' | 'performance'>('directory')
const selected = ref<string[]>([])
const adminHeaderSearch = useState<string>('adminHeaderSearch', () => '')
const searchText = ref(adminHeaderSearch.value || store.filters.search)

// The admin header search and the in-page search drive the same directory query.
watch(adminHeaderSearch, (value) => {
  if (value !== searchText.value) searchText.value = value
})
watch(searchText, (value) => {
  if (value !== adminHeaderSearch.value) adminHeaderSearch.value = value
})

const formOpen = ref(false)
const formMode = ref<'create' | 'edit'>('create')
const editProfile = ref<import('~/types/platformOrganiser').OrganiserProfile | null>(null)

const actionOpen = ref(false)
const actionKey = ref<OrganiserAction | null>(null)
const actionRow = ref<OrganiserDirectoryRow | null>(null)

const messageOpen = ref(false)
const messageMode = ref<'message' | 'announcement'>('message')
const messageRow = ref<OrganiserDirectoryRow | null>(null)

async function loadDirectory(): Promise<void> {
  try {
    await store.fetchDirectory()
  }
  catch {
    // Error state is rendered from store.listError.
  }
}

async function refreshAll(): Promise<void> {
  selected.value = []
  await Promise.all([loadDirectory(), store.fetchFacets().catch(() => null)])
}

const debouncedSearch = useDebounceFn(() => {
  store.filters.search = searchText.value
  store.filters.page = 1
  void loadDirectory()
}, 350)

watch(searchText, () => debouncedSearch())

onMounted(() => {
  store.filters.search = searchText.value
  void refreshAll()
})

function applyFilters(): void {
  store.filters.page = 1
  selected.value = []
  void loadDirectory()
}

function toggleLifecycle(key: OrganiserLifecycle): void {
  const current = store.filters.lifecycle
  store.filters.lifecycle = current.includes(key) ? current.filter(k => k !== key) : [...current, key]
  if (key === 'archived' && store.filters.lifecycle.includes('archived')) {
    store.filters.include_archived = true
  }
  applyFilters()
}

function onDashboardFilter(lifecycle: OrganiserLifecycle[]): void {
  store.filters.lifecycle = lifecycle
  store.filters.include_archived = lifecycle.includes('archived')
  tab.value = 'directory'
  applyFilters()
}

function clearFilters(): void {
  store.resetFilters()
  searchText.value = ''
  applyFilters()
}

function onSort(key: string): void {
  if (store.filters.sort === key) {
    store.filters.order = store.filters.order === 'asc' ? 'desc' : 'asc'
  }
  else {
    store.filters.sort = key
    store.filters.order = key === 'created_at' ? 'desc' : 'asc'
  }
  store.filters.page = 1
  void loadDirectory()
}

function goPage(page: number): void {
  store.filters.page = page
  void loadDirectory()
}

const hasActiveFilters = computed(() => {
  const f = store.filters
  return Boolean(
    f.search || f.lifecycle.length || f.verified || f.country || f.organization_type
    || f.restricted || f.include_archived
  )
})

const pagination = computed(() => {
  const p = store.pagination
  const size = store.filters.size
  const page = p?.page ?? 1
  const total = p?.total ?? 0
  return {
    page,
    lastPage: Math.max(p?.total_pages ?? 1, 1),
    total,
    from: total ? (page - 1) * size + 1 : 0,
    to: Math.min(page * size, total)
  }
})

const exportContext = computed<ExportLaunchContext>(() => ({
  dataset: 'organiser_directory',
  relatedDatasets: [
    'organiser_profiles',
    'organiser_verification',
    'organiser_users',
    'organiser_event_performance',
    'organiser_billing',
    'organiser_audit'
  ],
  title: 'Export organisers',
  name: `Organisers ${new Date().toISOString().slice(0, 10)}`,
  search: store.filters.search.trim() || null,
  filters: {
    lifecycle: store.filters.lifecycle.length ? store.filters.lifecycle : undefined
  },
  selectedIds: selected.value
}))

function openCreate(): void {
  formMode.value = 'create'
  editProfile.value = null
  formOpen.value = true
}

async function openEdit(row: OrganiserDirectoryRow): Promise<void> {
  try {
    const overview = await store.fetchOverview(row.id)
    editProfile.value = overview.profile
    formMode.value = 'edit'
    formOpen.value = true
  }
  catch {
    // Toast shown by useApi.
  }
}

function openAction(action: OrganiserAction, row: OrganiserDirectoryRow): void {
  actionKey.value = action
  actionRow.value = row
  actionOpen.value = true
}

function openMessage(row: OrganiserDirectoryRow): void {
  messageMode.value = 'message'
  messageRow.value = row
  messageOpen.value = true
}

function openAnnouncement(): void {
  messageMode.value = 'announcement'
  messageRow.value = null
  messageOpen.value = true
}

function onActionDone(result: { lifecycle: string }): void {
  notifications.success(`Organiser is now ${LIFECYCLE_META[result.lifecycle as OrganiserLifecycle]?.label.toLowerCase() ?? result.lifecycle}`)
  void refreshAll()
}

function onSaved(): void {
  void refreshAll()
}
</script>

<template>
  <div class="space-y-4">
    <PageHeader
      title="Organisers"
      description="Onboard, verify and oversee every event organiser on the platform."
    >
      <template #actions>
        <div class="flex flex-wrap items-center gap-2">
          <ExportButton v-if="access.canExport.value" :context="exportContext" />
          <AppButton
            v-if="access.canManageSupport.value"
            color="neutral"
            size="sm"
            icon="i-lucide-megaphone"
            :disabled="!selected.length"
            :title="selected.length ? undefined : 'Select organisers in the directory first'"
            @click="openAnnouncement"
          >
            Announcement
          </AppButton>
          <AppButton
            v-if="access.canCreate.value"
            size="sm"
            icon="i-lucide-plus"
            @click="openCreate"
          >
            Create organiser
          </AppButton>
        </div>
      </template>
    </PageHeader>

    <div class="flex gap-1 border-b border-slate-200 dark:border-slate-800" role="tablist">
      <button
        v-for="t in ([['directory', 'Directory'], ['performance', 'Performance']] as const)"
        :key="t[0]"
        type="button"
        role="tab"
        :aria-selected="tab === t[0]"
        class="-mb-px border-b-2 px-4 py-2 text-sm font-semibold transition"
        :class="tab === t[0]
          ? 'border-primary-500 text-primary-600 dark:text-primary-400'
          : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'"
        @click="tab = t[0]"
      >
        {{ t[1] }}
      </button>
    </div>

    <PlatformOrganiserDashboardPanel v-if="tab === 'performance'" @filter="onDashboardFilter" />

    <div v-show="tab === 'directory'" class="space-y-3">
      <div class="flex flex-wrap gap-2">
        <button
          v-for="key in LIFECYCLE_ORDER"
          :key="key"
          type="button"
          class="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold transition"
          :class="store.filters.lifecycle.includes(key)
            ? 'border-primary-500 bg-primary-50 text-primary-700 dark:bg-primary-900/20 dark:text-primary-300'
            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'"
          @click="toggleLifecycle(key)"
        >
          <span class="size-2 rounded-full" :class="LIFECYCLE_META[key].dot" />
          {{ LIFECYCLE_META[key].label }}
          <span class="tabular-nums opacity-70">{{ store.facets?.lifecycle_counts?.[key] ?? '–' }}</span>
        </button>
      </div>

      <div class="rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div class="flex flex-wrap items-end gap-3 border-b border-slate-100 p-3 dark:border-slate-800">
          <div class="min-w-[220px] flex-1">
            <AppSearchInput v-model="searchText" placeholder="Search name, registration number, email or owner…" />
          </div>
          <select
            v-model="store.filters.verified"
            class="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            aria-label="Verification"
            @change="applyFilters"
          >
            <option value="">
              Any verification
            </option>
            <option value="true">
              Verified
            </option>
            <option value="false">
              Not verified
            </option>
          </select>
          <select
            v-model="store.filters.country"
            class="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            aria-label="Country"
            @change="applyFilters"
          >
            <option value="">
              All countries
            </option>
            <option v-for="c in store.facets?.countries ?? []" :key="c" :value="c">
              {{ c }}
            </option>
          </select>
          <select
            v-model="store.filters.organization_type"
            class="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            aria-label="Organisation type"
            @change="applyFilters"
          >
            <option value="">
              All types
            </option>
            <option v-for="t in store.facets?.organization_types ?? []" :key="t" :value="t">
              {{ t }}
            </option>
          </select>
          <select
            v-model="store.filters.restricted"
            class="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            aria-label="Restrictions"
            @change="applyFilters"
          >
            <option value="">
              Any restriction
            </option>
            <option value="true">
              Restricted
            </option>
            <option value="false">
              Unrestricted
            </option>
          </select>
          <AppCheckbox
            v-model="store.filters.include_archived"
            label="Include archived"
            class="pb-2"
            @update:model-value="applyFilters"
          />
          <AppButton v-if="hasActiveFilters" size="sm" color="neutral" @click="clearFilters">
            Reset
          </AppButton>
        </div>

        <div v-if="selected.length" class="border-b border-slate-100 p-3 dark:border-slate-800">
          <PlatformOrganiserBulkBar
            :selected-ids="selected"
            @clear="selected = []"
            @done="refreshAll"
          />
        </div>

        <div
          v-if="store.listError"
          class="flex flex-col items-center gap-3 px-6 py-12 text-center"
        >
          <p class="text-sm text-red-600 dark:text-red-400">
            {{ store.listError }}
          </p>
          <AppButton size="sm" color="neutral" @click="loadDirectory">
            Try again
          </AppButton>
        </div>

        <div v-else-if="!store.loadingList && store.rows.length === 0" class="p-4">
          <EmptyState
            icon="i-lucide-building"
            :title="hasActiveFilters ? 'No organisers match these filters' : 'No organisers yet'"
            :description="hasActiveFilters ? 'Try widening the search or clearing filters.' : 'Create an organiser to invite the first account owner.'"
          >
            <template #actions>
              <AppButton v-if="hasActiveFilters" color="neutral" size="sm" @click="clearFilters">
                Clear filters
              </AppButton>
              <AppButton v-else-if="access.canCreate.value" size="sm" icon="i-lucide-plus" @click="openCreate">
                Create organiser
              </AppButton>
            </template>
          </EmptyState>
        </div>

        <PlatformOrganiserTable
          v-else
          v-model:selected="selected"
          :rows="store.rows"
          :loading="store.loadingList"
          :sort="store.filters.sort"
          :order="store.filters.order"
          @sort="onSort"
          @action="openAction"
          @edit="openEdit"
          @message="openMessage"
        />

        <div v-if="store.rows.length" class="border-t border-slate-100 p-3 dark:border-slate-800">
          <AdminPagination
            :page="pagination.page"
            :last-page="pagination.lastPage"
            :from="pagination.from"
            :to="pagination.to"
            :total="pagination.total"
            noun="organisers"
            @page-change="goPage"
          />
        </div>
      </div>
    </div>

    <PlatformOrganiserFormModal
      v-model="formOpen"
      :mode="formMode"
      :profile="editProfile"
      @saved="onSaved"
    />

    <PlatformOrganiserActionDialog
      v-if="actionRow"
      v-model="actionOpen"
      :action="actionKey"
      :organization-id="actionRow.id"
      :organization-name="actionRow.organization_name"
      @done="onActionDone"
    />

    <PlatformOrganiserMessageModal
      v-model="messageOpen"
      :mode="messageMode"
      :organization-id="messageRow?.id"
      :organization-name="messageRow?.organization_name"
      :organization-ids="selected"
      @sent="selected = []"
    />
  </div>
</template>
