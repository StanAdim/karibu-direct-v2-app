<script setup lang="ts">
/**
 * Send a notification to an organiser: a direct message, a lifecycle reminder, or a platform
 * announcement to several organisers at once.
 */
type Mode = 'message' | 'reminder' | 'announcement'

const props = defineProps<{
  modelValue: boolean
  mode: Mode
  /** Single target for message/reminder. */
  organizationId?: string
  organizationName?: string
  /** Targets for announcements. */
  organizationIds?: string[]
  /** Pre-selected reminder kind. */
  reminderKind?: 'onboarding' | 'verification' | 'subscription_expiry'
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  sent: []
}>()

const store = usePlatformOrganisersStore()
const notifications = useNotifications()

const subject = ref('')
const body = ref('')
const kind = ref<'onboarding' | 'verification' | 'subscription_expiry'>('onboarding')
const recipients = ref<'owner' | 'admins' | 'all'>('owner')
const priority = ref<'low' | 'normal' | 'high' | 'urgent'>('normal')
const inApp = ref(true)
const email = ref(true)
const actionUrl = ref('')
const sending = ref(false)
const submitted = ref(false)

watch(() => props.modelValue, (open) => {
  if (!open) return
  subject.value = ''
  body.value = ''
  kind.value = props.reminderKind ?? 'onboarding'
  recipients.value = 'owner'
  priority.value = 'normal'
  inApp.value = true
  email.value = true
  actionUrl.value = ''
  submitted.value = false
})

const REMINDERS = [
  { value: 'onboarding', label: 'Complete onboarding' },
  { value: 'verification', label: 'Complete account verification' },
  { value: 'subscription_expiry', label: 'Subscription expiry warning' }
]

const heading = computed(() => {
  if (props.mode === 'announcement') return `Announcement to ${props.organizationIds?.length ?? 0} organiser${(props.organizationIds?.length ?? 0) === 1 ? '' : 's'}`
  if (props.mode === 'reminder') return 'Send a reminder'
  return 'Send a message'
})

const channels = computed(() => [inApp.value ? 'in_app' : null, email.value ? 'email' : null].filter(Boolean) as string[])

const errors = computed(() => {
  if (!submitted.value) return {} as Record<string, string>
  const out: Record<string, string> = {}
  if (!channels.value.length) out.channels = 'Choose at least one channel.'
  if (props.mode !== 'reminder') {
    if (subject.value.trim().length < 2) out.subject = 'Enter a subject.'
    if (body.value.trim().length < 2) out.body = 'Enter a message.'
  }
  return out
})

async function submit(): Promise<void> {
  submitted.value = true
  await nextTick()
  if (Object.keys(errors.value).length) return
  sending.value = true
  try {
    const common = { channels: channels.value }
    if (props.mode === 'reminder' && props.organizationId) {
      await store.sendReminder(props.organizationId, { kind: kind.value, message: body.value.trim() || null, ...common })
    }
    else if (props.mode === 'announcement') {
      await store.sendAnnouncement({
        organization_ids: props.organizationIds ?? [],
        title: subject.value.trim(),
        body: body.value.trim(),
        recipients: recipients.value,
        priority: priority.value,
        action_url: actionUrl.value.trim() || null,
        ...common
      })
    }
    else if (props.organizationId) {
      await store.sendCommunication(props.organizationId, {
        kind: 'message',
        subject: subject.value.trim(),
        body: body.value.trim(),
        recipients: recipients.value,
        priority: priority.value,
        action_url: actionUrl.value.trim() || null,
        ...common
      })
    }
    notifications.success(props.mode === 'reminder' ? 'Reminder sent' : 'Notification sent')
    emit('sent')
    emit('update:modelValue', false)
  }
  catch {
    // Error toast raised by useApi.
  }
  finally {
    sending.value = false
  }
}
</script>

<template>
  <AppModal :model-value="modelValue" max-width="lg" @update:model-value="!sending && emit('update:modelValue', $event)">
    <form class="space-y-4" novalidate @submit.prevent="submit">
      <div class="pr-8">
        <h2 class="text-lg font-bold text-slate-900 dark:text-white">
          {{ heading }}
        </h2>
        <p v-if="organizationName && mode !== 'announcement'" class="mt-1 text-sm text-slate-600 dark:text-slate-400">
          To {{ organizationName }}
        </p>
      </div>

      <div v-if="mode === 'reminder'" class="flex flex-col gap-1.5">
        <label class="ml-1 text-sm font-semibold text-slate-700 dark:text-slate-300">Reminder type</label>
        <select
          v-model="kind"
          class="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        >
          <option v-for="r in REMINDERS" :key="r.value" :value="r.value">
            {{ r.label }}
          </option>
        </select>
      </div>
      <AppInput v-else v-model="subject" :label="mode === 'announcement' ? 'Title' : 'Subject'" required :error="errors.subject" />

      <PlatformOrganiserTextarea
        v-model="body"
        :label="mode === 'reminder' ? 'Personal note (optional)' : 'Message'"
        :required="mode !== 'reminder'"
        :rows="mode === 'reminder' ? 3 : 5"
        :error="errors.body"
        :hint="mode === 'reminder' ? 'Added to the standard reminder text.' : undefined"
      />

      <div v-if="mode !== 'reminder'" class="grid gap-3 sm:grid-cols-2">
        <div class="flex flex-col gap-1.5">
          <label class="ml-1 text-sm font-semibold text-slate-700 dark:text-slate-300">Recipients</label>
          <select
            v-model="recipients"
            class="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <option value="owner">
              Account owner only
            </option>
            <option value="admins">
              Owner and admins
            </option>
            <option value="all">
              Whole team
            </option>
          </select>
        </div>
        <div class="flex flex-col gap-1.5">
          <label class="ml-1 text-sm font-semibold text-slate-700 dark:text-slate-300">Priority</label>
          <select
            v-model="priority"
            class="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <option value="low">
              Low
            </option>
            <option value="normal">
              Normal
            </option>
            <option value="high">
              High
            </option>
            <option value="urgent">
              Urgent
            </option>
          </select>
        </div>
      </div>
      <AppInput v-if="mode !== 'reminder'" v-model="actionUrl" label="Link (optional)" placeholder="/organizer/dashboard" />

      <div class="space-y-1">
        <p class="ml-1 text-sm font-semibold text-slate-700 dark:text-slate-300">
          Delivery channels
        </p>
        <div class="flex flex-wrap gap-4">
          <AppCheckbox v-model="inApp" label="In-app notification" />
          <AppCheckbox v-model="email" label="Email" />
        </div>
        <p v-if="errors.channels" class="ml-1 text-xs text-red-600 dark:text-red-400">
          {{ errors.channels }}
        </p>
      </div>

      <div class="flex justify-end gap-2">
        <AppButton color="neutral" :disabled="sending" @click="emit('update:modelValue', false)">
          Cancel
        </AppButton>
        <AppButton type="submit" icon="i-lucide-send" :loading="sending">
          Send
        </AppButton>
      </div>
    </form>
  </AppModal>
</template>
