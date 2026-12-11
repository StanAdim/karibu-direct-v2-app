<script setup lang="ts">
import type { EventAdminEditRequest } from '~/types'

const props = defineProps<{
  title: string
  alert?: string | null
  alertTo?: string
}>()

const search = defineModel<string>('search', { default: '' })
const eventsStore = useEventsStore()
const pendingRequests = ref<EventAdminEditRequest[]>([])
const inboxOpen = ref(false)

onMounted(async () => {
  pendingRequests.value = await eventsStore.fetchOrganizerEditRequests()
})

const unreadCount = computed(() => pendingRequests.value.length)
</script>

<template>
  <header class="h-14 flex items-center justify-between px-4 lg:px-6 border-b border-primary-500/10 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md sticky top-0 z-10">
    <div class="flex items-center gap-3 flex-1 ml-12 lg:ml-0 min-w-0">
      <h2 class="text-xl font-bold text-slate-900 dark:text-white truncate">
        {{ props.title }}
      </h2>

      <div class="max-w-md w-full ml-3 relative hidden md:block">
        <AppLucideIcon name="search" class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm" />
        <input
          v-model="search"
          type="search"
          placeholder="Search events or attendees..."
          class="w-full bg-slate-100 dark:bg-slate-800 border-none rounded-lg pl-10 pr-3 py-2 text-sm focus:ring-2 focus:ring-primary-500/20 outline-none"
        />
      </div>
    </div>

    <div class="flex items-center gap-3 shrink-0 min-w-0">
      <slot name="alerts" />
      <NuxtLink
        v-if="props.alert"
        :to="props.alertTo || '/organizer/billing'"
        :title="props.alert"
        role="alert"
        class="group relative flex min-w-0 max-w-[16rem] items-center gap-2 overflow-hidden rounded-full bg-gradient-to-r from-rose-600 to-orange-500 px-3 py-1.5 text-xs font-bold text-white shadow-lg shadow-rose-500/30 ring-2 ring-rose-300/60 transition hover:from-rose-700 hover:to-orange-600 sm:max-w-sm xl:max-w-lg dark:ring-rose-400/40"
      >
        <span class="relative flex size-2 shrink-0">
          <span class="absolute inline-flex size-full animate-ping rounded-full bg-white opacity-75" />
          <span class="relative inline-flex size-2 rounded-full bg-white" />
        </span>
        <AppLucideIcon name="i-lucide-alert-triangle" :size="14" class="shrink-0" />
        <span class="truncate">{{ props.alert }}</span>
      </NuxtLink>
      <NotificationBell />
      <div class="relative">
        <button
          type="button"
          class="size-9 flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors relative"
          aria-label="Edit requests"
          @click="inboxOpen = !inboxOpen"
        >
          <AppLucideIcon name="notifications" class="text-slate-600 dark:text-slate-300 text-lg" />
          <span
            v-if="unreadCount"
            class="absolute top-2.5 right-2.5 size-2 bg-red-500 rounded-full border-2 border-white dark:border-slate-800"
          />
        </button>
        <div
          v-if="inboxOpen"
          class="absolute right-0 z-30 mt-2 w-80 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900"
        >
          <p class="border-b border-slate-100 px-4 py-2 text-xs font-bold uppercase tracking-wide text-slate-500 dark:border-slate-800">
            Edit requests
          </p>
          <p
            v-if="!pendingRequests.length"
            class="px-4 py-6 text-sm text-slate-500"
          >
            No pending admin edit requests.
          </p>
          <NuxtLink
            v-for="req in pendingRequests"
            :key="req.id"
            :to="`/organizer/events/${req.event_id}`"
            class="block border-b border-slate-100 px-4 py-3 text-sm last:border-0 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800"
            @click="inboxOpen = false"
          >
            <span class="font-semibold text-slate-900 dark:text-white">{{ req.event_title }}</span>
            <span class="mt-0.5 block text-xs text-slate-500">
              {{ req.requester_name || 'Platform admin' }} · {{ req.requested_areas.join(', ') }}
            </span>
          </NuxtLink>
        </div>
      </div>
      <slot name="actions" />
    </div>
  </header>
</template>
