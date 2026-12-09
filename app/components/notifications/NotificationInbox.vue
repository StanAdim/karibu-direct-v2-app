<script setup lang="ts">
import type { NotificationPreferences } from '~/types/notification'
import { NOTIFICATION_CATEGORIES } from '~/types/notification'
import AppModal from '~/components/common/AppModal.vue'

const props = withDefaults(defineProps<{
  preferencesDialog?: boolean
}>(), {
  preferencesDialog: false
})

const route = useRoute()
const center = useNotificationCenterStore()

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
const form = ref<NotificationPreferences | null>(null)

const eventId = computed(() => {
  const value = route.query.event_id
  return typeof value === 'string' ? value : ''
})

const categoryOptions = computed(() => [
  { label: 'All categories', value: '' },
  ...NOTIFICATION_CATEGORIES.map(name => ({ label: name, value: name }))
])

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

onMounted(() => {
  void load()
  void loadPreferences()
})

watch(eventId, () => {
  void load()
})

watch([category, unreadOnly], () => {
  void load()
})

function priorityClass(priority: string) {
  if (priority === 'urgent') return 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
  if (priority === 'high') return 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200'
  if (priority === 'low') return 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
  return 'bg-primary-500/10 text-primary-700 dark:text-primary-300'
}

async function save() {
  if (!form.value) return
  saving.value = true
  try {
    await center.savePreferences(form.value)
    if (props.preferencesDialog) preferencesOpen.value = false
  }
  finally {
    saving.value = false
  }
}
</script>

<template>
  <section class="space-y-4">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold text-slate-900 dark:text-white">
          Notifications
        </h1>
        <p class="mt-1 text-sm text-slate-500">
          {{ center.unread }} unread
          <span v-if="center.connected"> · live</span>
        </p>
      </div>
      <div class="flex gap-2">
        <template v-if="!preferencesDialog">
          <button
            type="button"
            class="rounded-xl px-3 py-2 text-sm font-semibold"
            :class="tab === 'inbox' ? 'bg-primary-500 text-white' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'"
            @click="tab = 'inbox'"
          >
            Inbox
          </button>
          <button
            type="button"
            class="rounded-xl px-3 py-2 text-sm font-semibold"
            :class="tab === 'preferences' ? 'bg-primary-500 text-white' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'"
            @click="tab = 'preferences'"
          >
            Preferences
          </button>
        </template>
        <button
          v-else
          type="button"
          class="rounded-xl bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
          @click="openPreferences"
        >
          Preferences
        </button>
      </div>
    </div>

    <div
      v-if="preferencesDialog || tab === 'inbox'"
      class="space-y-3"
    >
      <div class="flex flex-col gap-2 sm:flex-row">
        <input
          v-model="query"
          type="search"
          placeholder="Search notifications"
          class="w-full rounded-xl border-0 bg-white px-3 py-2 text-sm shadow-sm ring-1 ring-slate-200 outline-none focus:ring-2 focus:ring-primary-500/30 dark:bg-slate-900 dark:ring-slate-700"
          @keydown.enter.prevent="load()"
        >
        <AppSingleSelect
          v-model="categoryModel"
          class="min-w-[12rem]"
          hide-label
          label="Category"
          placeholder="All categories"
          :options="categoryOptions"
          :show-selected-chip="false"
        />
        <label class="inline-flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-700">
          <UCheckbox v-model="unreadOnly" />
          Unread
        </label>
        <button
          type="button"
          class="rounded-xl px-3 py-2 text-sm font-semibold text-primary-600"
          @click="center.markAllRead()"
        >
          Mark all read
        </button>
      </div>

      <p
        v-if="center.loading && !center.items.length"
        class="rounded-2xl bg-white px-4 py-10 text-center text-sm text-slate-500 dark:bg-slate-900"
      >
        Loading notifications…
      </p>
      <div
        v-else-if="center.error"
        class="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-6 text-sm text-rose-700"
      >
        <p>{{ center.error }}</p>
        <button
          type="button"
          class="mt-3 font-semibold underline"
          @click="load()"
        >
          Try again
        </button>
      </div>
      <p
        v-else-if="!center.items.length"
        class="rounded-2xl bg-white px-4 py-10 text-center text-sm text-slate-500 dark:bg-slate-900"
      >
        No notifications match this view.
      </p>
      <ul
        v-else
        class="space-y-2"
      >
        <li
          v-for="item in center.items"
          :key="item.id"
          class="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800"
          :class="item.read_at ? 'opacity-80' : ''"
        >
          <div class="flex flex-wrap items-start justify-between gap-2">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <span
                  class="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase"
                  :class="priorityClass(item.priority)"
                >
                  {{ item.priority }}
                </span>
                <span class="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  {{ item.category }}
                </span>
              </div>
              <h2 class="mt-2 text-base font-bold text-slate-900 dark:text-white">
                {{ item.title }}
              </h2>
              <p class="mt-1 text-sm text-slate-600 dark:text-slate-300">
                {{ item.body }}
              </p>
            </div>
            <div class="flex gap-2">
              <button
                v-if="!item.read_at"
                type="button"
                class="text-xs font-semibold text-primary-600"
                @click="center.markRead(item.id)"
              >
                Mark read
              </button>
              <button
                type="button"
                class="text-xs font-semibold text-slate-500"
                @click="center.dismiss(item.id)"
              >
                Dismiss
              </button>
            </div>
          </div>
          <NuxtLink
            v-if="item.action_url"
            :to="item.action_url"
            class="mt-3 inline-flex text-sm font-semibold text-primary-600"
          >
            Open
          </NuxtLink>
        </li>
      </ul>
      <button
        v-if="center.hasNext"
        type="button"
        class="w-full rounded-xl bg-slate-100 py-2 text-sm font-semibold dark:bg-slate-800"
        @click="load(center.page + 1, true)"
      >
        Load more
      </button>
    </div>

    <component
      :is="preferenceShell"
      v-bind="preferenceShellProps"
    >
    <form
      v-if="form"
      class="space-y-4"
      :class="preferencesDialog ? '' : 'rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800'"
      @submit.prevent="save"
    >
      <div v-if="preferencesDialog">
        <h2 class="pr-8 text-lg font-bold text-slate-900 dark:text-white">
          Preferences
        </h2>
        <p class="mt-1 text-sm text-slate-500">
          Choose which channels and categories can reach you.
        </p>
      </div>
      <p
        v-if="center.preferencesLoading"
        class="text-sm text-slate-500"
      >
        Loading preferences…
      </p>
      <fieldset class="space-y-2">
        <legend class="text-sm font-bold text-slate-900 dark:text-white">
          Channels
        </legend>
        <label class="flex items-center gap-2 text-sm"><UCheckbox v-model="form.in_app" /> In app</label>
        <label class="flex items-center gap-2 text-sm"><UCheckbox v-model="form.email" /> Email</label>
        <label class="flex items-center gap-2 text-sm"><UCheckbox v-model="form.sms" /> SMS</label>
        <label class="flex items-center gap-2 text-sm"><UCheckbox v-model="form.push" /> Push</label>
        <label class="flex items-center gap-2 text-sm"><UCheckbox v-model="form.whatsapp" /> WhatsApp</label>
      </fieldset>
      <fieldset class="space-y-2">
        <legend class="text-sm font-bold text-slate-900 dark:text-white">
          Consent
        </legend>
        <label class="flex items-center gap-2 text-sm"><UCheckbox v-model="form.consent_email" /> Email</label>
        <label class="flex items-center gap-2 text-sm"><UCheckbox v-model="form.consent_sms" /> SMS</label>
        <label class="flex items-center gap-2 text-sm"><UCheckbox v-model="form.consent_push" /> Push</label>
        <label class="flex items-center gap-2 text-sm"><UCheckbox v-model="form.consent_whatsapp" /> WhatsApp</label>
      </fieldset>
      <fieldset class="grid gap-2 sm:grid-cols-2">
        <legend class="col-span-full text-sm font-bold text-slate-900 dark:text-white">
          Categories
        </legend>
        <label
          v-for="name in NOTIFICATION_CATEGORIES"
          :key="name"
          class="flex items-center gap-2 text-sm capitalize"
        >
          <UCheckbox v-model="form.categories[name]" />
          {{ name }}
        </label>
      </fieldset>
      <div class="grid gap-3 sm:grid-cols-3">
        <label class="text-sm">
          <span class="mb-1 block font-semibold">Timezone</span>
          <input
            v-model="form.timezone"
            class="w-full rounded-xl bg-slate-50 px-3 py-2 ring-1 ring-slate-200 dark:bg-slate-800 dark:ring-slate-700"
          >
        </label>
        <label class="text-sm">
          <span class="mb-1 block font-semibold">Quiet from</span>
          <input
            v-model="form.quiet_start"
            placeholder="22:00"
            class="w-full rounded-xl bg-slate-50 px-3 py-2 ring-1 ring-slate-200 dark:bg-slate-800 dark:ring-slate-700"
          >
        </label>
        <label class="text-sm">
          <span class="mb-1 block font-semibold">Quiet until</span>
          <input
            v-model="form.quiet_end"
            placeholder="07:00"
            class="w-full rounded-xl bg-slate-50 px-3 py-2 ring-1 ring-slate-200 dark:bg-slate-800 dark:ring-slate-700"
          >
        </label>
      </div>
      <button
        type="submit"
        class="rounded-xl bg-primary-500 px-4 py-2 text-sm font-bold text-white disabled:opacity-60"
        :disabled="saving"
      >
        {{ saving ? 'Saving…' : 'Save preferences' }}
      </button>
    </form>
    <p
      v-else-if="preferencesDialog || tab === 'preferences'"
      class="text-sm text-slate-500"
    >
      {{ center.preferencesLoading ? 'Loading preferences…' : 'Preferences are not available yet.' }}
    </p>
    </component>
  </section>
</template>
