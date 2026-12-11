<script setup lang="ts">
import type { NotificationChannel, NotificationPriority } from '~/types/notification'
import { NOTIFICATION_TRIGGERS } from '~/types/notification'
import AppModal from '~/components/common/AppModal.vue'

definePageMeta({
  layout: 'organizer',
  middleware: ['organizer', 'org-permission'],
  orgPermission: 'org.communications.manage'
})

const exportContext = {
  dataset: 'delivery_report',
  relatedDatasets: ['notifications', 'announcements', 'failed_messages', 'communication_engagement'],
  title: 'Export communications',
  name: `Communications ${new Date().toISOString().slice(0, 10)}`
}

const route = useRoute()
const center = useNotificationCenterStore()
const eventsStore = useEventsStore()
const toast = useNotifications()

const title = ref('')
const body = ref('')
const priority = ref<NotificationPriority>('normal')
const channels = ref<NotificationChannel[]>(['in_app'])
const audienceType = ref<'participants' | 'organization' | 'roles' | 'users'>('participants')
const eventId = ref('')
const roles = ref<string[]>([])
const userIds = ref('')
const scheduledFor = ref('')
const timezone = ref(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC')
const templateId = ref('')
const sending = ref(false)
const composerOpen = ref(false)
const previewCount = ref<number | null>(null)
const previewError = ref('')
const pageError = ref('')
const loading = ref(true)

const roleOptions = [
  'owner',
  'admin',
  'event_manager',
  'event_coordinator',
  'registration_manager',
  'checkin_officer'
]

const eventOptions = computed(() => [
  { label: 'No specific event', value: '' },
  ...eventsStore.events.map(event => ({ label: event.title, value: event.id }))
])

const audienceOptions = [
  { label: 'Event participants', value: 'participants' },
  { label: 'Organisation', value: 'organization' },
  { label: 'Roles', value: 'roles' },
  { label: 'Specific people', value: 'users' }
]

const priorityOptions = [
  { label: 'Low', value: 'low' },
  { label: 'Normal', value: 'normal' },
  { label: 'High', value: 'high' },
  { label: 'Urgent', value: 'urgent' }
]

const templateOptions = computed(() => [
  { label: 'None', value: '' },
  ...center.templates.map(template => ({ label: template.name, value: template.id }))
])

const triggerOptions = NOTIFICATION_TRIGGERS.map(trigger => ({
  label: trigger.label,
  value: trigger.value
}))

const channelOptions: NotificationChannel[] = ['in_app', 'email', 'sms', 'push', 'whatsapp']

const eventModel = computed({
  get: () => eventId.value,
  set: (value: string | null) => {
    eventId.value = value ?? ''
  }
})

const audienceModel = computed({
  get: () => audienceType.value,
  set: (value: string | null) => {
    if (value === 'participants' || value === 'organization' || value === 'roles' || value === 'users') {
      audienceType.value = value
    }
  }
})

const priorityModel = computed({
  get: () => priority.value,
  set: (value: string | null) => {
    if (value === 'low' || value === 'normal' || value === 'high' || value === 'urgent') {
      priority.value = value
    }
  }
})

const templateModel = computed({
  get: () => templateId.value,
  set: (value: string | null) => {
    templateId.value = value ?? ''
  }
})

const ruleName = ref('')
const ruleTrigger = ref('session.reminder')
const triggerModel = computed({
  get: () => ruleTrigger.value,
  set: (value: string | null) => {
    ruleTrigger.value = value || 'session.reminder'
  }
})
const ruleOffset = ref(60)
const templateName = ref('')
const templateSubject = ref('')
const templateBody = ref('')

function audiencePayload() {
  return {
    type: audienceType.value,
    event_id: eventId.value || null,
    user_ids: userIds.value.split(/[\s,]+/).map(item => item.trim()).filter(Boolean),
    roles: roles.value
  }
}

async function load() {
  loading.value = true
  pageError.value = ''
  try {
    const eventQuery = route.query.event
    if (typeof eventQuery === 'string') eventId.value = eventQuery
    await Promise.all([
      eventsStore.fetchMyEvents(),
      center.fetchAnnouncements(eventId.value ? { event_id: eventId.value } : {}),
      center.fetchTemplates(),
      center.fetchRules()
    ])
  }
  catch (cause) {
    pageError.value = cause instanceof Error ? cause.message : 'Could not load communications'
  }
  finally {
    loading.value = false
  }
}

onMounted(() => {
  void load()
})

watch(() => route.query.event, () => {
  void load()
})

async function preview() {
  previewError.value = ''
  try {
    const result = await center.previewAudience(audiencePayload())
    previewCount.value = result.count
  }
  catch (cause) {
    previewCount.value = null
    previewError.value = cause instanceof Error ? cause.message : 'Could not preview this audience'
  }
}

async function send(saveAsDraft = false) {
  sending.value = true
  try {
    const created = await center.createAnnouncement({
      title: title.value,
      body: body.value,
      priority: priority.value,
      channels: channels.value,
      category: 'announcement',
      audience: audiencePayload(),
      template_id: templateId.value || null,
      scheduled_for: scheduledFor.value ? new Date(scheduledFor.value).toISOString() : null,
      timezone: timezone.value,
      action_url: eventId.value ? `/attendee/events/${eventId.value}` : null,
      save_as_draft: saveAsDraft
    }, crypto.randomUUID())
    toast.success(created.status === 'scheduled' ? 'Announcement scheduled' : created.status === 'draft' ? 'Draft saved' : 'Announcement sent')
    title.value = ''
    body.value = ''
    previewCount.value = null
    previewError.value = ''
    composerOpen.value = false
    await center.fetchAnnouncements(eventId.value ? { event_id: eventId.value } : {})
  }
  catch (cause) {
    toast.error(cause instanceof Error ? cause.message : 'Could not send announcement')
  }
  finally {
    sending.value = false
  }
}

function applyTemplate() {
  const template = center.templates.find(item => item.id === templateId.value)
  if (!template) return
  if (!title.value) title.value = template.subject
  if (!body.value) body.value = template.body
}

async function saveTemplate() {
  await center.saveTemplate({
    name: templateName.value,
    key: templateName.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'template',
    channel: 'in_app',
    category: 'announcement',
    subject: templateSubject.value,
    body: templateBody.value,
    event_id: eventId.value || null
  })
  templateName.value = ''
  templateSubject.value = ''
  templateBody.value = ''
  toast.success('Template saved')
}

async function saveRule() {
  await center.saveRule({
    name: ruleName.value,
    trigger: ruleTrigger.value,
    channels: channels.value,
    category: ruleTrigger.value.includes('reminder') ? 'reminder' : 'announcement',
    priority: 'normal',
    offset_minutes: ruleOffset.value,
    template_id: templateId.value || null,
    event_id: eventId.value || null,
    audience_type: 'participants',
    enabled: true
  })
  ruleName.value = ''
  toast.success('Notification rule saved')
}

function setChannel(channel: NotificationChannel, checked: boolean | 'indeterminate') {
  const enabled = checked === true
  const selected = channels.value.includes(channel)
  if (enabled && !selected) channels.value = [...channels.value, channel]
  if (!enabled && selected) channels.value = channels.value.filter(item => item !== channel)
}

function setRole(role: string, checked: boolean | 'indeterminate') {
  const enabled = checked === true
  const selected = roles.value.includes(role)
  if (enabled && !selected) roles.value = [...roles.value, role]
  if (!enabled && selected) roles.value = roles.value.filter(item => item !== role)
}

watch(templateId, () => {
  applyTemplate()
})
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold text-slate-900 dark:text-white">
          Communications
        </h1>
        <p class="mt-1 text-sm text-slate-500">
          Announcements, reminders, and delivery history for your events.
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <ExportButton v-if="!loading && !pageError" :context="exportContext" />
        <button
          v-if="!loading && !pageError"
          type="button"
          class="rounded-xl bg-primary-500 px-4 py-2 text-sm font-bold text-white"
          @click="composerOpen = true"
        >
          New announcement
        </button>
      </div>
    </div>

    <p
      v-if="loading"
      class="rounded-2xl bg-white px-4 py-8 text-sm text-slate-500 dark:bg-slate-900"
    >
      Loading communications…
    </p>
    <div
      v-else-if="pageError"
      class="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-6 text-sm text-rose-700"
    >
      <p>{{ pageError }}</p>
      <button
        type="button"
        class="mt-3 font-semibold underline"
        @click="load"
      >
        Try again
      </button>
    </div>

    <template v-else>
      <AppModal
        v-model="composerOpen"
        max-width="xl"
      >
      <form
        class="space-y-4"
        @submit.prevent="send(false)"
      >
        <h2 class="pr-8 text-lg font-bold text-slate-900 dark:text-white">
          New announcement
        </h2>
        <div class="max-h-[min(70vh,40rem)] space-y-4 overflow-y-auto pr-1">
        <input
          v-model="title"
          required
          placeholder="Title"
          class="w-full rounded-xl bg-slate-50 px-3 py-2 text-sm ring-1 ring-slate-200 dark:bg-slate-800 dark:ring-slate-700"
        >
        <textarea
          v-model="body"
          required
          rows="4"
          placeholder="Message"
          class="w-full rounded-xl bg-slate-50 px-3 py-2 text-sm ring-1 ring-slate-200 dark:bg-slate-800 dark:ring-slate-700"
        />
        <div class="grid gap-3 sm:grid-cols-2">
          <AppSingleSelect
            v-model="eventModel"
            label="Event"
            placeholder="No specific event"
            :options="eventOptions"
            :show-selected-chip="false"
            searchable
          />
          <AppSingleSelect
            v-model="audienceModel"
            label="Audience"
            :options="audienceOptions"
            :show-selected-chip="false"
          />
          <AppSingleSelect
            v-model="priorityModel"
            label="Priority"
            :options="priorityOptions"
            :show-selected-chip="false"
          />
          <AppSingleSelect
            v-model="templateModel"
            label="Template"
            placeholder="None"
            :options="templateOptions"
            :show-selected-chip="false"
          />
        </div>
        <div
          v-if="audienceType === 'roles'"
          class="flex flex-wrap gap-2"
        >
          <label
            v-for="role in roleOptions"
            :key="role"
            class="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs capitalize dark:bg-slate-800"
          >
            <AppCheckbox
              :model-value="roles.includes(role)"
              @update:model-value="setRole(role, $event)"
            />
            {{ role.replaceAll('_', ' ') }}
          </label>
        </div>
        <textarea
          v-if="audienceType === 'users'"
          v-model="userIds"
          rows="2"
          placeholder="Recipient user ids, separated by commas"
          class="w-full rounded-xl bg-slate-50 px-3 py-2 text-sm ring-1 ring-slate-200 dark:bg-slate-800 dark:ring-slate-700"
        />
        <div class="flex flex-wrap gap-2">
          <label
            v-for="channel in channelOptions"
            :key="channel"
            class="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold dark:bg-slate-800"
          >
            <AppCheckbox
              :model-value="channels.includes(channel)"
              @update:model-value="setChannel(channel, $event)"
            />
            {{ channel.replace('_', ' ') }}
          </label>
        </div>
        <div class="grid gap-3 sm:grid-cols-2">
          <AppDateTimePicker
            v-model="scheduledFor"
            label="Schedule"
            placeholder="Send immediately"
          />
          <label class="text-sm">
            <span class="mb-1 block font-semibold">Timezone</span>
            <input
              v-model="timezone"
              class="w-full rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800"
            >
          </label>
        </div>
        <p
          v-if="previewCount !== null"
          class="text-sm text-slate-600 dark:text-slate-300"
        >
          {{ previewCount }} recipient{{ previewCount === 1 ? '' : 's' }}
        </p>
        <p
          v-if="previewError"
          class="text-sm text-rose-600"
        >
          {{ previewError }}
        </p>
        <div class="flex flex-wrap gap-2">
          <button
            type="button"
            class="rounded-xl bg-slate-100 px-4 py-2 text-sm font-semibold dark:bg-slate-800"
            @click="preview"
          >
            Preview audience
          </button>
          <button
            type="button"
            class="rounded-xl bg-slate-100 px-4 py-2 text-sm font-semibold dark:bg-slate-800"
            :disabled="sending"
            @click="send(true)"
          >
            Save draft
          </button>
          <button
            type="submit"
            class="rounded-xl bg-primary-500 px-4 py-2 text-sm font-bold text-white disabled:opacity-60"
            :disabled="sending || !channels.length"
          >
            {{ sending ? 'Sending…' : scheduledFor ? 'Schedule' : 'Send now' }}
          </button>
        </div>
        </div>
      </form>
      </AppModal>

      <section class="space-y-3">
        <h2 class="text-lg font-bold text-slate-900 dark:text-white">
          Timeline
        </h2>
        <p
          v-if="!center.announcements.length"
          class="rounded-2xl bg-white px-4 py-8 text-sm text-slate-500 dark:bg-slate-900"
        >
          No announcements yet.
        </p>
        <NuxtLink
          v-for="item in center.announcements"
          :key="item.id"
          :to="`/organizer/communications/${item.id}`"
          class="block rounded-2xl bg-white p-4 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800"
        >
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="font-bold text-slate-900 dark:text-white">
              {{ item.title }}
            </h3>
            <span class="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold uppercase dark:bg-slate-800">
              {{ item.status }}
            </span>
          </div>
          <p class="mt-1 line-clamp-2 text-sm text-slate-600 dark:text-slate-300">
            {{ item.body }}
          </p>
          <p class="mt-2 text-xs text-slate-500">
            {{ item.audience_type }} · {{ item.recipient_count }} recipients · {{ item.read_rate }}% read
          </p>
        </NuxtLink>
      </section>

      <section class="grid gap-4 lg:grid-cols-2">
        <form
          class="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800"
          @submit.prevent="saveTemplate"
        >
          <h2 class="font-bold text-slate-900 dark:text-white">
            Message template
          </h2>
          <input
            v-model="templateName"
            required
            placeholder="Name"
            class="w-full rounded-xl bg-slate-50 px-3 py-2 text-sm dark:bg-slate-800"
          >
          <input
            v-model="templateSubject"
            required
            placeholder="Subject, supports {{title}}"
            class="w-full rounded-xl bg-slate-50 px-3 py-2 text-sm dark:bg-slate-800"
          >
          <textarea
            v-model="templateBody"
            required
            rows="3"
            placeholder="Body"
            class="w-full rounded-xl bg-slate-50 px-3 py-2 text-sm dark:bg-slate-800"
          />
          <button
            type="submit"
            class="rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white dark:bg-white dark:text-slate-900"
          >
            Save template
          </button>
        </form>
        <form
          class="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800"
          @submit.prevent="saveRule"
        >
          <h2 class="font-bold text-slate-900 dark:text-white">
            Automation rule
          </h2>
          <input
            v-model="ruleName"
            required
            placeholder="Rule name"
            class="w-full rounded-xl bg-slate-50 px-3 py-2 text-sm dark:bg-slate-800"
          >
          <AppSingleSelect
            v-model="triggerModel"
            label="Trigger"
            :options="triggerOptions"
            :show-selected-chip="false"
          />
          <label class="block text-sm">
            <span class="mb-1 block font-semibold">Minutes before session</span>
            <input
              v-model.number="ruleOffset"
              type="number"
              min="0"
              class="w-full rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800"
            >
          </label>
          <p
            v-if="center.rules.length"
            class="text-xs text-slate-500"
          >
            {{ center.rules.length }} rule{{ center.rules.length === 1 ? '' : 's' }} saved
          </p>
          <button
            type="submit"
            class="rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white dark:bg-white dark:text-slate-900"
          >
            Save rule
          </button>
        </form>
      </section>
    </template>
  </div>
</template>
