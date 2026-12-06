<script setup lang="ts">
import type { User } from '~/types'
import { getFullName } from '~/types'
import HubSidebarNavItem from '~/components/common/HubSidebarNavItem.vue'

export type AttendeeNavItem = {
  id: string
  label: string
  icon: string
  to: string
}

const props = defineProps<{
  appName: string
  mainItems: AttendeeNavItem[]
  accountItems: AttendeeNavItem[]
  isSidebarOpen: boolean
  isMobileOpen: boolean
  user: User | null
  isActiveRoute: (path: string) => boolean
  isAccountNavActive: (item: AttendeeNavItem) => boolean
}>()

const railExpanded = computed(() => props.isSidebarOpen || props.isMobileOpen)

const emit = defineEmits<{
  'toggle-collapse': []
  'close-mobile': []
  logout: []
}>()

const route = useRoute()
const isSettingsActive = computed(() => {
  const p = route.path.replace(/\/$/, '') || '/'
  return p === '/attendee/profile/setting' || p.startsWith('/attendee/profile/setting/')
})

const footerActionClass = (active = false) => [
  'flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium',
  'transition-all duration-200 ease-out hover:-translate-y-px hover:shadow-sm active:scale-[0.97]',
  'motion-reduce:transition-none motion-reduce:transform-none',
  active
    ? 'bg-primary-500/10 text-primary-600 dark:text-primary-400'
    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'
].join(' ')
</script>

<template>
  <aside
    :class="[
      'fixed lg:sticky lg:self-start top-0 inset-y-0 lg:inset-auto z-40 flex h-screen w-[272px] shrink-0 flex-col border-r border-primary-500/10 bg-white dark:bg-slate-900 transition-[width,transform] duration-300 lg:translate-x-0',
      isSidebarOpen ? 'lg:w-[272px]' : 'lg:w-[4.75rem]',
      isMobileOpen ? 'translate-x-0' : '-translate-x-full'
    ]"
  >
    <div :class="['flex items-center gap-2 pt-5 pb-4', railExpanded ? 'px-4' : 'justify-center px-2']">
      <NuxtLink
        to="/attendee/dashboard"
        class="group flex min-w-0 flex-1 items-center gap-3"
        @click="emit('close-mobile')"
      >
        <div class="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-primary-500 text-white shadow-lg shadow-primary-500/30 transition-transform duration-200 ease-out group-hover:scale-105 group-hover:shadow-primary-500/45 group-active:scale-95 motion-reduce:transform-none">
          <img
            src="/images/logo.png"
            alt=""
            width="40"
            height="40"
            class="size-10 object-cover"
          >
        </div>
        <div v-if="railExpanded" class="min-w-0 overflow-hidden">
          <h1 class="truncate text-lg font-bold leading-tight tracking-tight text-slate-900 dark:text-white">
            {{ appName }}
          </h1>
          <p class="text-[11px] font-bold uppercase tracking-[0.18em] text-primary-500">
            Attendee Hub
          </p>
        </div>
      </NuxtLink>
      <button
        v-if="railExpanded"
        type="button"
        class="hidden size-8 shrink-0 items-center justify-center rounded-xl text-slate-400 transition-all duration-200 hover:bg-slate-50 hover:text-slate-700 hover:scale-105 active:scale-95 lg:inline-flex dark:hover:bg-slate-800 dark:hover:text-slate-200 motion-reduce:transform-none"
        aria-label="Collapse sidebar"
        @click="emit('toggle-collapse')"
      >
        <AppLucideIcon name="chevron_left" class="text-sm" />
      </button>
    </div>

    <nav class="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-3 pb-2">
      <p
        v-if="railExpanded"
        class="px-3 pb-1 pt-1 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400 dark:text-slate-500"
      >
        Discover
      </p>

      <HubSidebarNavItem
        v-for="item in mainItems"
        :key="item.id"
        :to="item.to"
        :icon="item.icon"
        :label="item.label"
        :active="isActiveRoute(item.to)"
        :accent="item.id === 'organizer-apply'"
        :collapsed="!railExpanded"
        @click="emit('close-mobile')"
      />

      <p
        v-if="railExpanded"
        class="px-3 pb-1 pt-5 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400 dark:text-slate-500"
      >
        Account
      </p>
      <div v-else class="mx-auto my-2 h-px w-6 bg-slate-200 dark:bg-slate-700" />

      <HubSidebarNavItem
        v-for="item in accountItems"
        :key="item.id"
        :to="item.to"
        :icon="item.icon"
        :label="item.label"
        :active="isAccountNavActive(item)"
        :collapsed="!railExpanded"
        @click="emit('close-mobile')"
      />
    </nav>

    <div class="mt-auto space-y-3 border-t border-slate-100 px-3 py-3 dark:border-slate-800">
      <button
        v-if="!railExpanded"
        type="button"
        class="hidden w-full items-center justify-center rounded-xl p-2 text-slate-400 transition-all duration-200 hover:bg-slate-50 hover:text-slate-700 hover:scale-105 active:scale-95 lg:flex dark:hover:bg-slate-800 dark:hover:text-slate-200 motion-reduce:transform-none"
        aria-label="Expand sidebar"
        @click="emit('toggle-collapse')"
      >
        <AppLucideIcon name="chevron_right" class="text-base" />
      </button>

      <div
        v-if="user && railExpanded"
        class="rounded-2xl border border-primary-500/10 bg-primary-500/5 p-3.5 transition-all duration-200 hover:-translate-y-px hover:border-primary-500/25 hover:shadow-sm dark:border-primary-500/15 dark:bg-primary-500/10 motion-reduce:transform-none"
      >
        <p class="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400 dark:text-slate-500">
          Attendee
        </p>
        <div class="flex items-center gap-3">
          <AppAvatar
            :src="user.avatar"
            :alt="getFullName(user)"
            size="sm"
            class="ring-2 ring-white dark:ring-slate-800"
          />
          <div class="min-w-0 overflow-hidden">
            <p class="truncate text-sm font-bold text-slate-900 dark:text-white">
              {{ getFullName(user) }}
            </p>
            <p class="truncate text-xs text-slate-500 dark:text-slate-400">
              {{ user.email }}
            </p>
          </div>
        </div>
      </div>

      <div
        v-else-if="user && !railExpanded"
        class="flex justify-center"
      >
        <AppAvatar
          :src="user.avatar"
          :alt="getFullName(user)"
          size="sm"
          class="ring-2 ring-white transition-transform duration-200 hover:scale-105 dark:ring-slate-800"
        />
      </div>

      <div v-if="railExpanded" class="flex flex-col gap-0.5">
        <NuxtLink
          to="/attendee/profile/setting"
          :class="footerActionClass(isSettingsActive)"
          @click="emit('close-mobile')"
        >
          <AppLucideIcon name="i-lucide-settings" :size="16" />
          Settings
        </NuxtLink>
        <button
          type="button"
          :class="footerActionClass()"
          @click="emit('logout')"
        >
          <AppLucideIcon name="i-lucide-log-out" :size="16" />
          Sign out
        </button>
      </div>
    </div>
  </aside>
</template>
