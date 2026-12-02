<script setup lang="ts">
import AppModal from '~/components/common/AppModal.vue'
import AppButton from '~/components/ui/AppButton.vue'
import EventEditAreaChecklist from '~/components/events/EventEditAreaChecklist.vue'
import type { AdminEventEditArea } from '~/types'

const open = defineModel<boolean>({ default: false })

const emit = defineEmits<{
  submitted: []
}>()

const eventsStore = useEventsStore()
const notifications = useNotifications()
const route = useRoute()
const saving = ref(false)
const areas = ref<AdminEventEditArea[]>([])
const message = ref('')

watch(open, (isOpen) => {
  if (!isOpen)
    return
  areas.value = []
  message.value = ''
})

async function submit() {
  const eventId = String(route.params.id || '')
  if (!eventId)
    return
  if (!areas.value.length) {
    notifications.error({ title: 'Select at least one area' })
    return
  }
  saving.value = true
  try {
    await eventsStore.createEventEditRequest(eventId, {
      areas: areas.value,
      message: message.value.trim() || undefined
    })
    notifications.success({
      title: 'Request sent',
      description: 'The organizer will review which areas you may edit.'
    })
    open.value = false
    emit('submitted')
  }
  catch {
    notifications.error({ title: 'Could not send edit request' })
  }
  finally {
    saving.value = false
  }
}
</script>

<template>
  <AppModal v-model="open" max-width="md">
    <div class="space-y-5">
      <div>
        <h2 class="text-xl font-extrabold text-slate-900 dark:text-white">
          Request to edit
        </h2>
        <p class="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Ask the organizer to grant access to the parts of this event you need to change.
        </p>
      </div>

      <EventEditAreaChecklist v-model="areas" />

      <div>
        <label class="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-500">
          Message to organizer
        </label>
        <textarea
          v-model="message"
          rows="3"
          class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-400/30 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          placeholder="Why you need these changes…"
        />
      </div>

      <div class="flex justify-end gap-2">
        <AppButton color="neutral" size="sm" :disabled="saving" @click="open = false">
          Cancel
        </AppButton>
        <AppButton size="sm" :disabled="saving" @click="submit">
          {{ saving ? 'Sending…' : 'Send request' }}
        </AppButton>
      </div>
    </div>
  </AppModal>
</template>
