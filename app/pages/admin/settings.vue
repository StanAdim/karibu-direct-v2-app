<script setup lang="ts">
import { formatDistanceToNow } from 'date-fns'
import type { EmailTemplateSetting, EventCategory } from '~/types'

definePageMeta({
  layout: 'admin',
  middleware: 'admin'
})

const config = useRuntimeConfig()
const notifications = useNotifications()
const adminStore = useAdminStore()
const categoryStore = useEventCategoryStore()
const categoryTable = useClientTablePage(computed(() => categoryStore.categories), 10)
const { confirm, isOpen, options, handleConfirm, handleCancel } = useConfirmDialog()
const adminHeaderSearch = useState<string>('adminHeaderSearch', () => '')
const { fixedLeftClass } = useHubSidebar('admin')

const trialUnitOptions = [
  { label: 'Days', value: 'days' },
  { label: 'Months', value: 'months' }
]

const trialExpireOptions = [
  { label: 'Expire access (keep events)', value: 'expire' },
  { label: 'Move to fallback package', value: 'downgrade_to_default' }
]

const brand = computed(() => config.public.appName || 'KaribuDirect')
const activeSection = ref<'general' | 'fees' | 'trials' | 'categories' | 'email'>('general')

const settings = reactive({
  general: {
    platformName: brand.value,
    supportEmail: 'ops@karibudirect.com',
    maintenanceMode: false
  },
  fees: {
    mode: 'percent' as 'percent' | 'flat',
    percent: '3.5',
    flat: '1.50'
  },
  trial: {
    enabled: true,
    auto_activate: true,
    duration_unit: 'days' as 'days' | 'months',
    duration_value: 90,
    eligible_plan_slugs: 'starter',
    one_trial_per_organizer: true,
    one_trial_per_organization: true,
    notify_days_before: '14, 7, 3',
    expire_policy: 'expire' as 'expire' | 'downgrade_to_default',
    fallback_plan_slug: 'starter'
  }
})

const emailTemplates = ref<EmailTemplateSetting[]>([])
const editingTemplateId = ref<string | null>(null)
const lastEditAt = ref<Date | null>(null)
const lastEditBy = ref('')

function slugify(name: string): string {
  const s = name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  return s || `category-${Date.now()}`
}

function applyRemote() {
  const s = adminStore.settings
  if (!s) return
  settings.general.platformName = s.platform_name
  settings.general.supportEmail = s.support_email
  settings.general.maintenanceMode = s.maintenance_mode
  settings.fees.mode = s.fee_mode
  settings.fees.percent = String(s.fee_percent)
  settings.fees.flat = String(s.fee_flat)
  const trial = s.subscriptions?.trial
  if (trial) {
    settings.trial.enabled = trial.enabled
    settings.trial.auto_activate = trial.auto_activate
    settings.trial.duration_unit = trial.duration_unit
    settings.trial.duration_value = trial.duration_value
    settings.trial.eligible_plan_slugs = (trial.eligible_plan_slugs || []).join(', ')
    settings.trial.one_trial_per_organizer = trial.one_trial_per_organizer
    settings.trial.one_trial_per_organization = trial.one_trial_per_organization
    settings.trial.notify_days_before = (trial.notify_days_before || []).join(', ')
    settings.trial.expire_policy = trial.expire_policy
    settings.trial.fallback_plan_slug = trial.fallback_plan_slug
  }
  emailTemplates.value = s.email_templates.map(t => ({ ...t }))
  lastEditAt.value = s.updated_at ? new Date(s.updated_at) : null
  lastEditBy.value = s.updated_by_name || ''
}

onMounted(async () => {
  await Promise.all([adminStore.fetchSettings(), categoryStore.fetchCategories()])
  applyRemote()
})

function selectSection(section: typeof activeSection.value) {
  activeSection.value = section
}

function lastEditedLabel(): string {
  if (!lastEditAt.value) return 'Not saved yet'
  const when = formatDistanceToNow(lastEditAt.value, { addSuffix: true })
  return lastEditBy.value ? `${when} by ${lastEditBy.value}` : when
}

async function discardChanges() {
  await adminStore.fetchSettings()
  applyRemote()
  await categoryStore.fetchCategories()
  notifications.info({ title: 'Changes discarded', description: 'Restored last saved configuration.' })
}

async function saveSettings() {
  try {
    await adminStore.saveSettings({
      platform_name: settings.general.platformName,
      support_email: settings.general.supportEmail,
      maintenance_mode: settings.general.maintenanceMode,
      fee_mode: settings.fees.mode,
      fee_percent: Number(settings.fees.percent) || 0,
      fee_flat: Number(settings.fees.flat) || 0,
      email_templates: emailTemplates.value,
      subscriptions: {
        // Preserve commercial terms (managed on /admin/subscriptions); omitting them would reset to defaults.
        ...adminStore.settings?.subscriptions,
        default_plan_slug: adminStore.settings?.subscriptions?.default_plan_slug || 'starter',
        grace_days: adminStore.settings?.subscriptions?.grace_days ?? 7,
        usage_warning_percent: adminStore.settings?.subscriptions?.usage_warning_percent ?? 80,
        auto_assign_default_plan: adminStore.settings?.subscriptions?.auto_assign_default_plan ?? true,
        trial: {
          enabled: settings.trial.enabled,
          auto_activate: settings.trial.auto_activate,
          duration_unit: settings.trial.duration_unit,
          duration_value: Number(settings.trial.duration_value) || 90,
          eligible_plan_slugs: settings.trial.eligible_plan_slugs.split(',').map(s => s.trim()).filter(Boolean),
          one_trial_per_organizer: settings.trial.one_trial_per_organizer,
          one_trial_per_organization: settings.trial.one_trial_per_organization,
          notify_days_before: settings.trial.notify_days_before.split(',').map(s => Number(s.trim())).filter(n => n > 0),
          expire_policy: settings.trial.expire_policy,
          fallback_plan_slug: settings.trial.fallback_plan_slug || 'starter'
        }
      }
    })
    applyRemote()
    notifications.success({ title: 'Settings saved', description: 'Platform configuration is live.' })
  }
  catch {
    /* toast from api */
  }
}

const newCategoryName = ref('')

async function addCategory() {
  const name = newCategoryName.value.trim() || 'New category'
  try {
    await categoryStore.createCategory({ name, slug: slugify(name) })
    newCategoryName.value = ''
    notifications.success({ title: 'Category added' })
  }
  catch {
    /* toast */
  }
}

async function persistCategory(row: EventCategory) {
  if (!row.id) return
  try {
    await categoryStore.updateCategory(row.id, {
      name: row.name,
      slug: row.slug || slugify(row.name)
    })
  }
  catch {
    /* toast */
  }
}

async function removeCategory(id: string) {
  const ok = await confirm({
    title: 'Delete category',
    message: 'Organizers will no longer see this tag. Existing events keep the old id until edited.',
    confirmText: 'Delete',
    variant: 'danger'
  })
  if (!ok) return
  await categoryStore.deleteCategory(id)
  notifications.success({ title: 'Category removed' })
}

const navItems: { id: typeof activeSection.value; label: string }[] = [
  { id: 'general', label: 'General Settings' },
  { id: 'fees', label: 'Fee Structure' },
  { id: 'trials', label: 'Free trials' },
  { id: 'categories', label: 'Event Categories' },
  { id: 'email', label: 'Email Templates' }
]

const filteredNav = computed(() => {
  const q = adminHeaderSearch.value.trim().toLowerCase()
  if (!q) return navItems
  return navItems.filter(n => n.label.toLowerCase().includes(q))
})

watch(filteredNav, (items) => {
  if (items.length && !items.some(i => i.id === activeSection.value)) {
    activeSection.value = items[0]!.id
  }
})
</script>

<template>
  <div class="pb-20">
    <div class="mb-4">
      <h1 class="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
        System settings
      </h1>
      <p class="mt-1 text-sm font-medium text-slate-500 dark:text-slate-400">
        Configure platform identity, fees, taxonomy, and outbound messaging.
      </p>
    </div>

    <div class="lg:grid lg:grid-cols-[minmax(200px,240px)_1fr] lg:gap-6">
      <aside class="mb-4 lg:mb-0">
        <nav
          class="flex flex-row gap-2 overflow-x-auto pb-2 lg:sticky lg:top-16 lg:flex-col lg:space-y-1 lg:overflow-visible lg:pb-0"
          role="tablist"
          aria-label="Settings sections"
        >
          <button
            v-for="item in filteredNav"
            :key="item.id"
            type="button"
            role="tab"
            :aria-selected="activeSection === item.id"
            :aria-controls="`settings-${item.id}`"
            :class="[
              'whitespace-nowrap rounded-xl px-4 py-2.5 text-left text-sm font-bold transition-colors',
              activeSection === item.id
                ? 'bg-primary-50 text-primary-700 dark:bg-primary-950/40 dark:text-primary-300'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            ]"
            @click="selectSection(item.id)"
          >
            {{ item.label }}
          </button>
        </nav>
      </aside>

      <div>
        <section
          v-show="activeSection === 'general'"
          id="settings-general"
          role="tabpanel"
          class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5"
        >
          <h2 class="text-lg font-bold text-slate-900 dark:text-white">
            General settings
          </h2>
          <p class="mt-1 text-sm font-medium text-slate-500 dark:text-slate-400">
            Branding, support contacts, and platform availability.
          </p>
          <div class="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label
                for="platform-name"
                class="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400"
              >Platform name</label>
              <input
                id="platform-name"
                v-model="settings.general.platformName"
                type="text"
                class="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3 text-sm font-semibold text-slate-900 outline-none ring-primary-500/30 focus:border-primary-500 focus:ring-2 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                :placeholder="brand"
              >
            </div>
            <div>
              <label
                for="support-email"
                class="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400"
              >Support email</label>
              <input
                id="support-email"
                v-model="settings.general.supportEmail"
                type="email"
                class="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3 text-sm font-semibold text-slate-900 outline-none ring-primary-500/30 focus:border-primary-500 focus:ring-2 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
            </div>
          </div>
          <div class="mt-6 flex flex-col gap-3 rounded-2xl border border-slate-100 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-800/30 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p class="font-bold text-slate-900 dark:text-white">
                Maintenance mode
              </p>
              <p class="mt-0.5 text-sm font-medium text-slate-500 dark:text-slate-400">
                Recorded for operations. Pair with a frontend gate when you take the public site offline.
              </p>
            </div>
            <label class="relative inline-flex h-7 w-12 shrink-0 cursor-pointer">
              <input
                v-model="settings.general.maintenanceMode"
                type="checkbox"
                class="peer sr-only"
              >
              <span class="absolute inset-0 rounded-full bg-slate-300 transition peer-checked:bg-primary-500 peer-focus-visible:ring-2 peer-focus-visible:ring-primary-400 dark:bg-slate-600" />
              <span class="pointer-events-none absolute left-0.5 top-0.5 z-10 h-6 w-6 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
            </label>
          </div>
        </section>

        <section
          v-show="activeSection === 'fees'"
          id="settings-fees"
          role="tabpanel"
          class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5"
        >
          <h2 class="text-lg font-bold text-slate-900 dark:text-white">
            Fee structure
          </h2>
          <p class="mt-1 text-sm font-medium text-slate-500 dark:text-slate-400">
            Used as the operational default for platform fees on ticket sales.
          </p>
          <div class="mt-4 grid gap-4 sm:grid-cols-2">
            <button
              type="button"
              :class="[
                'rounded-2xl border-2 p-4 text-left transition',
                settings.fees.mode === 'percent'
                  ? 'border-primary-500 bg-primary-50/50 shadow-md dark:border-primary-500 dark:bg-primary-950/20'
                  : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900'
              ]"
              @click="settings.fees.mode = 'percent'"
            >
              <span class="text-sm font-bold text-slate-900 dark:text-white">Percentage fee</span>
              <p class="mt-2 text-xs font-medium text-slate-500">
                Deduct a variable portion of each sale.
              </p>
              <div class="mt-4 flex items-center gap-2">
                <input
                  v-model="settings.fees.percent"
                  type="text"
                  inputmode="decimal"
                  class="w-24 rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold dark:border-slate-700 dark:bg-slate-800"
                  @click.stop
                >
                <span class="text-sm font-bold text-slate-600">%</span>
              </div>
            </button>
            <button
              type="button"
              :class="[
                'rounded-2xl border-2 p-4 text-left transition',
                settings.fees.mode === 'flat'
                  ? 'border-primary-500 bg-primary-50/50 shadow-md dark:border-primary-500 dark:bg-primary-950/20'
                  : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900'
              ]"
              @click="settings.fees.mode = 'flat'"
            >
              <span class="text-sm font-bold text-slate-900 dark:text-white">Flat fee</span>
              <p class="mt-2 text-xs font-medium text-slate-500">
                Fixed amount per transaction.
              </p>
              <div class="mt-4 flex items-center gap-2">
                <span class="text-sm font-bold text-slate-600">$</span>
                <input
                  v-model="settings.fees.flat"
                  type="text"
                  inputmode="decimal"
                  class="w-24 rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold dark:border-slate-700 dark:bg-slate-800"
                  @click.stop
                >
              </div>
            </button>
          </div>
        </section>

        <section
          v-show="activeSection === 'trials'"
          id="settings-trials"
          role="tabpanel"
          class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5"
        >
          <h2 class="text-lg font-bold text-slate-900 dark:text-white">
            Free trials
          </h2>
          <p class="mt-1 text-sm font-medium text-slate-500 dark:text-slate-400">
            Default is a 90-day trial. Duration, eligibility, and reminders stay configurable.
          </p>
          <div class="mt-4 grid gap-4 sm:grid-cols-2">
            <label class="flex items-center gap-2 text-sm font-semibold">
              <input v-model="settings.trial.enabled" type="checkbox">
              Enable free trials
            </label>
            <label class="flex items-center gap-2 text-sm font-semibold">
              <input v-model="settings.trial.auto_activate" type="checkbox">
              Activate on organiser registration
            </label>
            <label class="text-sm">
              Duration
              <input
                v-model.number="settings.trial.duration_value"
                class="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
                type="number"
                min="1"
              >
            </label>
            <AppSingleSelect
              v-model="settings.trial.duration_unit"
              label="Unit"
              :options="trialUnitOptions"
              :show-selected-chip="false"
            />
            <label class="sm:col-span-2 text-sm">
              Eligible packages (slugs, comma separated)
              <input
                v-model="settings.trial.eligible_plan_slugs"
                class="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
                placeholder="starter"
              >
            </label>
            <label class="sm:col-span-2 text-sm">
              Reminder days before expiry
              <input
                v-model="settings.trial.notify_days_before"
                class="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
                placeholder="14, 7, 3"
              >
            </label>
            <label class="flex items-center gap-2 text-sm font-semibold">
              <input v-model="settings.trial.one_trial_per_organizer" type="checkbox">
              One trial per organiser
            </label>
            <label class="flex items-center gap-2 text-sm font-semibold">
              <input v-model="settings.trial.one_trial_per_organization" type="checkbox">
              One trial per organisation
            </label>
            <AppSingleSelect
              v-model="settings.trial.expire_policy"
              label="When the trial ends"
              :options="trialExpireOptions"
              :show-selected-chip="false"
            />
            <label class="text-sm">
              Fallback package slug
              <input
                v-model="settings.trial.fallback_plan_slug"
                class="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
              >
            </label>
          </div>
        </section>

        <section
          v-show="activeSection === 'categories'"
          id="settings-categories"
          role="tabpanel"
          class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5"
        >
          <div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 class="text-lg font-bold text-slate-900 dark:text-white">
                Event categories
              </h2>
              <p class="mt-1 text-sm font-medium text-slate-500 dark:text-slate-400">
                Categories, session types, locations, and other catalogs live in Master Data.
              </p>
              <NuxtLink
                to="/admin/master-data?catalog=category"
                class="mt-4 inline-flex items-center gap-2 text-sm font-bold text-primary-600 hover:text-primary-700"
              >
                Open Master Data
                <AppLucideIcon name="i-lucide-arrow-right" class="h-4 w-4" />
              </NuxtLink>
            </div>
            <div class="flex gap-2">
              <input
                v-model="newCategoryName"
                type="text"
                placeholder="Name"
                class="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold dark:border-slate-700 dark:bg-slate-800"
                @keydown.enter.prevent="addCategory"
              >
              <button
                type="button"
                class="inline-flex items-center gap-2 rounded-xl border border-primary-200 bg-primary-50 px-4 py-2 text-sm font-bold text-primary-700 dark:border-primary-900 dark:bg-primary-950/30 dark:text-primary-300"
                @click="addCategory"
              >
                Add
              </button>
            </div>
          </div>
          <div class="mt-6 overflow-hidden rounded-xl border border-slate-100 dark:border-slate-800">
            <table class="w-full border-collapse text-left">
              <thead>
                <tr class="bg-slate-50/90 text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:bg-slate-800/50">
                  <th class="px-4 py-3">
                    Category name
                  </th>
                  <th class="px-4 py-3">
                    Slug
                  </th>
                  <th class="px-4 py-3 text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="!categoryStore.categories.length">
                  <td
                    colspan="3"
                    class="px-4 py-8 text-center text-sm text-slate-500"
                  >
                    No categories yet.
                  </td>
                </tr>
                <tr
                  v-for="(c, i) in categoryTable.rows"
                  :key="c.id"
                  :class="i > 0 ? 'border-t border-slate-100 dark:border-slate-800' : ''"
                >
                  <td class="px-4 py-3">
                    <input
                      v-model="c.name"
                      type="text"
                      class="w-full min-w-[8rem] rounded-lg border border-transparent bg-transparent py-1 text-sm font-bold text-slate-900 focus:border-primary-500 focus:ring-1 focus:ring-primary-500 dark:text-white"
                      @blur="persistCategory(c)"
                    >
                  </td>
                  <td class="px-4 py-3">
                    <input
                      v-model="c.slug"
                      type="text"
                      class="w-full rounded-lg border border-slate-200 px-2 py-1 text-sm dark:border-slate-700 dark:bg-slate-800"
                      @blur="persistCategory(c)"
                    >
                  </td>
                  <td class="px-4 py-3 text-right">
                    <TableRowActions
                      :actions="[
                        { label: 'Delete', icon: 'i-lucide-trash-2', danger: true, onSelect: () => removeCategory(c.id) }
                      ]"
                    />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div
            v-if="categoryTable.total > 0"
            class="mt-4"
          >
            <AdminPagination
              :page="categoryTable.page"
              :last-page="categoryTable.lastPage"
              :from="categoryTable.from"
              :to="categoryTable.to"
              :total="categoryTable.total"
              noun="categories"
              @page-change="categoryTable.onPageChange"
            />
          </div>
        </section>

        <section
          v-show="activeSection === 'email'"
          id="settings-email"
          role="tabpanel"
          class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5"
        >
          <h2 class="text-lg font-bold text-slate-900 dark:text-white">
            Email templates
          </h2>
          <p class="mt-1 text-sm font-medium text-slate-500 dark:text-slate-400">
            Copy used in transactional messages. Save settings to persist edits.
          </p>
          <ul class="mt-6 divide-y divide-slate-100 dark:divide-slate-800">
            <li
              v-for="tpl in emailTemplates"
              :key="tpl.id"
              class="py-5 first:pt-0"
            >
              <div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p class="font-bold text-slate-900 dark:text-white">
                    {{ tpl.title }}
                  </p>
                  <p class="mt-0.5 text-sm font-medium text-slate-500">
                    {{ tpl.description }}
                  </p>
                </div>
                <button
                  type="button"
                  class="shrink-0 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 shadow-sm hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  @click="editingTemplateId = editingTemplateId === tpl.id ? null : tpl.id"
                >
                  {{ editingTemplateId === tpl.id ? 'Close' : 'Customize' }}
                </button>
              </div>
              <div
                v-if="editingTemplateId === tpl.id"
                class="mt-4 grid gap-3"
              >
                <input
                  v-model="tpl.subject"
                  type="text"
                  class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold dark:border-slate-700 dark:bg-slate-800"
                  placeholder="Subject"
                >
                <textarea
                  v-model="tpl.body"
                  rows="4"
                  class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  placeholder="Body"
                />
              </div>
            </li>
          </ul>
        </section>
      </div>
    </div>

    <div
      class="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200/90 bg-white/95 px-3 py-2 backdrop-blur-md transition-[left] duration-300 dark:border-slate-800 dark:bg-slate-900/95"
      :class="fixedLeftClass"
    >
      <div class="mx-auto flex max-w-6xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between lg:max-w-none lg:px-5">
        <p class="text-xs font-semibold text-slate-500 dark:text-slate-400">
          Last edited {{ lastEditedLabel() }}
        </p>
        <div class="flex flex-wrap items-center gap-3">
          <button
            type="button"
            class="text-sm font-bold text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            @click="discardChanges"
          >
            Discard changes
          </button>
          <button
            type="button"
            class="rounded-xl bg-primary-500 px-6 py-2.5 text-sm font-bold text-white shadow-md shadow-primary-500/25 transition hover:bg-primary-600 disabled:opacity-50"
            :disabled="adminStore.settingsSaving"
            @click="saveSettings"
          >
            {{ adminStore.settingsSaving ? 'Saving…' : 'Save changes' }}
          </button>
        </div>
      </div>
    </div>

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
