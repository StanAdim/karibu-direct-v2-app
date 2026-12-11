<script setup lang="ts">
import type { User } from '~/types'
import { getFullName } from '~/types'

export type AdminNavItem = {
  label: string
  icon: string
  to: string
  badge: number
}

const props = defineProps<{
  brandName: string
  dashboardPath: string
  items: AdminNavItem[]
  isSidebarOpen: boolean
  isMobileOpen: boolean
  user: User | null
  roleLabel: string
  supportEmail: string
  maintenanceMode: boolean
  isActiveRoute: (path: string) => boolean
}>()

const emit = defineEmits<{
  'toggle-collapse': []
  'close-mobile': []
  logout: []
}>()

const railExpanded = computed(() => props.isSidebarOpen || props.isMobileOpen)

const groups = computed(() => {
  const byTo = new Map(props.items.map(item => [item.to, item]))
  const pick = (paths: string[]) =>
    paths.map(path => byTo.get(path)).filter((item): item is AdminNavItem => Boolean(item))

  return [
    {
      id: 'operations',
      label: 'Operations',
      items: pick([
        props.dashboardPath,
        '/admin/users',
        '/admin/events',
        '/admin/organizer-applications',
        '/platform/organisers',
        '/admin/governance',
        '/admin/registrations'
      ])
    },
    {
      id: 'insights',
      label: 'Insights',
      items: pick([
        '/admin/analytics',
        '/admin/finances',
        '/admin/subscriptions',
        '/admin/activity',
        '/admin/exports'
      ])
    },
    {
      id: 'system',
      label: 'System',
      items: pick([
        '/admin/roles',
        '/admin/master-data',
        '/admin/currencies',
        '/admin/health',
        '/admin/jobs',
        '/admin/settings'
      ])
    }
  ].filter(group => group.items.length)
})

function itemClass(active: boolean) {
  return active
    ? 'border-l-[3px] border-l-primary-400 bg-primary-500/15 pl-[7px] text-white'
    : 'border-l-[3px] border-l-transparent text-slate-300/80 hover:bg-white/5 hover:text-white'
}

const footerLinkClass = [
  'group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium',
  'text-slate-400 transition-all duration-200 ease-out',
  'hover:-translate-y-px hover:bg-white/5 hover:text-white active:scale-[0.97]',
  'motion-reduce:transform-none'
].join(' ')
</script>

<template>
  <aside
    :class="[
      'fixed left-0 top-0 z-50 flex h-full flex-col',
      'w-[272px] transition-[width,transform] duration-300',
      isSidebarOpen ? 'lg:w-[272px]' : 'lg:w-[4.75rem]',
      'bg-[#0b1220] text-slate-100 shadow-[8px_0_32px_-12px_rgba(8,15,30,0.55)]',
      'lg:translate-x-0',
      isMobileOpen ? 'translate-x-0' : '-translate-x-full'
    ]"
  >
    <div
      :class="[
        'relative overflow-hidden pb-3 pt-4',
        railExpanded ? 'px-3' : 'px-2 lg:px-1.5'
      ]"
    >
      <div class="pointer-events-none absolute -right-8 -top-10 size-28 rounded-full bg-primary-500/20 blur-2xl" />
      <div :class="['relative flex items-start gap-2', railExpanded ? '' : 'lg:flex-col lg:items-center']">
        <NuxtLink
          :to="dashboardPath"
          class="group flex min-w-0 flex-1 items-start gap-3"
          :class="railExpanded ? '' : 'lg:flex-none lg:justify-center'"
          @click="emit('close-mobile')"
        >
          <span class="mt-0.5 flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-white/5 transition-transform duration-200 group-hover:scale-105 group-active:scale-95">
            <img
              src="/images/logo.png"
              alt=""
              width="36"
              height="36"
              class="size-9 object-cover"
            >
          </span>
          <span v-if="railExpanded" class="min-w-0">
            <span class="block truncate text-[17px] font-bold tracking-tight text-white">
              {{ brandName }}
            </span>
            <span class="mt-0.5 block text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-500">
              Backoffice
            </span>
          </span>
        </NuxtLink>
        <button
          v-if="railExpanded"
          type="button"
          class="hidden size-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-all duration-200 hover:bg-white/5 hover:text-white hover:scale-105 active:scale-95 lg:inline-flex"
          aria-label="Collapse sidebar"
          @click="emit('toggle-collapse')"
        >
          <AppLucideIcon name="chevron_left" class="text-sm" />
        </button>
      </div>

      <p
        v-if="maintenanceMode && railExpanded"
        class="relative mt-3 inline-flex items-center gap-1.5 rounded-md border border-amber-400/20 bg-amber-400/10 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-200"
      >
        <span class="size-1.5 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.9)]" />
        Maintenance on
      </p>
      <span
        v-else-if="maintenanceMode"
        class="relative mx-auto mt-2 hidden size-2 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.9)] lg:block"
        title="Maintenance on"
      />
    </div>

    <nav
      :class="[
        'flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pb-2 pt-0.5',
        railExpanded ? 'px-2.5' : 'px-2 lg:px-1.5'
      ]"
    >
      <div
        v-for="group in groups"
        :key="group.id"
        class="space-y-1"
      >
        <p
          v-if="railExpanded"
          class="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500"
        >
          {{ group.label }}
        </p>
        <div
          v-else
          class="mx-auto hidden h-px w-6 bg-white/10 lg:block"
        />
        <NuxtLink
          v-for="item in group.items"
          :key="item.to"
          :to="item.to"
          :title="item.label"
          :class="[
            'group relative flex items-center rounded-lg py-1.5 text-[13px] font-medium',
            'transition-all duration-200 ease-out will-change-transform',
            'hover:-translate-y-px active:scale-[0.97]',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-400/50',
            'motion-reduce:transform-none motion-reduce:transition-none',
            railExpanded ? 'gap-2 px-2' : 'justify-center px-1.5',
            itemClass(isActiveRoute(item.to))
          ]"
          @click="emit('close-mobile')"
        >
          <span class="relative shrink-0">
            <AppLucideIcon
              :name="item.icon"
              :size="16"
              :class="[
                'transition-transform duration-200 group-hover:scale-110',
                isActiveRoute(item.to) ? 'text-primary-300' : 'text-slate-400 group-hover:text-primary-300'
              ]"
            />
            <span
              v-if="item.badge && !railExpanded"
              class="absolute -right-1.5 -top-1 size-1.5 rounded-full bg-rose-500"
            />
          </span>
          <span v-if="railExpanded" class="min-w-0 flex-1 truncate">{{ item.label }}</span>
          <span
            v-if="item.badge && railExpanded"
            class="inline-flex min-w-[1.15rem] items-center justify-center rounded-md bg-rose-500/90 px-1 py-px text-[10px] font-bold text-white"
          >
            {{ item.badge > 99 ? '99+' : item.badge }}
          </span>
        </NuxtLink>
      </div>
    </nav>

    <div
      :class="[
        'mt-auto space-y-1.5 border-t border-white/10 py-2',
        railExpanded ? 'px-2.5' : 'px-1.5'
      ]"
    >
      <button
        v-if="!railExpanded"
        type="button"
        class="hidden w-full items-center justify-center rounded-lg p-2 text-slate-400 transition-all duration-200 hover:bg-white/5 hover:text-white hover:scale-105 active:scale-95 lg:flex"
        aria-label="Expand sidebar"
        @click="emit('toggle-collapse')"
      >
        <AppLucideIcon name="chevron_right" class="text-base" />
      </button>

      <div
        v-if="user && railExpanded"
        class="flex items-center gap-3 rounded-lg border border-white/10 bg-white/5 px-2.5 py-2.5"
      >
        <div class="relative shrink-0">
          <AppAvatar
            :src="user.avatar"
            :alt="user ? getFullName(user) : 'Admin'"
            size="sm"
            class="ring-1 ring-white/15"
          />
          <span class="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-[#0b1220] bg-emerald-400" />
        </div>
        <div class="min-w-0">
          <p class="truncate text-sm font-semibold text-white">
            {{ user ? getFullName(user) : 'Admin User' }}
          </p>
          <p class="truncate text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
            {{ roleLabel }}
          </p>
        </div>
      </div>
      <div
        v-else-if="user"
        class="hidden justify-center lg:flex"
        :title="user ? getFullName(user) : 'Admin'"
      >
        <div class="relative">
          <AppAvatar
            :src="user.avatar"
            :alt="user ? getFullName(user) : 'Admin'"
            size="sm"
            class="ring-1 ring-white/15"
          />
          <span class="absolute -bottom-0.5 -right-0.5 size-2 rounded-full border-2 border-[#0b1220] bg-emerald-400" />
        </div>
      </div>

      <a
        :href="`mailto:${supportEmail}`"
        :class="[footerLinkClass, railExpanded ? '' : 'lg:justify-center lg:px-0']"
        title="Support"
      >
        <AppLucideIcon
          name="i-lucide-life-buoy"
          :size="15"
          class="text-slate-500 transition-colors group-hover:text-primary-300"
        />
        <span v-if="railExpanded">Support</span>
      </a>
      <button
        type="button"
        :class="[footerLinkClass, railExpanded ? '' : 'lg:justify-center lg:px-0']"
        title="Logout"
        @click="emit('logout')"
      >
        <AppLucideIcon
          name="i-lucide-log-out"
          :size="15"
          class="text-slate-500 transition-colors group-hover:text-rose-300"
        />
        <span v-if="railExpanded">Logout</span>
      </button>
    </div>
  </aside>
</template>
