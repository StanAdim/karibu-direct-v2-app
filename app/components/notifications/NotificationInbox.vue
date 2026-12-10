<script setup lang="ts">
import type { InboxNotification, NotificationPreferences } from '~/types/notification'
import { NOTIFICATION_CATEGORIES } from '~/types/notification'
import AppModal from '~/components/common/AppModal.vue'

type ChannelKey = 'in_app' | 'email' | 'sms' | 'push' | 'whatsapp'
type ConsentKey = 'consent_email' | 'consent_sms' | 'consent_push' | 'consent_whatsapp'

interface ChannelOption {
  key: ChannelKey
  consent?: ConsentKey
  label: string
  description: string
  icon: string
}

interface NotificationGroup {
  label: string
  items: InboxNotification[]
}

const props = withDefaults(defineProps<{
  preferencesDialog?: boolean
}>(), {
  preferencesDialog: false
})

const route = useRoute()
const center = useNotificationCenterStore()

const CHANNELS: ChannelOption[] = [
  { key: 'in_app', label: 'In-app', description: 'Notifications inside your dashboard.', icon: 'i-lucide-bell' },
  { key: 'email', consent: 'consent_email', label: 'Email', description: 'Receipts, tickets and event updates.', icon: 'i-lucide-mail' },
  { key: 'sms', consent: 'consent_sms', label: 'SMS', description: 'Time-sensitive alerts by text message.', icon: 'i-lucide-phone' },
  { key: 'push', consent: 'consent_push', label: 'Push', description: 'Alerts on your device or browser.', icon: 'i-lucide-monitor-smartphone' },
  { key: 'whatsapp', consent: 'consent_whatsapp', label: 'WhatsApp', description: 'Updates through WhatsApp messages.', icon: 'i-lucide-megaphone' }
]

const CATEGORY_ICONS: Record<string, string> = {
  registration: 'i-lucide-user-plus',
  approval: 'i-lucide-badge-check',
  payment: 'i-lucide-credit-card',
  ticket: 'i-lucide-ticket',
  schedule: 'i-lucide-calendar-days',
  reminder: 'i-lucide-clock',
  checkpoint: 'i-lucide-map-pin',
  attendance: 'i-lucide-user-check',
  cancellation: 'i-lucide-calendar-x',
  announcement: 'i-lucide-megaphone',
  marketing: 'i-lucide-star'
}

const CATEGORY_TONES: Record<string, string> = {
  registration: 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
  approval: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  payment: 'bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300',
  ticket: 'bg-primary-500/10 text-primary-700 dark:text-primary-300',
  schedule: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300',
  reminder: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  checkpoint: 'bg-teal-100 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300',
  attendance: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  cancellation: 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
  announcement: 'bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-500/15 dark:text-fuchsia-300',
  marketing: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
}

const tab = ref<'inbox' | 'preferences'>('inbox')
const preferencesOpen = ref(false)
const query = ref('')
const category = ref('')
const categoryModel = computed({
  get: () => category.value,
  set: (value: string | null) => {
    category.value = value ?? ''
  }
})
const unreadOnly = ref(false)
const saving = ref(false)
const loadingMore = ref(false)
const form = ref<NotificationPreferences | null>(null)
const now = ref(Date.now())

const eventId = computed(() => {
  const value = route.query.event_id
  return typeof value === 'string' ? value : ''
})

const categoryOptions = computed(() => [
  { label: 'All categories', value: '' },
  ...NOTIFICATION_CATEGORIES.map(name => ({ label: titleCase(name), value: name }))
])

const hasActiveFilters = computed(() =>
  Boolean(query.value.trim() || category.value || unreadOnly.value)
)

const timezoneOptions = computed<string[]>(() => {
  try {
    const intl = Intl as unknown as { supportedValuesOf?: (key: string) => string[] }
    return intl.supportedValuesOf?.('timeZone') ?? []
  }
  catch {
    return []
  }
})

const groups = computed<NotificationGroup[]>(() => {
  const buckets = new Map<string, InboxNotification[]>()
  for (const item of center.items) {
    const label = groupLabel(item.created_at)
    const list = buckets.get(label)
    if (list) list.push(item)
    else buckets.set(label, [item])
  }
  return Array.from(buckets, ([label, items]) => ({ label, items }))
})

function titleCase(value: string) {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : value
}

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

function groupLabel(iso: string) {
  const created = new Date(iso)
  if (Number.isNaN(created.getTime())) return 'Earlier'
  const today = startOfDay(new Date(now.value))
  const day = startOfDay(created)
  const diffDays = Math.round((today - day) / 86_400_000)
  if (diffDays <= 0) return 'Today'
  if (diffDays === 1) return 'Yesterday'
  if (diffDays < 7) return 'This week'
  return 'Earlier'
}

function relativeTime(iso: string) {
  const created = new Date(iso).getTime()
  if (Number.isNaN(created)) return ''
  const seconds = Math.round((created - now.value) / 1000)
  const abs = Math.abs(seconds)
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
  if (abs < 60) return 'Just now'
  if (abs < 3600) return rtf.format(Math.round(seconds / 60), 'minute')
  if (abs < 86_400) return rtf.format(Math.round(seconds / 3600), 'hour')
  if (abs < 604_800) return rtf.format(Math.round(seconds / 86_400), 'day')
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function absoluteTime(iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })
}

function categoryIcon(name: string) {
  return CATEGORY_ICONS[name] ?? 'i-lucide-bell'
}

function categoryTone(name: string) {
  return CATEGORY_TONES[name] ?? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
}

function priorityClass(priority: string) {
  if (priority === 'urgent') return 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
  if (priority === 'high') return 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200'
  return 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
}

function filters(page = 1): Record<string, string | number | boolean> {
  const params: Record<string, string | number | boolean> = { page, size: 20 }
  if (query.value.trim()) params.q = query.value.trim()
  if (category.value) params.category = category.value
  if (unreadOnly.value) params.unread = true
  if (eventId.value) params.event_id = eventId.value
  return params
}

async function load(page = 1, append = false) {
  await center.fetchInbox(filters(page), append)
}

async function loadMore() {
  loadingMore.value = true
  try {
    await load(center.page + 1, true)
  }
  finally {
    loadingMore.value = false
  }
}

function resetFilters() {
  query.value = ''
  category.value = ''
  unreadOnly.value = false
}

function clonePreferences(): NotificationPreferences | null {
  if (!center.preferences) return null
  return { ...center.preferences, categories: { ...center.preferences.categories } }
}

async function loadPreferences() {
  await center.fetchPreferences()
  form.value = clonePreferences()
}

function openPreferences() {
  form.value = clonePreferences()
  preferencesOpen.value = true
}

const preferenceShell = computed(() => props.preferencesDialog ? AppModal : 'div')

const preferenceShellProps = computed(() => {
  if (!props.preferencesDialog) {
    return { class: tab.value === 'preferences' ? '' : 'hidden' }
  }
  return {
    modelValue: preferencesOpen.value,
    maxWidth: 'lg' as const,
    'onUpdate:modelValue': (value: boolean) => {
      preferencesOpen.value = value
    }
  }
})

let clock: ReturnType<typeof setInterval> | null = null
let searchTimer: ReturnType<typeof setTimeout> | null = null

onMounted(() => {
  void load()
  void loadPreferences()
  clock = setInterval(() => {
    now.value = Date.now()
  }, 60_000)
})

onBeforeUnmount(() => {
  if (clock) clearInterval(clock)
  if (searchTimer) clearTimeout(searchTimer)
})

watch(eventId, () => {
  void load()
})

watch([category, unreadOnly], () => {
  void load()
})

watch(query, () => {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    void load()
  }, 350)
})

function onOpen(item: InboxNotification) {
  if (!item.read_at) void center.markRead(item.id).catch(() => {})
}

async function save() {
  if (!form.value) return
  saving.value = true
  try {
    await center.savePreferences({
      ...form.value,
      quiet_start: form.value.quiet_start || null,
      quiet_end: form.value.quiet_end || null
    })
    if (props.preferencesDialog) preferencesOpen.value = false
  }
  finally {
    saving.value = false
  }
}

const inputClass = 'w-full rounded-xl border-0 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm ring-1 ring-slate-200 outline-none transition focus:ring-2 focus:ring-primary-500/40 dark:bg-slate-900 dark:text-white dark:ring-slate-700'
</script>

<template>
  <section class="mx-auto w-full max-w-4xl space-y-5">
    <!-- Header -->
    <header class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div class="flex items-center gap-3">
        <span class="relative inline-flex size-11 items-center justify-center rounded-2xl bg-primary-500/10 text-primary-600 dark:text-primary-300">
          <AppLucideIcon
            name="i-lucide-bell"
            :size="20"
          />
          <span
            v-if="center.unread > 0"
            class="absolute -right-1 -top-1 min-w-5 rounded-full bg-rose-500 px-1.5 text-center text-[10px] font-bold leading-5 text-white ring-2 ring-white dark:ring-slate-950"
          >
            {{ center.unread > 99 ? '99+' : center.unread }}
          </span>
        </span>
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Notifications
          </h1>
          <p class="mt-0.5 flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
            <span>
              {{ center.unread > 0 ? `${center.unread} unread` : 'You\'re all caught up' }}
            </span>
            <span
              v-if="center.connected"
              class="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
            >
              <span class="relative flex size-1.5">
                <span class="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-60" />
                <span class="relative inline-flex size-1.5 rounded-full bg-emerald-500" />
              </span>
              Live
            </span>
          </p>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <button
          type="button"
          class="inline-flex items-center gap-2 rounded-xl bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-700 dark:hover:bg-slate-800"
          :disabled="center.unread === 0"
          @click="center.markAllRead()"
        >
          <AppLucideIcon
            name="i-lucide-check"
            :size="14"
          />
          Mark all read
        </button>

        <template v-if="!preferencesDialog">
          <div
            class="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800"
            role="tablist"
          >
            <button
              type="button"
              role="tab"
              :aria-selected="tab === 'inbox'"
              class="rounded-lg px-3 py-1.5 text-sm font-semibold transition"
              :class="tab === 'inbox' ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white' : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'"
              @click="tab = 'inbox'"
            >
              Inbox
            </button>
            <button
              type="button"
              role="tab"
              :aria-selected="tab === 'preferences'"
              class="rounded-lg px-3 py-1.5 text-sm font-semibold transition"
              :class="tab === 'preferences' ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white' : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'"
              @click="tab = 'preferences'"
            >
              Preferences
            </button>
          </div>
        </template>
        <button
          v-else
          type="button"
          class="inline-flex items-center gap-2 rounded-xl bg-primary-500 px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-600"
          @click="openPreferences"
        >
          <AppLucideIcon
            name="i-lucide-sliders-horizontal"
            :size="14"
          />
          Preferences
        </button>
      </div>
    </header>

    <!-- Inbox -->
    <div
      v-if="preferencesDialog || tab === 'inbox'"
      class="space-y-4"
    >
      <!-- Filters -->
      <div class="flex flex-col gap-2 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800 md:flex-row md:items-center">
        <div class="relative flex-1">
          <AppLucideIcon
            name="i-lucide-search"
            :size="14"
            class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            v-model="query"
            type="search"
            aria-label="Search notifications"
            placeholder="Search notifications"
            class="w-full rounded-xl border-0 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 outline-none ring-1 ring-transparent transition placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-primary-500/40 dark:bg-slate-800 dark:text-white dark:focus:bg-slate-800"
            @keydown.enter.prevent="load()"
          >
        </div>
        <AppSingleSelect
          v-model="categoryModel"
          class="md:min-w-[12rem]"
          hide-label
          label="Category"
          placeholder="All categories"
          :options="categoryOptions"
          :show-selected-chip="false"
        />
        <div
          class="inline-flex shrink-0 rounded-xl bg-slate-100 p-1 dark:bg-slate-800"
          role="group"
          aria-label="Read status"
        >
          <button
            type="button"
            class="rounded-lg px-3 py-1.5 text-sm font-semibold transition"
            :class="!unreadOnly ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white' : 'text-slate-600 dark:text-slate-300'"
            :aria-pressed="!unreadOnly"
            @click="unreadOnly = false"
          >
            All
          </button>
          <button
            type="button"
            class="rounded-lg px-3 py-1.5 text-sm font-semibold transition"
            :class="unreadOnly ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white' : 'text-slate-600 dark:text-slate-300'"
            :aria-pressed="unreadOnly"
            @click="unreadOnly = true"
          >
            Unread
          </button>
        </div>
      </div>

      <!-- Loading skeleton -->
      <ul
        v-if="center.loading && !center.items.length"
        class="space-y-2"
        aria-busy="true"
        aria-label="Loading notifications"
      >
        <li
          v-for="n in 4"
          :key="n"
          class="flex animate-pulse gap-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800"
        >
          <span class="size-10 shrink-0 rounded-xl bg-slate-200 dark:bg-slate-800" />
          <span class="flex-1 space-y-2.5">
            <span class="block h-3 w-1/3 rounded bg-slate-200 dark:bg-slate-800" />
            <span class="block h-3 w-3/4 rounded bg-slate-100 dark:bg-slate-800/70" />
            <span class="block h-3 w-1/2 rounded bg-slate-100 dark:bg-slate-800/70" />
          </span>
        </li>
      </ul>

      <!-- Error -->
      <div
        v-else-if="center.error"
        role="alert"
        class="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200"
      >
        <AppLucideIcon
          name="i-lucide-alert-triangle"
          :size="16"
          class="mt-0.5"
        />
        <div class="flex-1">
          <p class="font-semibold">
            We couldn't load your notifications
          </p>
          <p class="mt-0.5 opacity-90">
            {{ center.error }}
          </p>
        </div>
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 shadow-sm ring-1 ring-rose-200 transition hover:bg-rose-50 dark:bg-slate-900 dark:text-rose-300 dark:ring-rose-500/30"
          @click="load()"
        >
          <AppLucideIcon
            name="i-lucide-refresh-cw"
            :size="12"
          />
          Try again
        </button>
      </div>

      <!-- Empty -->
      <div
        v-else-if="!center.items.length"
        class="flex flex-col items-center rounded-2xl bg-white px-6 py-14 text-center shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800"
      >
        <span class="inline-flex size-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800">
          <AppLucideIcon
            :name="hasActiveFilters ? 'i-lucide-search' : 'i-lucide-inbox'"
            :size="24"
          />
        </span>
        <h2 class="mt-4 text-base font-bold text-slate-900 dark:text-white">
          {{ hasActiveFilters ? 'No matching notifications' : 'No notifications yet' }}
        </h2>
        <p class="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
          {{ hasActiveFilters
            ? 'Try a different search term or clear your filters to see everything.'
            : 'Updates about your tickets, payments and events will appear here.' }}
        </p>
        <button
          v-if="hasActiveFilters"
          type="button"
          class="mt-4 rounded-xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          @click="resetFilters"
        >
          Clear filters
        </button>
      </div>

      <!-- List -->
      <div
        v-else
        class="space-y-5"
      >
        <section
          v-for="group in groups"
          :key="group.label"
          class="space-y-2"
        >
          <h2 class="px-1 text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            {{ group.label }}
          </h2>
          <ul class="space-y-2">
            <li
              v-for="item in group.items"
              :key="item.id"
              class="group relative flex gap-4 rounded-2xl p-4 shadow-sm ring-1 transition hover:shadow-md"
              :class="item.read_at
                ? 'bg-white ring-slate-200 dark:bg-slate-900 dark:ring-slate-800'
                : 'bg-primary-50/40 ring-primary-200 dark:bg-primary-500/5 dark:ring-primary-500/30'"
            >
              <span
                class="inline-flex size-10 shrink-0 items-center justify-center rounded-xl"
                :class="categoryTone(item.category)"
              >
                <AppLucideIcon
                  :name="categoryIcon(item.category)"
                  :size="16"
                />
              </span>

              <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span
                    v-if="!item.read_at"
                    class="size-2 shrink-0 rounded-full bg-primary-500"
                    title="Unread"
                  />
                  <span class="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    {{ titleCase(item.category) }}
                  </span>
                  <span
                    v-if="item.priority === 'urgent' || item.priority === 'high'"
                    class="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide"
                    :class="priorityClass(item.priority)"
                  >
                    {{ item.priority }}
                  </span>
                  <span class="text-slate-300 dark:text-slate-600">•</span>
                  <time
                    class="text-xs text-slate-500 dark:text-slate-400"
                    :datetime="item.created_at"
                    :title="absoluteTime(item.created_at)"
                  >
                    {{ relativeTime(item.created_at) }}
                  </time>
                </div>

                <h3
                  class="mt-1 text-[15px] text-slate-900 dark:text-white"
                  :class="item.read_at ? 'font-semibold' : 'font-bold'"
                >
                  {{ item.title }}
                </h3>
                <p class="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {{ item.body }}
                </p>

                <NuxtLink
                  v-if="item.action_url"
                  :to="item.action_url"
                  class="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary-600 hover:text-primary-700 dark:text-primary-400 dark:hover:text-primary-300"
                  @click="onOpen(item)"
                >
                  View details
                  <AppLucideIcon
                    name="i-lucide-arrow-right"
                    :size="12"
                  />
                </NuxtLink>
              </div>

              <div class="flex shrink-0 items-start gap-1">
                <button
                  v-if="!item.read_at"
                  type="button"
                  class="inline-flex size-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-primary-500/10 hover:text-primary-600"
                  title="Mark as read"
                  aria-label="Mark as read"
                  @click="center.markRead(item.id)"
                >
                  <AppLucideIcon
                    name="i-lucide-check"
                    :size="14"
                  />
                </button>
                <button
                  type="button"
                  class="inline-flex size-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-500/10 hover:text-rose-600"
                  title="Dismiss"
                  aria-label="Dismiss notification"
                  @click="center.dismiss(item.id)"
                >
                  <AppLucideIcon
                    name="i-lucide-x"
                    :size="14"
                  />
                </button>
              </div>
            </li>
          </ul>
        </section>

        <button
          v-if="center.hasNext"
          type="button"
          class="flex w-full items-center justify-center gap-2 rounded-xl bg-white py-2.5 text-sm font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200 transition hover:bg-slate-50 disabled:opacity-60 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-700 dark:hover:bg-slate-800"
          :disabled="loadingMore"
          @click="loadMore"
        >
          <AppLucideIcon
            v-if="loadingMore"
            name="i-lucide-loader-2"
            :size="14"
            spin
          />
          {{ loadingMore ? 'Loading…' : 'Load more' }}
        </button>
      </div>
    </div>

    <!-- Preferences -->
    <component
      :is="preferenceShell"
      v-bind="preferenceShellProps"
    >
      <form
        v-if="form"
        class="space-y-6"
        :class="preferencesDialog ? '' : 'rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800 sm:p-6'"
        @submit.prevent="save"
      >
        <div>
          <h2 class="pr-8 text-lg font-bold text-slate-900 dark:text-white">
            Notification preferences
          </h2>
          <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Choose how and when you'd like to hear from us.
          </p>
        </div>

        <!-- Channels -->
        <fieldset class="space-y-3">
          <legend class="text-sm font-bold text-slate-900 dark:text-white">
            Delivery channels
          </legend>
          <ul class="divide-y divide-slate-100 overflow-hidden rounded-xl ring-1 ring-slate-200 dark:divide-slate-800 dark:ring-slate-800">
            <li
              v-for="channel in CHANNELS"
              :key="channel.key"
              class="space-y-2 px-4 py-3"
            >
              <div class="flex items-center justify-between gap-3">
                <div class="flex min-w-0 items-center gap-3">
                  <span class="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    <AppLucideIcon
                      :name="channel.icon"
                      :size="14"
                    />
                  </span>
                  <div class="min-w-0">
                    <p class="text-sm font-semibold text-slate-900 dark:text-white">
                      {{ channel.label }}
                    </p>
                    <p class="text-xs text-slate-500 dark:text-slate-400">
                      {{ channel.description }}
                    </p>
                  </div>
                </div>
                <USwitch
                  v-model="form[channel.key]"
                  :aria-label="`${channel.label} notifications`"
                />
              </div>
              <label
                v-if="channel.consent && form[channel.key]"
                class="ml-12 flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300"
              >
                <AppCheckbox v-model="form[channel.consent]" />
                I consent to receive {{ channel.label }} messages
              </label>
            </li>
          </ul>
        </fieldset>

        <!-- Categories -->
        <fieldset class="space-y-3">
          <legend class="text-sm font-bold text-slate-900 dark:text-white">
            Topics
          </legend>
          <div class="grid gap-2 sm:grid-cols-2">
            <label
              v-for="name in NOTIFICATION_CATEGORIES"
              :key="name"
              class="flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2.5 ring-1 ring-slate-200 transition hover:bg-slate-50 dark:ring-slate-800 dark:hover:bg-slate-800/60"
            >
              <span class="flex items-center gap-2.5 text-sm font-medium text-slate-800 dark:text-slate-100">
                <span
                  class="inline-flex size-7 items-center justify-center rounded-lg"
                  :class="categoryTone(name)"
                >
                  <AppLucideIcon
                    :name="categoryIcon(name)"
                    :size="12"
                  />
                </span>
                {{ titleCase(name) }}
              </span>
              <USwitch
                v-model="form.categories[name]"
                :aria-label="`${titleCase(name)} notifications`"
              />
            </label>
          </div>
        </fieldset>

        <!-- Quiet hours -->
        <fieldset class="space-y-3">
          <legend class="text-sm font-bold text-slate-900 dark:text-white">
            Quiet hours
          </legend>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            Non-urgent notifications are held during this window, based on your timezone.
          </p>
          <div class="grid gap-3 sm:grid-cols-3">
            <label class="text-sm">
              <span class="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Timezone</span>
              <input
                v-model="form.timezone"
                list="notification-timezones"
                placeholder="e.g. Africa/Dar_es_Salaam"
                :class="inputClass"
              >
              <datalist id="notification-timezones">
                <option
                  v-for="zone in timezoneOptions"
                  :key="zone"
                  :value="zone"
                />
              </datalist>
            </label>
            <label class="text-sm">
              <span class="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">From</span>
              <input
                v-model="form.quiet_start"
                type="time"
                :class="inputClass"
              >
            </label>
            <label class="text-sm">
              <span class="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Until</span>
              <input
                v-model="form.quiet_end"
                type="time"
                :class="inputClass"
              >
            </label>
          </div>
        </fieldset>

        <div class="flex items-center justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
          <button
            v-if="preferencesDialog"
            type="button"
            class="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            @click="preferencesOpen = false"
          >
            Cancel
          </button>
          <button
            type="submit"
            class="inline-flex items-center gap-2 rounded-xl bg-primary-500 px-5 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-primary-600 disabled:opacity-60"
            :disabled="saving"
          >
            <AppLucideIcon
              v-if="saving"
              name="i-lucide-loader-2"
              :size="14"
              spin
            />
            {{ saving ? 'Saving…' : 'Save preferences' }}
          </button>
        </div>
      </form>
      <p
        v-else-if="preferencesDialog || tab === 'preferences'"
        class="rounded-2xl bg-white px-4 py-10 text-center text-sm text-slate-500 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800"
      >
        {{ center.preferencesLoading ? 'Loading preferences…' : 'Preferences are not available yet.' }}
      </p>
    </component>
  </section>
</template>
