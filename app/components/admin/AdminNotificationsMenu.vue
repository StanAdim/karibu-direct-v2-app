<script setup lang="ts">
const store = useAdminStore()
const open = ref(false)
const root = ref<HTMLElement | null>(null)

const unread = computed(() => store.notificationsInbox.unread)
const items = computed(() => store.notificationsInbox.items)

function severityClass(s: string) {
  if (s === 'critical') return 'bg-rose-500'
  if (s === 'warning') return 'bg-amber-500'
  return 'bg-primary-500'
}

function onDocClick(e: MouseEvent) {
  if (!root.value?.contains(e.target as Node)) open.value = false
}

onMounted(() => {
  void store.fetchNotifications()
  document.addEventListener('mousedown', onDocClick)
})
onUnmounted(() => document.removeEventListener('mousedown', onDocClick))
</script>

<template>
  <div
    ref="root"
    class="relative"
  >
    <button
      type="button"
      class="relative inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
      aria-label="Notifications"
      @click="open = !open"
    >
      <AppLucideIcon
        name="i-lucide-bell"
        :size="22"
      />
      <span
        v-if="unread > 0"
        class="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white ring-2 ring-white dark:ring-slate-900"
      >
        {{ unread > 9 ? '9+' : unread }}
      </span>
    </button>
    <div
      v-if="open"
      class="absolute right-0 z-50 mt-2 w-80 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900 sm:w-96"
    >
      <div class="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
        <p class="text-sm font-bold text-slate-900 dark:text-white">
          Operations inbox
        </p>
        <button
          type="button"
          class="text-xs font-bold text-primary-600"
          @click="store.fetchNotifications()"
        >
          Refresh
        </button>
      </div>
      <p
        v-if="store.notificationsLoading"
        class="px-3 py-4 text-sm text-slate-500"
      >
        Loading…
      </p>
      <p
        v-else-if="!items.length"
        class="px-3 py-4 text-sm font-medium text-slate-500"
      >
        No outstanding operational items.
      </p>
      <ul
        v-else
        class="max-h-80 overflow-y-auto"
      >
        <li
          v-for="n in items"
          :key="n.id"
        >
          <NuxtLink
            :to="n.href"
            class="flex gap-3 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800"
            @click="open = false"
          >
            <span
              class="mt-1.5 h-2 w-2 shrink-0 rounded-full"
              :class="severityClass(n.severity)"
            />
            <span class="min-w-0">
              <span class="block text-sm font-bold text-slate-900 dark:text-white">{{ n.title }}</span>
              <span class="mt-0.5 block text-xs font-medium text-slate-500">{{ n.body }}</span>
            </span>
          </NuxtLink>
        </li>
      </ul>
    </div>
  </div>
</template>
