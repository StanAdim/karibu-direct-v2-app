<script setup lang="ts">
import type { User } from '~/types'
import { getFullName } from '~/types'
import type { OrganizerNavItem } from '~/types/organizer'
import HubSidebarNavItem from '~/components/common/HubSidebarNavItem.vue'
import HubSidebarNavGroup from '~/components/common/HubSidebarNavGroup.vue'

const props = defineProps<{
  appName: string
  items: OrganizerNavItem[]
  isSidebarOpen: boolean
  isMobileOpen: boolean
  user: User | null
  activePathForItem: (item: OrganizerNavItem) => string
  isActiveRoute: (path: string) => boolean
}>()

const emit = defineEmits<{
  'toggle-collapse': []
  'close-mobile': []
  logout: []
}>()

const railExpanded = computed(() => props.isSidebarOpen || props.isMobileOpen)

const accountIds = new Set(['account'])

const workspaceItems = computed(() =>
  props.items.filter(item => !accountIds.has(item.id))
)
const accountItems = computed(() =>
  props.items.filter(item => accountIds.has(item.id))
)

function isGroupActive(item: OrganizerNavItem): boolean {
  return Boolean(item.children?.some(child => props.isActiveRoute(props.activePathForItem(child))))
}

// Groups the user has expanded; the group holding the current page is always opened on navigation.
const openGroups = ref<Set<string>>(new Set())

const activeGroupId = computed(() =>
  workspaceItems.value.find(item => item.children && isGroupActive(item))?.id ?? null
)

watch(activeGroupId, (id) => {
  if (id) openGroups.value = new Set(openGroups.value).add(id)
}, { immediate: true })

function toggleGroup(id: string): void {
  const next = new Set(openGroups.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  openGroups.value = next
}

function subItemClass(active: boolean, locked: boolean): string {
  if (locked && active) return 'bg-amber-50 font-semibold text-amber-900 dark:bg-amber-950/40 dark:text-amber-100'
  if (locked) return 'font-medium text-amber-800/80 hover:bg-amber-50 dark:text-amber-200/80 dark:hover:bg-amber-950/30'
  if (active) return 'bg-white font-semibold text-primary-600 shadow-sm ring-1 ring-primary-500/15 dark:bg-slate-800 dark:text-primary-400 dark:ring-slate-700'
  return 'font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/80 dark:hover:text-white'
}

const footerActionClass = [
  'flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium',
  'transition-all duration-200 ease-out hover:-translate-y-px hover:shadow-sm active:scale-[0.97]',
  'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
  'dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white',
  'motion-reduce:transition-none motion-reduce:transform-none'
].join(' ')
</script>

<template>
  <aside
    :class="[
      'fixed left-0 top-0 z-50 flex h-full w-[272px] flex-col border-r border-primary-500/20',
      'bg-[color-mix(in_srgb,var(--color-primary-100)_85%,white)] dark:bg-[color-mix(in_srgb,var(--color-primary-950)_70%,var(--color-slate-900))]',
      'transition-[width,transform] duration-300 lg:translate-x-0',
      isSidebarOpen ? 'lg:w-[272px]' : 'lg:w-[4.75rem]',
      isMobileOpen ? 'translate-x-0' : '-translate-x-full'
    ]"
  >
    <div :class="['flex items-center gap-2 pt-5 pb-4', railExpanded ? 'px-4' : 'justify-center px-2']">
      <NuxtLink
        to="/organizer/dashboard"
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
            Organizer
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
        Workspace
      </p>

      <template
        v-for="item in workspaceItems"
        :key="item.id"
      >
        <HubSidebarNavGroup
          v-if="item.children?.length"
          :to="item.to"
          :icon="item.icon"
          :label="item.label"
          :active="isGroupActive(item)"
          :accent="Boolean(item.accent)"
          :locked="Boolean(item.restricted)"
          :collapsed="!railExpanded"
          :open="openGroups.has(item.id)"
          @toggle="toggleGroup(item.id)"
          @click="emit('close-mobile')"
        >
          <NuxtLink
            v-for="child in item.children"
            :key="child.id"
            :to="activePathForItem(child)"
            :class="[
              'flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-[13px] transition-colors duration-200',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40',
              subItemClass(isActiveRoute(activePathForItem(child)), Boolean(child.restricted))
            ]"
            @click="emit('close-mobile')"
          >
            <span class="min-w-0 flex-1 truncate">
              {{ child.label }}
            </span>
            <AppLucideIcon
              v-if="child.restricted"
              name="i-lucide-lock"
              :size="12"
              class="shrink-0 text-amber-600 dark:text-amber-300"
            />
          </NuxtLink>
        </HubSidebarNavGroup>
        <HubSidebarNavItem
          v-else
          :to="activePathForItem(item)"
          :icon="item.icon"
          :label="item.label"
          :active="isActiveRoute(activePathForItem(item))"
          :accent="Boolean(item.accent)"
          :locked="Boolean(item.restricted)"
          :collapsed="!railExpanded"
          @click="emit('close-mobile')"
        />
      </template>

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
        :to="activePathForItem(item)"
        :icon="item.icon"
        :label="item.label"
        :active="isActiveRoute(activePathForItem(item))"
        :accent="Boolean(item.accent)"
        :locked="Boolean(item.restricted)"
        :collapsed="!railExpanded"
        @click="emit('close-mobile')"
      />
    </nav>

    <div class="mt-auto space-y-3 border-t border-primary-500/15 px-3 py-3 dark:border-primary-500/20">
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
          Organizer Portal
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
              {{ user.primary_role?.name || 'Organizer' }}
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
        <button
          type="button"
          :class="footerActionClass"
          @click="emit('logout')"
        >
          <AppLucideIcon name="i-lucide-log-out" :size="16" class="transition-transform duration-200 group-hover:-translate-x-0.5" />
          Sign out
        </button>
      </div>
    </div>
  </aside>
</template>
