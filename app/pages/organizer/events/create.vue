<script setup lang="ts">
import type { EventCreateInput } from '~/types'
import EventCreateModal from '~/components/events/EventCreateModal.vue'

definePageMeta({
  layout: 'organizer',
  middleware: ['organizer', 'org-permission'],
  orgPermission: 'org.event.create'
})

const eventsStore = useEventsStore()
const notifications = useNotifications()
const router = useRouter()

const loading = ref(false)
const open = ref(true)
let created = false

async function handleCreated(data: EventCreateInput) {
  loading.value = true

  try {
    const event = await eventsStore.createEvent(data)
    created = true
    notifications.success('Event created successfully')
    open.value = false
    await router.push(`/organizer/events/${event.id}`)
  }
  catch {
    notifications.error('Failed to create event')
  }
  finally {
    loading.value = false
  }
}

watch(open, (isOpen) => {
  if (!isOpen && !created) {
    router.push('/organizer/events')
  }
})
</script>

<template>
  <div>
    <EventCreateModal
      v-model="open"
      :loading="loading"
      @created="handleCreated"
    />
  </div>
</template>
