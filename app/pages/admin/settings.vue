<script setup lang="ts">
import { formatDistanceToNow } from 'date-fns'
import { VERIFICATION_DEFAULTS } from '~/types'
import type { EmailTemplateSetting, EventCategory, VerificationSettings } from '~/types'

definePageMeta({
  layout: 'admin',
  middleware: 'admin'
})

type SectionId = 'general' | 'fees' | 'trials' | 'verification' | 'categories' | 'email'
/** Sections that are saved together with the "Save changes" bar. Categories save instantly. */
type FormSection = Exclude<SectionId, 'categories'>
type FieldErrors = Record<string, string>

const SECTION_IDS: SectionId[] = ['general', 'fees', 'trials', 'verification', 'categories', 'email']
const SECTION_LABELS: Record<SectionId, string> = {
  general: 'General Settings',
  fees: 'Fee Structure',
  trials: 'Free trials',
  verification: 'Verification',
  categories: 'Event Categories',
  email: 'Email Templates'
}
const SECTION_ICONS: Record<SectionId, string> = {
  general: 'i-lucide-settings',
  fees: 'i-lucide-ticket-percent',
  trials: 'i-lucide-gift',
  verification: 'i-lucide-shield-check',
  categories: 'i-lucide-tags',
  email: 'i-lucide-mail'
}

const config = useRuntimeConfig()
const route = useRoute()
const router = useRouter()
const notifications = useNotifications()
const adminStore = useAdminStore()
const categoryStore = useEventCategoryStore()
const subscriptionStore = useSubscriptionStore()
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

const queryHash = typeof route.query.section === 'string' ? route.query.section : ''
const activeSection = ref<SectionId>(
  SECTION_IDS.includes(queryHash as SectionId) ? (queryHash as SectionId) : 'general'
)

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
    eligible_plan_slugs: ['starter'] as string[],
    one_trial_per_organizer: true,
    one_trial_per_organization: true,
    notify_days_before: '14, 7, 3',
    expire_policy: 'expire' as 'expire' | 'downgrade_to_default',
    fallback_plan_slug: 'starter'
  },
  verification: { ...VERIFICATION_DEFAULTS, protected_actions: [...VERIFICATION_DEFAULTS.protected_actions] } as VerificationSettings
})

const emailTemplates = ref<EmailTemplateSetting[]>([])
const savedTemplates = ref<EmailTemplateSetting[]>([])
const lastEditAt = ref<Date | null>(null)
const lastEditBy = ref('')

const initialLoading = ref(true)
const loadFailed = ref(false)

const inputClass = 'mt-2 w-full rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3 text-sm font-semibold text-slate-900 outline-none ring-primary-500/30 focus:border-primary-500 focus:ring-2 dark:border-slate-700 dark:bg-slate-800 dark:text-white'
const smallInputClass = 'mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900 outline-none ring-primary-500/30 focus:border-primary-500 focus:ring-2 dark:border-slate-700 dark:bg-slate-800 dark:text-white'
const labelClass = 'text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400'
const cardClass = 'rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5'

function slugify(name: string): string {
  const s = name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  return s || `category-${Date.now()}`
}

function parseDays(raw: string): { days: number[]; invalid: boolean } {
  const tokens = raw.split(',').map(s => s.trim()).filter(Boolean)
  const days = tokens.map(t => (/^\d+$/.test(t) ? Number(t) : NaN))
  return { days: days.filter(n => n > 0), invalid: days.some(n => !(n > 0)) }
}

/* ----- change tracking ------------------------------------------------ */

const baseline = ref<Record<FormSection, string>>({ general: '', fees: '', trials: '', verification: '', email: '' })

const currentSnapshot = computed<Record<FormSection, string>>(() => ({
  general: JSON.stringify(settings.general),
  fees: JSON.stringify(settings.fees),
  trials: JSON.stringify(settings.trial),
  verification: JSON.stringify(settings.verification),
  email: JSON.stringify(emailTemplates.value)
}))

const dirty = computed<Record<FormSection, boolean>>(() => ({
  general: currentSnapshot.value.general !== baseline.value.general,
  fees: currentSnapshot.value.fees !== baseline.value.fees,
  trials: currentSnapshot.value.trials !== baseline.value.trials,
  verification: currentSnapshot.value.verification !== baseline.value.verification,
  email: currentSnapshot.value.email !== baseline.value.email
}))

const dirtySections = computed(() => (Object.keys(dirty.value) as FormSection[]).filter(k => dirty.value[k]))
const hasChanges = computed(() => dirtySections.value.length > 0)

/* ----- validation ----------------------------------------------------- */

function numericError(raw: string, min: number, max: number | null, label: string): string {
  const text = raw.trim()
  if (!text) return `${label} is required.`
  const n = Number(text)
  if (!Number.isFinite(n)) return `${label} must be a number.`
  if (n < min) return `${label} cannot be below ${min}.`
  if (max !== null && n > max) return `${label} cannot exceed ${max}.`
  return ''
}

const errors = computed(() => {
  const general: FieldErrors = {}
  const fees: FieldErrors = {}
  const trials: FieldErrors = {}
  const verification: FieldErrors = {}
  const email: FieldErrors = {}

  const name = settings.general.platformName.trim()
  if (!name) general.platformName = 'Platform name is required.'
  else if (name.length > 120) general.platformName = 'Keep the name under 120 characters.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(settings.general.supportEmail.trim())) {
    general.supportEmail = 'Enter a valid email address.'
  }

  const pct = numericError(settings.fees.percent, 0, 100, 'Percentage')
  if (pct) fees.percent = pct
  const flat = numericError(settings.fees.flat, 0, null, 'Flat fee')
  if (flat) fees.flat = flat

  const t = settings.trial
  const duration = Number(t.duration_value)
  if (!Number.isInteger(duration) || duration < 1 || duration > 3650) {
    trials.duration_value = 'Use a whole number between 1 and 3650.'
  }
  if (parseDays(t.notify_days_before).invalid) {
    trials.notify_days_before = 'Use whole numbers separated by commas, e.g. 14, 7, 3.'
  }
  if (t.enabled && t.eligible_plan_slugs.length === 0) {
    trials.eligible_plan_slugs = 'Select at least one eligible package.'
  }
  if (t.expire_policy === 'downgrade_to_default' && !t.fallback_plan_slug.trim()) {
    trials.fallback_plan_slug = 'Choose the package to move organisers to.'
  }

  const v = settings.verification
  const intRule = (value: number, min: number, max: number, label: string) =>
    Number.isInteger(value) && value >= min && value <= max ? '' : `${label} must be a whole number between ${min} and ${max}.`
  const expiryErr = intRule(v.otp_expiry_minutes, 1, 60, 'Code expiry')
  if (expiryErr) verification.otp_expiry_minutes = expiryErr
  const cooldownErr = intRule(v.resend_cooldown_seconds, 10, 3600, 'Resend interval')
  if (cooldownErr) verification.resend_cooldown_seconds = cooldownErr
  const attemptsErr = intRule(v.max_attempts, 3, 10, 'Max attempts')
  if (attemptsErr) verification.max_attempts = attemptsErr
  const sendsErr = intRule(v.max_sends_per_hour, 1, 20, 'Max codes per hour')
  if (sendsErr) verification.max_sends_per_hour = sendsErr

  for (const tpl of emailTemplates.value) {
    if (!tpl.subject.trim()) email[tpl.id] = 'Subject is required.'
    else if (tpl.subject.length > 300) email[tpl.id] = 'Subject must be 300 characters or fewer.'
    else if (tpl.body.length > 20000) email[tpl.id] = 'Body must be 20,000 characters or fewer.'
  }

  return { general, fees, trials, verification, email }
})

const sectionErrorCount = computed<Record<FormSection, number>>(() => ({
  general: Object.keys(errors.value.general).length,
  fees: Object.keys(errors.value.fees).length,
  trials: Object.keys(errors.value.trials).length,
  verification: Object.keys(errors.value.verification).length,
  email: Object.keys(errors.value.email).length
}))

const totalErrors = computed(() => Object.values(sectionErrorCount.value).reduce((a, b) => a + b, 0))

/* ----- remote state --------------------------------------------------- */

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
    settings.trial.eligible_plan_slugs = [...(trial.eligible_plan_slugs || [])]
    settings.trial.one_trial_per_organizer = trial.one_trial_per_organizer
    settings.trial.one_trial_per_organization = trial.one_trial_per_organization
    settings.trial.notify_days_before = (trial.notify_days_before || []).join(', ')
    settings.trial.expire_policy = trial.expire_policy
    settings.trial.fallback_plan_slug = trial.fallback_plan_slug
  }
  const verification = s.verification
  if (verification) {
    settings.verification = {
      ...VERIFICATION_DEFAULTS,
      ...verification,
      protected_actions: [...(verification.protected_actions ?? VERIFICATION_DEFAULTS.protected_actions)]
    }
  }
  emailTemplates.value = s.email_templates.map(t => ({ ...t }))
  savedTemplates.value = s.email_templates.map(t => ({ ...t }))
  lastEditAt.value = s.updated_at ? new Date(s.updated_at) : null
  lastEditBy.value = s.updated_by_name || ''
  baseline.value = { ...currentSnapshot.value }
}

async function load() {
  initialLoading.value = true
  loadFailed.value = false
  await Promise.all([
    adminStore.fetchSettings(),
    categoryStore.fetchCategories(),
    subscriptionStore.fetchAdminCatalog().catch(() => null)
  ])
  if (adminStore.settings) applyRemote()
  else loadFailed.value = true
  initialLoading.value = false
}

onMounted(() => {
  void load()
  window.addEventListener('beforeunload', onBeforeUnload)
  window.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', onBeforeUnload)
  window.removeEventListener('keydown', onKeydown)
})

function onBeforeUnload(e: BeforeUnloadEvent) {
  if (!hasChanges.value) return
  e.preventDefault()
  e.returnValue = ''
}

function onKeydown(e: KeyboardEvent) {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
    e.preventDefault()
    void saveSettings()
  }
}

onBeforeRouteLeave(async () => {
  if (!hasChanges.value) return true
  return await confirm({
    title: 'Leave without saving?',
    message: 'You have unsaved changes in system settings. They will be lost if you leave this page.',
    confirmText: 'Leave page',
    cancelText: 'Stay',
    variant: 'warning'
  })
})

function selectSection(section: SectionId) {
  activeSection.value = section
  void router.replace({ query: { ...route.query, section } })
}

function lastEditedLabel(): string {
  if (!lastEditAt.value) return 'Not saved yet'
  const when = formatDistanceToNow(lastEditAt.value, { addSuffix: true })
  return lastEditBy.value ? `${when} by ${lastEditBy.value}` : when
}

async function discardChanges() {
  if (!hasChanges.value) return
  const ok = await confirm({
    title: 'Discard changes?',
    message: 'All unsaved edits will be replaced with the last saved configuration.',
    confirmText: 'Discard',
    variant: 'warning'
  })
  if (!ok) return
  await adminStore.fetchSettings()
  applyRemote()
  notifications.info({ title: 'Changes discarded', description: 'Restored last saved configuration.' })
}

async function saveSettings() {
  if (!hasChanges.value || adminStore.settingsSaving || initialLoading.value) return

  const firstBad = (Object.keys(sectionErrorCount.value) as FormSection[]).find(k => sectionErrorCount.value[k] > 0)
  if (firstBad) {
    selectSection(firstBad)
    notifications.error({
      title: 'Fix the highlighted fields',
      description: `${totalErrors.value} issue${totalErrors.value === 1 ? '' : 's'} must be resolved before saving.`
    })
    return
  }

  if (settings.general.maintenanceMode && !adminStore.settings?.maintenance_mode) {
    const ok = await confirm({
      title: 'Enable maintenance mode?',
      message: 'The platform will be reported as under maintenance to clients. You can switch it off again at any time.',
      confirmText: 'Enable and save',
      variant: 'warning'
    })
    if (!ok) return
  }

  try {
    await adminStore.saveSettings({
      platform_name: settings.general.platformName.trim(),
      support_email: settings.general.supportEmail.trim(),
      maintenance_mode: settings.general.maintenanceMode,
      fee_mode: settings.fees.mode,
      fee_percent: Number(settings.fees.percent) || 0,
      fee_flat: Number(settings.fees.flat) || 0,
      email_templates: emailTemplates.value,
      verification: { ...settings.verification },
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
          eligible_plan_slugs: settings.trial.eligible_plan_slugs,
          one_trial_per_organizer: settings.trial.one_trial_per_organizer,
          one_trial_per_organization: settings.trial.one_trial_per_organization,
          notify_days_before: parseDays(settings.trial.notify_days_before).days,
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

/* ----- fees ----------------------------------------------------------- */

const sampleTicketPrice = ref('100')

const feePreview = computed(() => {
  const price = Number(sampleTicketPrice.value)
  if (!Number.isFinite(price) || price < 0) return null
  const pct = Number(settings.fees.percent)
  const flat = Number(settings.fees.flat)
  const fee = settings.fees.mode === 'percent'
    ? (Number.isFinite(pct) ? (price * pct) / 100 : NaN)
    : flat
  if (!Number.isFinite(fee)) return null
  const rounded = Math.round(fee * 100) / 100
  return { fee: rounded, net: Math.max(0, Math.round((price - rounded) * 100) / 100), price }
})

function money(n: number): string {
  return `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

/* ----- trials --------------------------------------------------------- */

const catalogPlans = computed(() => subscriptionStore.catalog?.plans ?? [])

const planChoices = computed(() => {
  const known = catalogPlans.value.map(p => ({ slug: p.slug, name: p.name }))
  const extra = settings.trial.eligible_plan_slugs
    .filter(slug => !known.some(k => k.slug === slug))
    .map(slug => ({ slug, name: slug }))
  return [...known, ...extra]
})

const fallbackPlanOptions = computed(() => {
  const opts = catalogPlans.value.map(p => ({ label: p.name, value: p.slug }))
  const current = settings.trial.fallback_plan_slug
  if (current && !opts.some(o => o.value === current)) opts.push({ label: current, value: current })
  return opts
})

const eligibleText = computed({
  get: () => settings.trial.eligible_plan_slugs.join(', '),
  set: (v: string) => {
    settings.trial.eligible_plan_slugs = v.split(',').map(s => s.trim()).filter(Boolean)
  }
})

function togglePlan(slug: string) {
  const list = settings.trial.eligible_plan_slugs
  settings.trial.eligible_plan_slugs = list.includes(slug) ? list.filter(s => s !== slug) : [...list, slug]
}

const trialSummary = computed(() => {
  const t = settings.trial
  if (!t.enabled) return 'Free trials are switched off. Organisers must pick a paid package.'
  const unit = t.duration_unit === 'months' ? 'month' : 'day'
  const n = Number(t.duration_value) || 0
  const length = `${n} ${unit}${n === 1 ? '' : 's'}`
  const days = parseDays(t.notify_days_before).days
  const reminders = days.length ? ` Reminders go out ${days.join(', ')} days before expiry.` : ' No expiry reminders.'
  const end = t.expire_policy === 'expire'
    ? 'access expires'
    : `organisers move to “${t.fallback_plan_slug || 'the fallback package'}”`
  return `${t.auto_activate ? 'New organisers start' : 'Organisers can start'} a ${length} trial; when it ends, ${end}.${reminders}`
})

/* ----- categories (saved instantly) ----------------------------------- */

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

/* ----- navigation ----------------------------------------------------- */

const navItems = SECTION_IDS.map(id => ({ id, label: SECTION_LABELS[id], icon: SECTION_ICONS[id] }))

const filteredNav = computed(() => {
  const q = adminHeaderSearch.value.trim().toLowerCase()
  if (!q) return navItems
  return navItems.filter(n => n.label.toLowerCase().includes(q))
})

watch(filteredNav, (items) => {
  if (items.length && !items.some(i => i.id === activeSection.value)) {
    selectSection(items[0]!.id)
  }
})

function isFormSection(id: SectionId): id is FormSection {
  return id !== 'categories'
}

const dirtySummary = computed(() => dirtySections.value.map(k => SECTION_LABELS[k]).join(', '))
</script>

<template>
  <div class="pb-24">
    <div class="mb-4">
      <h1 class="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
        System settings
      </h1>
      <p class="mt-1 text-sm font-medium text-slate-500 dark:text-slate-400">
        Configure platform identity, fees, taxonomy, and outbound messaging.
      </p>
    </div>

    <div
      v-if="settings.general.maintenanceMode"
      class="mb-4 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200"
      role="status"
    >
      <AppLucideIcon name="i-lucide-alert-triangle" class="mt-0.5 h-4 w-4" />
      <span>
        Maintenance mode is {{ adminStore.settings?.maintenance_mode ? 'active' : 'set to turn on once you save' }}.
      </span>
    </div>

    <div
      v-if="initialLoading"
      class="lg:grid lg:grid-cols-[minmax(200px,240px)_1fr] lg:gap-6"
      aria-busy="true"
      aria-label="Loading settings"
    >
      <div class="mb-4 flex gap-2 lg:mb-0 lg:flex-col">
        <div
          v-for="n in 5"
          :key="n"
          class="h-10 flex-1 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800 lg:flex-none"
        />
      </div>
      <div :class="[cardClass, 'space-y-4']">
        <div class="h-6 w-48 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
        <div class="h-4 w-72 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
        <div class="grid gap-4 sm:grid-cols-2">
          <div class="h-12 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
          <div class="h-12 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
        </div>
        <div class="h-20 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800" />
      </div>
    </div>

    <div
      v-else-if="loadFailed"
      :class="[cardClass, 'flex flex-col items-center gap-3 py-12 text-center']"
      role="alert"
    >
      <AppLucideIcon name="i-lucide-alert-triangle" class="h-8 w-8 text-amber-500" />
      <p class="text-base font-bold text-slate-900 dark:text-white">
        Settings could not be loaded
      </p>
      <p class="max-w-md text-sm font-medium text-slate-500">
        Saving is disabled so nothing is overwritten with defaults. Check your connection and try again.
      </p>
      <button
        type="button"
        class="rounded-xl bg-primary-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-primary-600"
        @click="load"
      >
        Try again
      </button>
    </div>

    <div
      v-else
      class="lg:grid lg:grid-cols-[minmax(200px,240px)_1fr] lg:gap-6"
    >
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
              'flex items-center gap-2.5 whitespace-nowrap rounded-xl px-4 py-2.5 text-left text-sm font-bold transition-colors',
              activeSection === item.id
                ? 'bg-primary-50 text-primary-700 dark:bg-primary-950/40 dark:text-primary-300'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            ]"
            @click="selectSection(item.id)"
          >
            <AppLucideIcon :name="item.icon" class="h-4 w-4" />
            <span class="flex-1">{{ item.label }}</span>
            <template v-if="isFormSection(item.id)">
              <span
                v-if="sectionErrorCount[item.id] > 0"
                class="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1.5 text-[10px] font-bold text-white"
                :title="`${sectionErrorCount[item.id]} issue(s)`"
              >{{ sectionErrorCount[item.id] }}</span>
              <span
                v-else-if="dirty[item.id]"
                class="h-2 w-2 rounded-full bg-amber-500"
                title="Unsaved changes"
              />
            </template>
          </button>
          <p
            v-if="!filteredNav.length"
            class="px-4 py-2 text-sm font-medium text-slate-500"
          >
            No sections match your search.
          </p>
        </nav>
      </aside>

      <div>
        <!-- General -->
        <section
          v-show="activeSection === 'general'"
          id="settings-general"
          role="tabpanel"
          :class="cardClass"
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
                :class="labelClass"
              >Platform name</label>
              <input
                id="platform-name"
                v-model="settings.general.platformName"
                type="text"
                maxlength="120"
                :class="[inputClass, errors.general.platformName ? 'border-red-400' : '']"
                :placeholder="brand"
                :aria-invalid="!!errors.general.platformName"
              >
              <p
                v-if="errors.general.platformName"
                class="mt-1 text-xs font-semibold text-red-600"
                role="alert"
              >
                {{ errors.general.platformName }}
              </p>
            </div>
            <div>
              <label
                for="support-email"
                :class="labelClass"
              >Support email</label>
              <input
                id="support-email"
                v-model="settings.general.supportEmail"
                type="email"
                autocomplete="off"
                :class="[inputClass, errors.general.supportEmail ? 'border-red-400' : '']"
                :aria-invalid="!!errors.general.supportEmail"
              >
              <p
                v-if="errors.general.supportEmail"
                class="mt-1 text-xs font-semibold text-red-600"
                role="alert"
              >
                {{ errors.general.supportEmail }}
              </p>
              <p
                v-else
                class="mt-1 text-xs font-medium text-slate-400"
              >
                Shown to users who need help.
              </p>
            </div>
          </div>
          <div class="mt-6">
            <AdminSettingToggle
              v-model="settings.general.maintenanceMode"
              label="Maintenance mode"
              description="Reported to clients through the public status endpoint. Pair with a frontend gate when you take the public site offline."
            />
          </div>
        </section>

        <!-- Fees -->
        <section
          v-show="activeSection === 'fees'"
          id="settings-fees"
          role="tabpanel"
          :class="cardClass"
        >
          <h2 class="text-lg font-bold text-slate-900 dark:text-white">
            Fee structure
          </h2>
          <p class="mt-1 text-sm font-medium text-slate-500 dark:text-slate-400">
            Used as the operational default for platform fees on ticket sales.
          </p>
          <div
            class="mt-4 grid gap-4 sm:grid-cols-2"
            role="radiogroup"
            aria-label="Fee mode"
          >
            <label
              :class="[
                'block cursor-pointer rounded-2xl border-2 p-4 text-left transition focus-within:ring-2 focus-within:ring-primary-400',
                settings.fees.mode === 'percent'
                  ? 'border-primary-500 bg-primary-50/50 shadow-md dark:border-primary-500 dark:bg-primary-950/20'
                  : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900'
              ]"
            >
              <input
                v-model="settings.fees.mode"
                type="radio"
                name="fee-mode"
                value="percent"
                class="sr-only"
              >
              <span class="text-sm font-bold text-slate-900 dark:text-white">Percentage fee</span>
              <span class="mt-2 block text-xs font-medium text-slate-500">
                Deduct a variable portion of each sale.
              </span>
              <span class="mt-4 flex items-center gap-2">
                <input
                  v-model="settings.fees.percent"
                  type="text"
                  inputmode="decimal"
                  aria-label="Fee percentage"
                  :class="['w-24 rounded-xl border bg-white px-3 py-2 text-sm font-bold dark:bg-slate-800', errors.fees.percent ? 'border-red-400' : 'border-slate-200 dark:border-slate-700']"
                  @focus="settings.fees.mode = 'percent'"
                >
                <span class="text-sm font-bold text-slate-600">%</span>
              </span>
              <span
                v-if="errors.fees.percent"
                class="mt-1 block text-xs font-semibold text-red-600"
                role="alert"
              >{{ errors.fees.percent }}</span>
            </label>
            <label
              :class="[
                'block cursor-pointer rounded-2xl border-2 p-4 text-left transition focus-within:ring-2 focus-within:ring-primary-400',
                settings.fees.mode === 'flat'
                  ? 'border-primary-500 bg-primary-50/50 shadow-md dark:border-primary-500 dark:bg-primary-950/20'
                  : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900'
              ]"
            >
              <input
                v-model="settings.fees.mode"
                type="radio"
                name="fee-mode"
                value="flat"
                class="sr-only"
              >
              <span class="text-sm font-bold text-slate-900 dark:text-white">Flat fee</span>
              <span class="mt-2 block text-xs font-medium text-slate-500">
                Fixed amount per transaction.
              </span>
              <span class="mt-4 flex items-center gap-2">
                <span class="text-sm font-bold text-slate-600">$</span>
                <input
                  v-model="settings.fees.flat"
                  type="text"
                  inputmode="decimal"
                  aria-label="Flat fee amount"
                  :class="['w-24 rounded-xl border bg-white px-3 py-2 text-sm font-bold dark:bg-slate-800', errors.fees.flat ? 'border-red-400' : 'border-slate-200 dark:border-slate-700']"
                  @focus="settings.fees.mode = 'flat'"
                >
              </span>
              <span
                v-if="errors.fees.flat"
                class="mt-1 block text-xs font-semibold text-red-600"
                role="alert"
              >{{ errors.fees.flat }}</span>
            </label>
          </div>

          <div class="mt-5 rounded-2xl border border-slate-100 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-800/30">
            <p :class="labelClass">
              Fee preview
            </p>
            <div class="mt-3 flex flex-wrap items-end gap-x-6 gap-y-3">
              <div>
                <label
                  for="sample-price"
                  class="text-xs font-semibold text-slate-500"
                >Sample ticket price ($)</label>
                <input
                  id="sample-price"
                  v-model="sampleTicketPrice"
                  type="text"
                  inputmode="decimal"
                  :class="[smallInputClass, 'w-32']"
                >
              </div>
              <template v-if="feePreview">
                <div>
                  <p class="text-xs font-semibold text-slate-500">
                    Platform fee
                  </p>
                  <p class="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                    {{ money(feePreview.fee) }}
                  </p>
                </div>
                <div>
                  <p class="text-xs font-semibold text-slate-500">
                    Organiser receives
                  </p>
                  <p class="mt-1 text-lg font-bold text-emerald-700 dark:text-emerald-400">
                    {{ money(feePreview.net) }}
                  </p>
                </div>
              </template>
              <p
                v-else
                class="text-xs font-semibold text-slate-400"
              >
                Enter a valid price and fee to see the result.
              </p>
            </div>
          </div>
        </section>

        <!-- Trials -->
        <section
          v-show="activeSection === 'trials'"
          id="settings-trials"
          role="tabpanel"
          :class="cardClass"
        >
          <h2 class="text-lg font-bold text-slate-900 dark:text-white">
            Free trials
          </h2>
          <p class="mt-1 text-sm font-medium text-slate-500 dark:text-slate-400">
            Default is a 90-day trial. Duration, eligibility, and reminders stay configurable.
          </p>

          <p
            class="mt-4 rounded-xl border border-primary-100 bg-primary-50/50 px-4 py-3 text-sm font-semibold text-primary-900 dark:border-primary-900/50 dark:bg-primary-950/20 dark:text-primary-200"
            role="status"
          >
            {{ trialSummary }}
          </p>

          <div class="mt-4 grid gap-3 sm:grid-cols-2">
            <AdminSettingToggle
              v-model="settings.trial.enabled"
              label="Enable free trials"
              description="Turn off to stop granting new trials."
            />
            <AdminSettingToggle
              v-model="settings.trial.auto_activate"
              :disabled="!settings.trial.enabled"
              label="Activate on registration"
              description="Start a trial as soon as an organiser registers."
            />
          </div>

          <fieldset
            :disabled="!settings.trial.enabled"
            :class="['mt-5 grid gap-4 sm:grid-cols-2', settings.trial.enabled ? '' : 'opacity-60']"
          >
            <div>
              <label
                for="trial-duration"
                :class="labelClass"
              >Duration</label>
              <input
                id="trial-duration"
                v-model.number="settings.trial.duration_value"
                :class="[smallInputClass, errors.trials.duration_value ? 'border-red-400' : '']"
                type="number"
                min="1"
                max="3650"
              >
              <p
                v-if="errors.trials.duration_value"
                class="mt-1 text-xs font-semibold text-red-600"
                role="alert"
              >
                {{ errors.trials.duration_value }}
              </p>
            </div>
            <AppSingleSelect
              v-model="settings.trial.duration_unit"
              label="Unit"
              :options="trialUnitOptions"
              :show-selected-chip="false"
            />

            <div class="sm:col-span-2">
              <p :class="labelClass">
                Eligible packages
              </p>
              <div
                v-if="planChoices.length"
                class="mt-2 flex flex-wrap gap-2"
                role="group"
                aria-label="Eligible packages"
              >
                <button
                  v-for="plan in planChoices"
                  :key="plan.slug"
                  type="button"
                  :aria-pressed="settings.trial.eligible_plan_slugs.includes(plan.slug)"
                  :class="[
                    'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-bold transition',
                    settings.trial.eligible_plan_slugs.includes(plan.slug)
                      ? 'border-primary-500 bg-primary-50 text-primary-700 dark:bg-primary-950/30 dark:text-primary-300'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                  ]"
                  @click="togglePlan(plan.slug)"
                >
                  <AppLucideIcon
                    v-if="settings.trial.eligible_plan_slugs.includes(plan.slug)"
                    name="i-lucide-check"
                    class="h-3 w-3"
                  />
                  {{ plan.name }}
                </button>
              </div>
              <input
                v-else
                v-model.lazy="eligibleText"
                :class="smallInputClass"
                placeholder="starter, pro"
                aria-label="Eligible package slugs, comma separated"
              >
              <p
                v-if="errors.trials.eligible_plan_slugs"
                class="mt-1 text-xs font-semibold text-red-600"
                role="alert"
              >
                {{ errors.trials.eligible_plan_slugs }}
              </p>
              <p
                v-else
                class="mt-1 text-xs font-medium text-slate-400"
              >
                {{ planChoices.length ? 'Choose which packages organisers can trial.' : 'Package list unavailable. Enter slugs separated by commas.' }}
              </p>
            </div>

            <div class="sm:col-span-2">
              <label
                for="trial-reminders"
                :class="labelClass"
              >Reminder days before expiry</label>
              <input
                id="trial-reminders"
                v-model="settings.trial.notify_days_before"
                :class="[smallInputClass, errors.trials.notify_days_before ? 'border-red-400' : '']"
                placeholder="14, 7, 3"
              >
              <p
                v-if="errors.trials.notify_days_before"
                class="mt-1 text-xs font-semibold text-red-600"
                role="alert"
              >
                {{ errors.trials.notify_days_before }}
              </p>
            </div>

            <AdminSettingToggle
              v-model="settings.trial.one_trial_per_organizer"
              label="One trial per organiser"
            />
            <AdminSettingToggle
              v-model="settings.trial.one_trial_per_organization"
              label="One trial per organisation"
            />

            <AppSingleSelect
              v-model="settings.trial.expire_policy"
              label="When the trial ends"
              :options="trialExpireOptions"
              :show-selected-chip="false"
            />
            <div v-if="settings.trial.expire_policy === 'downgrade_to_default'">
              <AppSingleSelect
                v-if="fallbackPlanOptions.length"
                v-model="settings.trial.fallback_plan_slug"
                label="Fallback package"
                :options="fallbackPlanOptions"
                :show-selected-chip="false"
                :error="errors.trials.fallback_plan_slug"
              />
              <template v-else>
                <label
                  for="trial-fallback"
                  :class="labelClass"
                >Fallback package slug</label>
                <input
                  id="trial-fallback"
                  v-model="settings.trial.fallback_plan_slug"
                  :class="[smallInputClass, errors.trials.fallback_plan_slug ? 'border-red-400' : '']"
                >
                <p
                  v-if="errors.trials.fallback_plan_slug"
                  class="mt-1 text-xs font-semibold text-red-600"
                  role="alert"
                >
                  {{ errors.trials.fallback_plan_slug }}
                </p>
              </template>
            </div>
          </fieldset>
        </section>

        <!-- Verification -->
        <section
          v-show="activeSection === 'verification'"
          id="settings-verification"
          role="tabpanel"
          :class="cardClass"
        >
          <AdminVerificationPanel
            v-model="settings.verification"
            :errors="errors.verification"
          />
        </section>

        <!-- Categories -->
        <section
          v-show="activeSection === 'categories'"
          id="settings-categories"
          role="tabpanel"
          :class="cardClass"
        >
          <div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 class="text-lg font-bold text-slate-900 dark:text-white">
                Event categories
              </h2>
              <p class="mt-1 text-sm font-medium text-slate-500 dark:text-slate-400">
                Categories, session types, locations, and other catalogs live in Master Data.
                Changes here apply immediately and do not need “Save changes”.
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
                aria-label="New category name"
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
                      :aria-label="`Name of ${c.name}`"
                      class="w-full min-w-[8rem] rounded-lg border border-transparent bg-transparent py-1 text-sm font-bold text-slate-900 focus:border-primary-500 focus:ring-1 focus:ring-primary-500 dark:text-white"
                      @blur="persistCategory(c)"
                    >
                  </td>
                  <td class="px-4 py-3">
                    <input
                      v-model="c.slug"
                      type="text"
                      :aria-label="`Slug of ${c.name}`"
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

        <!-- Email templates -->
        <section
          v-show="activeSection === 'email'"
          id="settings-email"
          role="tabpanel"
          :class="cardClass"
        >
          <AdminEmailTemplatesPanel
            v-model="emailTemplates"
            :saved="savedTemplates"
            :errors="errors.email"
          />
        </section>
      </div>
    </div>

    <div
      class="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200/90 bg-white/95 px-3 py-2 backdrop-blur-md transition-[left] duration-300 dark:border-slate-800 dark:bg-slate-900/95"
      :class="fixedLeftClass"
    >
      <div class="mx-auto flex max-w-6xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between lg:max-w-none lg:px-5">
        <p
          class="min-w-0 truncate text-xs font-semibold"
          :class="hasChanges ? 'text-amber-700 dark:text-amber-400' : 'text-slate-500 dark:text-slate-400'"
          role="status"
        >
          <template v-if="hasChanges">
            Unsaved changes in {{ dirtySummary }}
          </template>
          <template v-else>
            All changes saved · Last edited {{ lastEditedLabel() }}
          </template>
        </p>
        <div class="flex flex-wrap items-center gap-3">
          <button
            type="button"
            class="text-sm font-bold text-slate-600 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-400 dark:hover:text-white"
            :disabled="!hasChanges || adminStore.settingsSaving"
            @click="discardChanges"
          >
            Discard changes
          </button>
          <button
            type="button"
            class="inline-flex items-center gap-2 rounded-xl bg-primary-500 px-6 py-2.5 text-sm font-bold text-white shadow-md shadow-primary-500/25 transition hover:bg-primary-600 disabled:cursor-not-allowed disabled:opacity-50"
            :disabled="!hasChanges || adminStore.settingsSaving || initialLoading || loadFailed"
            :title="'Save changes (Ctrl/⌘ + S)'"
            @click="saveSettings"
          >
            <AppLucideIcon
              v-if="adminStore.settingsSaving"
              name="i-lucide-loader-2"
              class="h-4 w-4 animate-spin"
            />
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
      :cancel-text="options?.cancelText"
      :variant="options?.variant"
      @update:open="handleCancel"
      @confirm="handleConfirm"
      @cancel="handleCancel"
    />
  </div>
</template>
