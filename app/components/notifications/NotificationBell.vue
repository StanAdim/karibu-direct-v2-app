<script setup lang="ts">
const center = useNotificationCenterStore()
const open = ref(false)
const root = ref<HTMLElement | null>(null)

const badge = computed(() => center.unread > 99 ? '99+' : String(center.unread))

function toggle() {
  open.value = !open.value
  if (open.value && !center.items.length) {
    void center.fetchInbox({ page: 1, size: 8 })
  }
}

function onDocumentClick(event: MouseEvent) {
  if (!root.value?.contains(event.target as Node)) open.value = false
}

onMounted(() => {
  void center.fetchUnread().catch(() => {})
  document.addEventListener('mousedown', onDocumentClick)
})

onUnmounted(() => document.removeEventListener('mousedown', onDocumentClick))

async function openItem(id: string) {
  await center.markRead(id)
  open.value = false
}

function priorityClass(priority: string) {
  if (priority === 'urgent') return 'bg-rose-500'
  if (priority === 'high') return 'bg-amber-500'
  if (priority === 'low') return 'bg-slate-400'
  return 'bg-primary-500'
}
</script>

<template>
  <div
    ref="root"
    class="relative"
  >
    <button
      type="button"
      class="relative inline-flex size-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
      aria-label="Notifications"
      :aria-expanded="open"
      @click="toggle"
    >
      <AppLucideIcon
        name="i-lucide-bell"
        :size="18"
      />
      <span
        v-if="center.unread > 0"
        class="absolute -right-1 -top-1 min-w-4 rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-4 text-white"
      >
        {{ badge }}
      </span>
    </button>

    <div
      v-if="open"
      class="absolute right-0 z-40 mt-2 flex max-h-[70vh] w-[min(22rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900"
    >
      <div class="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
        <p class="text-sm font-bold text-slate-900 dark:text-white">
          Notifications
        </p>
        <button
          v-if="center.unread"
          type="button"
          class="text-xs font-semibold text-primary-600 dark:text-primary-400"
          @click="center.markAllRead()"
        >
          Mark all read
        </button>
      </div>

      <p
        v-if="center.loading && !center.items.length"
        class="px-4 py-6 text-sm text-slate-500"
      >
        Loading notifications…
      </p>
      <p
        v-else-if="!center.items.length"
        class="px-4 py-6 text-sm text-slate-500"
      >
        You're all caught up.
      </p>
      <div
        v-else
        class="overflow-y-auto"
      >
        <NuxtLink
          v-for="item in center.items.slice(0, 8)"
          :key="item.id"
          :to="item.action_url || center.inboxPath"
          class="flex gap-3 border-b border-slate-100 px-4 py-3 last:border-0 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800"
          @click="openItem(item.id)"
        >
          <span
            class="mt-1 size-2 shrink-0 rounded-full"
            :class="priorityClass(item.priority)"
          />
          <span class="min-w-0">
            <span
              class="block truncate text-sm text-slate-900 dark:text-white"
              :class="item.read_at ? 'font-medium' : 'font-bold'"
            >
              {{ item.title }}
            </span>
            <span class="mt-0.5 line-clamp-2 block text-xs text-slate-500">{{ item.body }}</span>
          </span>
        </NuxtLink>
      </div>

      <NuxtLink
        :to="center.inboxPath"
        class="border-t border-slate-100 px-4 py-3 text-center text-sm font-semibold text-primary-600 dark:border-slate-800 dark:text-primary-400"
        @click="open = false"
      >
        View all notifications
      </NuxtLink>
    </div>
  </div>
</template>
