<script setup lang="ts">
import AppModal from '~/components/common/AppModal.vue'
import AppButton from '~/components/ui/AppButton.vue'
import EventEditAreaChecklist from '~/components/events/EventEditAreaChecklist.vue'
import type { AdminEventEditArea, EventAdminEditRequest } from '~/types'

const open = defineModel<boolean>({ default: false })

const props = defineProps<{
  request: EventAdminEditRequest | null
}>()

const emit = defineEmits<{
  reviewed: []
}>()

const eventsStore = useEventsStore()
const notifications = useNotifications()
const saving = ref(false)
const pendingDecision = ref<'grant' | 'deny' | null>(null)
const granted = ref<AdminEventEditArea[]>([])
const note = ref('')

watch(
  () => [open.value, props.request?.id] as const,
  () => {
    if (!open.value || !props.request)
      return
    granted.value = [...props.request.requested_areas]
    note.value = ''
  }
)

async function submit(action: 'grant' | 'deny') {
  if (!props.request)
    return
  if (action === 'grant' && !granted.value.length) {
    notifications.error({ title: 'Grant at least one requested area, or deny the request' })
    return
  }
  saving.value = true
  pendingDecision.value = action
  try {
    await eventsStore.reviewEventEditRequest(props.request.event_id, props.request.id, {
      action,
      granted_areas: action === 'grant' ? granted.value : [],
      note: note.value.trim() || undefined
    })
    notifications.success({
      title: action === 'grant' ? 'Access granted' : 'Request denied'
    })
    open.value = false
    emit('reviewed')
  }
  catch {
    notifications.error({ title: 'Could not update this request' })
  }
  finally {
    saving.value = false
    pendingDecision.value = null
  }
}
</script>

<template>
  <AppModal v-model="open" max-width="md">
    <div v-if="request" class="space-y-5">
      <div>
        <h2 class="text-xl font-extrabold text-slate-900 dark:text-white">
          Admin edit request
        </h2>
        <p class="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {{ request.requester_name || request.requester_email || 'A platform admin' }}
          asked to edit
          <span class="font-semibold">{{ request.event_title }}</span>.
          Grant only the areas they should change.
        </p>
        <p
          v-if="request.message"
          class="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          {{ request.message }}
        </p>
      </div>

      <EventEditAreaChecklist
        v-model="granted"
        :allowed="request.requested_areas"
      />

      <div>
        <label class="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-500">
          Note (optional)
        </label>
        <textarea
          v-model="note"
          rows="2"
          class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-400/30 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          placeholder="Any conditions or context…"
        />
      </div>

      <div class="flex flex-wrap justify-end gap-2">
        <AppButton color="neutral" size="sm" :disabled="saving" @click="open = false">
          Later
        </AppButton>
        <AppButton color="neutral" size="sm" :disabled="saving" :loading="saving && pendingDecision === 'deny'" @click="submit('deny')">
          Deny
        </AppButton>
        <AppButton size="sm" :disabled="saving" :loading="saving && pendingDecision === 'grant'" @click="submit('grant')">
          {{ saving ? 'Saving…' : 'Grant selected' }}
        </AppButton>
      </div>
    </div>
  </AppModal>
</template>
