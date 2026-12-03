<script setup lang="ts">
import { useDark } from '@vueuse/core'
import { getFullName } from '~/types'
import UserAccountMenu from '~/components/common/UserAccountMenu.vue'
import ToastContainer from '~/components/common/ToastContainer.vue'

const { user, logout } = useAuth()
const route = useRoute()
const config = useRuntimeConfig()
const isMobileSidebarOpen = ref(false)
const isDark = useDark()
const adminHeaderSearch = useState<string>('adminHeaderSearch', () => '')

const brandName = computed(() => config.public.appName || 'KaribuDirect')
const adminDashboardPath = '/admin/dashboard'

watch(
  () => route.path,
  (path) => {
    const keepSearch =
      path.startsWith('/admin/events')
      || path.startsWith('/admin/users')
      || path.startsWith('/admin/analytics')
      || path.startsWith('/admin/finances')
      || path.startsWith('/admin/roles')
      || path.startsWith('/admin/settings')
      || path.startsWith('/admin/profile')
      || path.startsWith('/admin/organizer-applications')
      || path.startsWith('/admin/activity')
      || path.startsWith('/admin/registrations')
      || path.startsWith('/admin/health')
      || path.startsWith('/admin/master-data')
    if (!keepSearch) {
      adminHeaderSearch.value = ''
    }
  }
)

const headerSearchPlaceholder = computed(() => {
  if (route.path.startsWith('/admin/events')) {
    return 'Search events, organizers...'
  }
  if (route.path.startsWith('/admin/users')) {
    return 'Search for users, emails, or IDs...'
  }
  if (route.path.startsWith('/admin/finances')) {
    return 'Search transactions, entities...'
  }
  if (route.path.startsWith('/admin/analytics')) {
    return 'Filter analytics by event or organiser...'
  }
  if (route.path.startsWith('/admin/settings')) {
    return 'Search configurations...'
  }
  if (route.path.startsWith('/admin/master-data')) {
    return 'Search catalogs, values, locations...'
  }
  if (route.path.startsWith('/admin/organizer-applications')) {
    return 'Search applications, organizations, emails…'
  }
  if (route.path.startsWith('/admin/roles')) {
    return 'Search roles...'
  }
  if (route.path.startsWith('/admin/activity')) {
    return 'Filter by LOGIN, UUID, IP, or path...'
  }
  if (route.path.startsWith('/admin/registrations')) {
    return 'Search tickets, attendees, events...'
  }
  return 'Search users, events, applications...'
})

const adminStore = useAdminStore()

const navigationItems = computed(() => [
  { label: 'Dashboard', icon: 'i-lucide-layout-dashboard', to: adminDashboardPath, badge: 0 },
  { label: 'Users', icon: 'i-lucide-users', to: '/admin/users', badge: 0 },
  { label: 'Events', icon: 'i-lucide-calendar', to: '/admin/events', badge: adminStore.overview.pending_draft_events },
  { label: 'Organizer Applications', icon: 'i-lucide-building-2', to: '/admin/organizer-applications', badge: adminStore.overview.pending_organizer_applications },
  { label: 'Analytics', icon: 'i-lucide-chart-line', to: '/admin/analytics', badge: 0 },
  { label: 'Finances', icon: 'i-lucide-wallet', to: '/admin/finances', badge: adminStore.overview.pending_payments },
  { label: 'Registrations', icon: 'i-lucide-ticket', to: '/admin/registrations', badge: 0 },
  { label: 'Audit log', icon: 'i-lucide-history', to: '/admin/activity', badge: 0 },
  { label: 'Roles', icon: 'i-lucide-shield-check', to: '/admin/roles', badge: 0 },
  { label: 'Master Data', icon: 'i-lucide-database', to: '/admin/master-data', badge: 0 },
  { label: 'Health', icon: 'i-lucide-activity', to: '/admin/health', badge: adminStore.settings?.maintenance_mode ? 1 : 0 },
  { label: 'System Settings', icon: 'i-lucide-settings', to: '/admin/settings', badge: 0 }
])

onMounted(() => {
  void adminStore.fetchOverview()
  void adminStore.fetchSettings()
  void adminStore.fetchNotifications()
})

const userMenuItems = computed(() => [
  [{
    label: user.value ? getFullName(user.value) : 'Admin',
    slot: 'account',
    disabled: true
  }],
  [{
    label: 'Profile',
    icon: 'i-lucide-user',
    to: '/admin/profile'
  }, {
    label: 'Activity',
    icon: 'i-lucide-history',
    to: '/admin/profile/activity'
  }, {
    label: 'Settings',
    icon: 'i-lucide-settings',
    to: '/admin/settings'
  }],
  [{
    label: 'Sign out',
    icon: 'i-lucide-log-out',
    click: () => logout()
  }]
])

const moderatorSubtitle = computed(() => {
  if (user.value?.is_admin || user.value?.primary_role?.name === 'Admin') return 'Administrator'
  const role = user.value?.primary_role?.name
  if (role === 'Organizer') return 'Organizer'
  return 'Team member'
})

function isActiveRoute(path: string): boolean {
  if (path === adminDashboardPath) {
    return route.path === adminDashboardPath || route.path === '/admin'
  }
  return route.path === path || route.path.startsWith(`${path}/`)
}

function closeMobileSidebar() {
  isMobileSidebarOpen.value = false
}

function toggleColorMode() {
  isDark.value = !isDark.value
}
</script>

<template>
  <div class="min-h-screen bg-[#e8edf5] dark:bg-gray-950">
    <Transition name="fade">
      <div
        v-if="isMobileSidebarOpen"
        class="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-sm lg:hidden"
        @click="closeMobileSidebar"
      />
    </Transition>

    <!-- Sidebar -->
    <aside
      class="fixed left-0 top-0 z-50 flex h-full w-[272px] flex-col border-r border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:translate-x-0"
      :class="isMobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'"
    >
      <div class="px-4 pb-4 pt-6">
        <NuxtLink
          :to="adminDashboardPath"
          class="block"
          @click="closeMobileSidebar"
        >
          <p class="text-xl font-bold tracking-tight text-primary-600 dark:text-primary-400">
            {{ brandName }}
          </p>
          <p class="mt-1 text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400 dark:text-slate-500">
            Backoffice Admin
          </p>
        </NuxtLink>
      </div>

      <nav class="flex flex-1 flex-col gap-1 px-4">
        <NuxtLink
          v-for="item in navigationItems"
          :key="item.to"
          :to="item.to"
          :class="[
            'flex items-center gap-2 rounded-2xl px-3 py-2 text-sm font-semibold transition-colors',
            isActiveRoute(item.to)
              ? 'bg-white text-primary-600 shadow-md ring-1 ring-slate-200/80 dark:bg-slate-800 dark:text-primary-400 dark:ring-slate-700'
              : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800/80'
          ]"
          @click="closeMobileSidebar"
        >
          <AppLucideIcon
            :name="item.icon"
            :size="20"
            class="opacity-90"
          />
          <span class="min-w-0 flex-1 truncate">{{ item.label }}</span>
          <span
            v-if="item.badge"
            class="ml-auto inline-flex min-w-[1.25rem] items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white"
          >
            {{ item.badge > 99 ? '99+' : item.badge }}
          </span>
        </NuxtLink>
      </nav>

      <div class="mt-auto space-y-3 px-4 pb-6">
        <div class="rounded-2xl border border-slate-100 bg-slate-50/90 p-4 dark:border-slate-800 dark:bg-slate-800/50">
          <div class="flex items-center gap-3">
            <AppAvatar
              :src="user?.avatar"
              :alt="user ? getFullName(user) : 'Admin'"
              size="md"
              class="ring-2 ring-white dark:ring-slate-700"
            />
            <div class="min-w-0">
              <p class="truncate font-bold text-slate-900 dark:text-white">
                {{ user ? getFullName(user) : 'Admin User' }}
              </p>
              <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {{ moderatorSubtitle }}
              </p>
            </div>
          </div>
        </div>

        <div class="flex flex-col gap-1 border-t border-slate-100 pt-2 dark:border-slate-800">
          <a
            :href="`mailto:${adminStore.settings?.support_email || 'support@karibudirect.com'}`"
            class="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <AppLucideIcon
              name="i-lucide-life-buoy"
              :size="16"
            />
            Support
          </a>
          <button
            type="button"
            class="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            @click="logout"
          >
            <AppLucideIcon
              name="i-lucide-log-out"
              :size="16"
            />
            Logout
          </button>
        </div>
      </div>
    </aside>

    <!-- Main -->
    <div class="lg:pl-[272px]">
      <header class="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 px-4 py-3 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90 sm:px-5 lg:px-6">
        <div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div class="flex items-center gap-3 lg:hidden">
            <button
              type="button"
              class="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Open menu"
              @click="isMobileSidebarOpen = true"
            >
              <AppLucideIcon
                name="i-lucide-menu"
                :size="22"
              />
            </button>
          </div>

          <div class="min-w-0 flex-1">
            <AdminHeaderSearch :placeholder="headerSearchPlaceholder" />
          </div>

          <div class="flex flex-wrap items-center justify-end gap-2 sm:gap-3">
            <AdminNotificationsMenu />

            <button
              type="button"
              class="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              :title="isDark ? 'Light mode' : 'Dark mode'"
              @click="toggleColorMode"
            >
              <AppLucideIcon
                :name="isDark ? 'i-lucide-sun' : 'i-lucide-moon'"
                :size="22"
              />
            </button>

            <div class="hidden items-center gap-2 sm:flex">
              <span class="text-sm font-bold text-slate-700 dark:text-slate-200">Admin Profile</span>
              <UserAccountMenu
                :items="userMenuItems"
                :avatar-alt="user ? getFullName(user) : 'Admin'"
                :avatar-src="user?.avatar"
                :user-email="user?.email"
                subtitle="Admin"
              />
            </div>
            <div class="sm:hidden">
              <UserAccountMenu
                :items="userMenuItems"
                :avatar-alt="user ? getFullName(user) : 'Admin'"
                :avatar-src="user?.avatar"
                :user-email="user?.email"
                subtitle="Admin"
              />
            </div>
          </div>
        </div>
      </header>

      <div
        v-if="adminStore.settings?.maintenance_mode"
        class="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/40 dark:text-amber-200 sm:px-6"
      >
        Maintenance mode is on. Non-admin checkout is paused.
        <NuxtLink
          to="/admin/health"
          class="ml-2 font-bold underline"
        >Manage</NuxtLink>
      </div>
      <main class="min-h-[calc(100vh-5rem)] px-4 py-6 sm:px-5 lg:px-8 lg:py-8">
        <slot />
      </main>
    </div>

    <ToastContainer />
  </div>
</template>
