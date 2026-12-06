<script setup lang="ts">
import AppInput from '~/components/ui/Input.vue'
import type {
  MasterDataCatalog,
  MasterDataCategory,
  MasterDataItem,
  MasterDataLocation,
  MasterDataLocationLevel
} from '~/types'

definePageMeta({
  layout: 'admin',
  middleware: 'admin'
})

const route = useRoute()
const router = useRouter()
const store = useMasterDataStore()
const notifications = useNotifications()
const adminHeaderSearch = useState<string>('adminHeaderSearch', () => '')
const { confirm, isOpen, options, handleConfirm, handleCancel } = useConfirmDialog()

const catalogs = ref<MasterDataCatalog[]>([])
const activeKey = ref('category')

const search = ref('')
const statusFilter = ref<'all' | 'true' | 'false'>('all')
const page = ref(1)
const size = 8
const total = ref(0)
const totalPages = ref(1)
const loading = ref(false)

const items = ref<MasterDataItem[]>([])
const categories = ref<MasterDataCategory[]>([])
const locations = ref<MasterDataLocation[]>([])
const levels = ref<MasterDataLocationLevel[]>([])
const locationLevelId = ref<number | ''>('')

const modalOpen = ref(false)
const modalSaving = ref(false)
const editingItem = ref<MasterDataItem | null>(null)
const itemForm = reactive({
  code: '',
  label: '',
  description: '',
  icon: '',
  is_active: true
})

const categoryModalOpen = ref(false)
const editingCategory = ref<MasterDataCategory | null>(null)
const categoryForm = reactive({
  name: '',
  slug: '',
  description: '',
  is_active: true
})

const locationModalOpen = ref(false)
const editingLocation = ref<MasterDataLocation | null>(null)
const locationForm = reactive({
  name: '',
  level_id: 3,
  parent_id: '' as number | '',
  postcode: '',
  is_active: true
})

const statusFilterOptions = [
  { value: 'all', label: 'All statuses' },
  { value: 'true', label: 'Active' },
  { value: 'false', label: 'Inactive' }
]

const locationLevelOptions = computed(() => [
  { label: 'All levels', value: '' },
  ...levels.value.map(level => ({ label: level.name, value: String(level.id) }))
])

const locationLevelModel = computed({
  get: () => (locationLevelId.value === '' ? '' : String(locationLevelId.value)),
  set: (value: string | null) => {
    locationLevelId.value = value ? Number(value) : ''
  }
})

const locationFormLevelOptions = computed(() =>
  levels.value.map(level => ({ label: level.name, value: String(level.id) }))
)

const locationFormLevelModel = computed({
  get: () => String(locationForm.level_id),
  set: (value: string | null) => {
    locationForm.level_id = value ? Number(value) : 3
  }
})

const currentCatalog = computed(() =>
  catalogs.value.find(c => c.key === activeKey.value) || catalogs.value[0]
)
const entity = computed(() => currentCatalog.value?.entity || 'reference')

const filteredNav = computed(() => {
  const q = adminHeaderSearch.value.trim().toLowerCase()
  if (!q) return catalogs.value
  return catalogs.value.filter(c =>
    c.label.toLowerCase().includes(q) || c.key.toLowerCase().includes(q)
  )
})

function slugify(name: string): string {
  return name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || `item-${Date.now()}`
}

function codeify(name: string): string {
  return name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || `value_${Date.now()}`
}

async function loadCatalogs() {
  catalogs.value = await store.fetchCatalogs()
  const fromQuery = typeof route.query.catalog === 'string' ? route.query.catalog : ''
  if (fromQuery && catalogs.value.some(c => c.key === fromQuery)) {
    activeKey.value = fromQuery
  }
  else if (!catalogs.value.some(c => c.key === activeKey.value) && catalogs.value[0]) {
    activeKey.value = catalogs.value[0].key
  }
}

async function loadRows() {
  loading.value = true
  try {
    if (entity.value === 'category') {
      const res = await store.listAdminCategories({
        page: page.value,
        size,
        search: search.value,
        is_active: statusFilter.value
      })
      categories.value = res.items
      total.value = res.total
      totalPages.value = res.total_pages
    }
    else if (entity.value === 'location') {
      if (!levels.value.length) {
        levels.value = await store.fetchLevels()
      }
      const res = await store.listAdminLocations({
        page: page.value,
        size,
        search: search.value,
        level_id: locationLevelId.value,
        is_active: statusFilter.value
      })
      locations.value = res.items
      total.value = res.total
      totalPages.value = res.total_pages
    }
    else {
      const res = await store.listAdminItems({
        catalog: activeKey.value,
        page: page.value,
        size,
        search: search.value,
        is_active: statusFilter.value
      })
      items.value = res.items
      total.value = res.total
      totalPages.value = res.total_pages
    }
  }
  finally {
    loading.value = false
  }
}

function selectCatalog(key: string) {
  activeKey.value = key
  page.value = 1
  search.value = ''
  statusFilter.value = 'all'
  void router.replace({ query: { ...route.query, catalog: key } })
  void loadRows()
}

watch(
  adminHeaderSearch,
  useDebounceFn((q: string) => {
    search.value = q
    page.value = 1
    void loadRows()
  }, 350)
)

onMounted(async () => {
  await loadCatalogs()
  search.value = adminHeaderSearch.value
  await loadRows()
})

function openCreateItem() {
  editingItem.value = null
  itemForm.code = ''
  itemForm.label = ''
  itemForm.description = ''
  itemForm.icon = ''
  itemForm.is_active = true
  modalOpen.value = true
}

function openEditItem(row: MasterDataItem) {
  editingItem.value = row
  itemForm.code = row.code
  itemForm.label = row.label
  itemForm.description = row.description || ''
  itemForm.icon = row.icon || ''
  itemForm.is_active = row.is_active
  modalOpen.value = true
}

async function saveItem() {
  if (!itemForm.label.trim()) {
    notifications.error({ title: 'Label is required' })
    return
  }
  modalSaving.value = true
  try {
    if (editingItem.value) {
      await store.updateItem(editingItem.value.id, {
        label: itemForm.label.trim(),
        description: itemForm.description.trim() || null,
        icon: itemForm.icon.trim() || null,
        is_active: itemForm.is_active,
        ...(editingItem.value.is_system ? {} : { code: codeify(itemForm.code || itemForm.label) })
      }, activeKey.value)
      notifications.success({ title: 'Value updated' })
    }
    else {
      await store.createItem({
        catalog: activeKey.value,
        code: codeify(itemForm.code || itemForm.label),
        label: itemForm.label.trim(),
        description: itemForm.description.trim() || undefined,
        icon: itemForm.icon.trim() || undefined,
        is_active: itemForm.is_active
      })
      notifications.success({ title: 'Value created' })
    }
    modalOpen.value = false
    await loadRows()
  }
  finally {
    modalSaving.value = false
  }
}

async function toggleActive(row: MasterDataItem) {
  await store.updateItem(row.id, { is_active: !row.is_active }, activeKey.value)
  await loadRows()
}

async function removeItem(row: MasterDataItem) {
  if (row.is_system) {
    notifications.info({ title: 'Built-in values cannot be deleted', description: 'Deactivate them instead.' })
    return
  }
  const ok = await confirm({
    title: 'Delete value',
    message: `Remove “${row.label}”? Existing records keep the old code.`,
    confirmText: 'Delete',
    variant: 'danger'
  })
  if (!ok) return
  await store.deleteItem(row.id, activeKey.value)
  notifications.success({ title: 'Value deleted' })
  await loadRows()
}

function openCreateCategory() {
  editingCategory.value = null
  categoryForm.name = ''
  categoryForm.slug = ''
  categoryForm.description = ''
  categoryForm.is_active = true
  categoryModalOpen.value = true
}

function openEditCategory(row: MasterDataCategory) {
  editingCategory.value = row
  categoryForm.name = row.name
  categoryForm.slug = row.slug
  categoryForm.description = row.description || ''
  categoryForm.is_active = row.is_active
  categoryModalOpen.value = true
}

async function saveCategory() {
  if (!categoryForm.name.trim()) {
    notifications.error({ title: 'Name is required' })
    return
  }
  modalSaving.value = true
  try {
    if (editingCategory.value) {
      await store.updateCategory(editingCategory.value.id, {
        name: categoryForm.name.trim(),
        slug: categoryForm.slug.trim() || slugify(categoryForm.name),
        description: categoryForm.description.trim() || null,
        is_active: categoryForm.is_active
      })
      notifications.success({ title: 'Category updated' })
    }
    else {
      await store.createCategory({
        name: categoryForm.name.trim(),
        slug: categoryForm.slug.trim() || slugify(categoryForm.name),
        description: categoryForm.description.trim() || undefined,
        is_active: categoryForm.is_active
      })
      notifications.success({ title: 'Category created' })
    }
    categoryModalOpen.value = false
    await loadRows()
  }
  finally {
    modalSaving.value = false
  }
}

async function toggleCategory(row: MasterDataCategory) {
  await store.updateCategory(row.id, { is_active: !row.is_active })
  await loadRows()
}

async function removeCategory(row: MasterDataCategory) {
  const ok = await confirm({
    title: 'Delete category',
    message: 'Events keep the old id until edited. Organizers will no longer see this tag.',
    confirmText: 'Delete',
    variant: 'danger'
  })
  if (!ok) return
  await store.deleteCategory(row.id)
  notifications.success({ title: 'Category deleted' })
  await loadRows()
}

function openCreateLocation() {
  editingLocation.value = null
  locationForm.name = ''
  locationForm.level_id = typeof locationLevelId.value === 'number' ? locationLevelId.value : 3
  locationForm.parent_id = ''
  locationForm.postcode = ''
  locationForm.is_active = true
  locationModalOpen.value = true
}

function openEditLocation(row: MasterDataLocation) {
  editingLocation.value = row
  locationForm.name = row.name
  locationForm.level_id = row.level_id
  locationForm.parent_id = row.parent_id ?? ''
  locationForm.postcode = row.postcode || ''
  locationForm.is_active = row.is_active
  locationModalOpen.value = true
}

async function saveLocation() {
  if (!locationForm.name.trim()) {
    notifications.error({ title: 'Name is required' })
    return
  }
  modalSaving.value = true
  try {
    const parent = locationForm.parent_id === '' ? null : Number(locationForm.parent_id)
    if (editingLocation.value) {
      await store.updateLocation(editingLocation.value.id, {
        name: locationForm.name.trim(),
        level_id: Number(locationForm.level_id),
        parent_id: parent,
        postcode: locationForm.postcode.trim() || null,
        is_active: locationForm.is_active
      })
      notifications.success({ title: 'Location updated' })
    }
    else {
      await store.createLocation({
        name: locationForm.name.trim(),
        level_id: Number(locationForm.level_id),
        parent_id: parent,
        postcode: locationForm.postcode.trim() || undefined,
        is_active: locationForm.is_active
      })
      notifications.success({ title: 'Location created' })
    }
    locationModalOpen.value = false
    await loadRows()
  }
  finally {
    modalSaving.value = false
  }
}

async function toggleLocation(row: MasterDataLocation) {
  await store.updateLocation(row.id, { is_active: !row.is_active })
  await loadRows()
}

watch(statusFilter, () => {
  page.value = 1
  void loadRows()
})

watch(locationLevelId, () => {
  page.value = 1
  void loadRows()
})
</script>

<template>
  <div class="pb-6">
    <div class="mb-4">
      <h1 class="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
        Master data
      </h1>
      <p class="mt-1 max-w-2xl text-sm font-medium text-slate-500 dark:text-slate-400">
        System-wide reference values used on events, sessions, tickets, checkpoints, and organizer applications.
        Deactivating a value hides it from new forms without changing historical records.
      </p>
    </div>

    <div class="lg:grid lg:grid-cols-[minmax(200px,240px)_1fr] lg:gap-6">
      <aside class="mb-4 lg:mb-0">
        <nav class="flex flex-row gap-2 overflow-x-auto pb-2 lg:sticky lg:top-16 lg:flex-col lg:space-y-1 lg:overflow-visible lg:pb-0">
          <button
            v-for="item in filteredNav"
            :key="item.key"
            type="button"
            :class="[
              'whitespace-nowrap rounded-xl px-4 py-2.5 text-left text-sm font-bold transition-colors',
              activeKey === item.key
                ? 'bg-primary-50 text-primary-700 dark:bg-primary-950/40 dark:text-primary-300'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            ]"
            @click="selectCatalog(item.key)"
          >
            {{ item.label }}
          </button>
        </nav>
      </aside>

      <div>
        <div class="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 class="text-lg font-bold text-slate-900 dark:text-white">
              {{ currentCatalog?.label }}
            </h2>
            <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {{ currentCatalog?.description }}
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <AppSingleSelect
              v-model="statusFilter"
              class="min-w-[10rem]"
              hide-label
              label="Status"
              :options="statusFilterOptions"
              :show-selected-chip="false"
            />
            <AppSingleSelect
              v-if="entity === 'location'"
              v-model="locationLevelModel"
              class="min-w-[10rem]"
              hide-label
              label="Level"
              :options="locationLevelOptions"
              :show-selected-chip="false"
            />
            <button
              type="button"
              class="inline-flex items-center gap-2 rounded-xl bg-primary-600 px-4 py-2 text-sm font-bold text-white hover:bg-primary-700"
              @click="entity === 'category' ? openCreateCategory() : entity === 'location' ? openCreateLocation() : openCreateItem()"
            >
              <AppLucideIcon name="i-lucide-plus" class="h-4 w-4" />
              Add
            </button>
          </div>
        </div>

        <div class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <table class="w-full border-collapse text-left">
            <thead>
              <tr class="bg-slate-50/90 text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:bg-slate-800/50">
                <th class="px-4 py-3">
                  {{ entity === 'reference' ? 'Label' : 'Name' }}
                </th>
                <th class="px-4 py-3">
                  {{ entity === 'reference' ? 'Code' : entity === 'category' ? 'Slug' : 'Level' }}
                </th>
                <th class="px-4 py-3">
                  Status
                </th>
                <th class="px-4 py-3 text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="loading">
                <td colspan="4" class="px-4 py-10 text-center text-sm text-slate-500">
                  Loading…
                </td>
              </tr>
              <tr v-else-if="entity === 'reference' && !items.length">
                <td colspan="4" class="px-4 py-10 text-center text-sm text-slate-500">
                  No values yet.
                </td>
              </tr>
              <tr v-else-if="entity === 'category' && !categories.length">
                <td colspan="4" class="px-4 py-10 text-center text-sm text-slate-500">
                  No categories yet.
                </td>
              </tr>
              <tr v-else-if="entity === 'location' && !locations.length">
                <td colspan="4" class="px-4 py-10 text-center text-sm text-slate-500">
                  No locations yet.
                </td>
              </tr>
              <template v-if="entity === 'reference'">
                <tr
                  v-for="(row, i) in items"
                  :key="row.id"
                  :class="i > 0 ? 'border-t border-slate-100 dark:border-slate-800' : ''"
                >
                  <td class="px-4 py-3 text-sm font-bold text-slate-900 dark:text-white">
                    {{ row.label }}
                    <span
                      v-if="row.is_system"
                      class="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-500 dark:bg-slate-800"
                    >Built-in</span>
                  </td>
                  <td class="px-4 py-3 font-mono text-xs text-slate-500">
                    {{ row.code }}
                  </td>
                  <td class="px-4 py-3">
                    <span
                      :class="row.is_active ? 'text-emerald-600' : 'text-slate-400'"
                      class="text-xs font-bold uppercase"
                    >
                      {{ row.is_active ? 'Active' : 'Inactive' }}
                    </span>
                  </td>
                  <td class="px-4 py-3 text-right">
                    <TableRowActions
                      :actions="[
                        { label: 'Edit', icon: 'i-lucide-pencil', onSelect: () => openEditItem(row) },
                        { label: row.is_active ? 'Deactivate' : 'Activate', icon: 'i-lucide-power', onSelect: () => toggleActive(row) },
                        { label: 'Delete', icon: 'i-lucide-trash-2', danger: true, onSelect: () => removeItem(row) }
                      ]"
                    />
                  </td>
                </tr>
              </template>
              <template v-else-if="entity === 'category'">
                <tr
                  v-for="(row, i) in categories"
                  :key="row.id"
                  :class="i > 0 ? 'border-t border-slate-100 dark:border-slate-800' : ''"
                >
                  <td class="px-4 py-3 text-sm font-bold text-slate-900 dark:text-white">
                    {{ row.name }}
                  </td>
                  <td class="px-4 py-3 font-mono text-xs text-slate-500">
                    {{ row.slug }}
                  </td>
                  <td class="px-4 py-3">
                    <span
                      :class="row.is_active ? 'text-emerald-600' : 'text-slate-400'"
                      class="text-xs font-bold uppercase"
                    >
                      {{ row.is_active ? 'Active' : 'Inactive' }}
                    </span>
                  </td>
                  <td class="px-4 py-3 text-right">
                    <TableRowActions
                      :actions="[
                        { label: 'Edit', icon: 'i-lucide-pencil', onSelect: () => openEditCategory(row) },
                        { label: row.is_active ? 'Deactivate' : 'Activate', icon: 'i-lucide-power', onSelect: () => toggleCategory(row) },
                        { label: 'Delete', icon: 'i-lucide-trash-2', danger: true, onSelect: () => removeCategory(row) }
                      ]"
                    />
                  </td>
                </tr>
              </template>
              <template v-else>
                <tr
                  v-for="(row, i) in locations"
                  :key="row.id"
                  :class="i > 0 ? 'border-t border-slate-100 dark:border-slate-800' : ''"
                >
                  <td class="px-4 py-3">
                    <p class="text-sm font-bold text-slate-900 dark:text-white">
                      {{ row.name }}
                    </p>
                    <p
                      v-if="row.parent_name"
                      class="text-xs text-slate-500"
                    >
                      Parent: {{ row.parent_name }}
                    </p>
                  </td>
                  <td class="px-4 py-3 text-sm text-slate-600 dark:text-slate-300">
                    {{ row.level_name || row.level_id }}
                  </td>
                  <td class="px-4 py-3">
                    <span
                      :class="row.is_active ? 'text-emerald-600' : 'text-slate-400'"
                      class="text-xs font-bold uppercase"
                    >
                      {{ row.is_active ? 'Active' : 'Inactive' }}
                    </span>
                  </td>
                  <td class="px-4 py-3 text-right">
                    <TableRowActions
                      :actions="[
                        { label: 'Edit', icon: 'i-lucide-pencil', onSelect: () => openEditLocation(row) },
                        { label: row.is_active ? 'Deactivate' : 'Activate', icon: 'i-lucide-power', onSelect: () => toggleLocation(row) }
                      ]"
                    />
                  </td>
                </tr>
              </template>
            </tbody>
          </table>
        </div>

        <div
          v-if="totalPages > 1"
          class="mt-4"
        >
          <AdminPagination
            :page="page"
            :last-page="totalPages"
            :from="total ? (page - 1) * size + 1 : 0"
            :to="Math.min(page * size, total)"
            :total="total"
            noun="values"
            @page-change="(p) => { page = p; loadRows() }"
          />
        </div>
      </div>
    </div>

    <AppModal
      v-model="modalOpen"
      max-width="md"
    >
      <div class="space-y-4 pr-6">
        <h3 class="text-lg font-bold text-slate-900 dark:text-white">
          Reference value
        </h3>
        <AppInput
          v-model="itemForm.label"
          label="Label"
          required
        />
        <AppInput
          v-model="itemForm.code"
          label="Code"
          hint="Stable key stored on records. Built-in codes cannot change."
          :disabled="Boolean(editingItem?.is_system)"
        />
        <AppInput
          v-model="itemForm.description"
          label="Description"
        />
        <AppInput
          v-model="itemForm.icon"
          label="Icon"
          hint="Optional Lucide class, e.g. i-lucide-mic-2"
        />
        <label class="flex items-center gap-2 text-sm font-semibold">
          <input
            v-model="itemForm.is_active"
            type="checkbox"
            class="rounded border-slate-300"
          >
          Active
        </label>
        <div class="flex justify-end gap-2 pt-2">
          <button
            type="button"
            class="rounded-xl px-4 py-2 text-sm font-bold text-slate-600"
            @click="modalOpen = false"
          >
            Cancel
          </button>
          <button
            type="button"
            class="rounded-xl bg-primary-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
            :disabled="modalSaving"
            @click="saveItem"
          >
            Save
          </button>
        </div>
      </div>
    </AppModal>

    <AppModal
      v-model="categoryModalOpen"
      max-width="md"
    >
      <div class="space-y-4 pr-6">
        <h3 class="text-lg font-bold text-slate-900 dark:text-white">
          Event category
        </h3>
        <AppInput
          v-model="categoryForm.name"
          label="Name"
          required
        />
        <AppInput
          v-model="categoryForm.slug"
          label="Slug"
          hint="Leave blank to generate from the name"
        />
        <AppInput
          v-model="categoryForm.description"
          label="Description"
        />
        <label class="flex items-center gap-2 text-sm font-semibold">
          <input
            v-model="categoryForm.is_active"
            type="checkbox"
            class="rounded border-slate-300"
          >
          Active
        </label>
        <div class="flex justify-end gap-2 pt-2">
          <button
            type="button"
            class="rounded-xl px-4 py-2 text-sm font-bold text-slate-600"
            @click="categoryModalOpen = false"
          >
            Cancel
          </button>
          <button
            type="button"
            class="rounded-xl bg-primary-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
            :disabled="modalSaving"
            @click="saveCategory"
          >
            Save
          </button>
        </div>
      </div>
    </AppModal>

    <AppModal
      v-model="locationModalOpen"
      max-width="md"
    >
      <div class="space-y-4 pr-6">
        <h3 class="text-lg font-bold text-slate-900 dark:text-white">
          Location
        </h3>
        <AppInput
          v-model="locationForm.name"
          label="Name"
          required
        />
        <AppSingleSelect
          v-model="locationFormLevelModel"
          label="Level"
          :options="locationFormLevelOptions"
          :show-selected-chip="false"
        />
        <AppInput
          v-model="locationForm.parent_id"
          label="Parent location ID"
          hint="Optional numeric parent id"
        />
        <AppInput
          v-model="locationForm.postcode"
          label="Postcode"
        />
        <label class="flex items-center gap-2 text-sm font-semibold">
          <input
            v-model="locationForm.is_active"
            type="checkbox"
            class="rounded border-slate-300"
          >
          Active
        </label>
        <div class="flex justify-end gap-2 pt-2">
          <button
            type="button"
            class="rounded-xl px-4 py-2 text-sm font-bold text-slate-600"
            @click="locationModalOpen = false"
          >
            Cancel
          </button>
          <button
            type="button"
            class="rounded-xl bg-primary-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
            :disabled="modalSaving"
            @click="saveLocation"
          >
            Save
          </button>
        </div>
      </div>
    </AppModal>

    <ConfirmModal
      :open="isOpen"
      :title="options?.title || ''"
      :message="options?.message || ''"
      :confirm-text="options?.confirmText"
      :variant="options?.variant"
      @update:open="handleCancel"
      @confirm="handleConfirm"
      @cancel="handleCancel"
    />
  </div>
</template>
