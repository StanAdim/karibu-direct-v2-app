<script setup lang="ts">
import { useDark } from '@vueuse/core'
import { getFullName } from '~/types'
import UserAccountMenu from '~/components/common/UserAccountMenu.vue'
import ToastContainer from '~/components/common/ToastContainer.vue'
import AdminSidebar from '~/components/admin/AdminSidebar.vue'

const { user, logout } = useAuth()
const route = useRoute()
const config = useRuntimeConfig()
const isMobileSidebarOpen = ref(false)
const { isSidebarOpen, toggleSidebar, contentOffsetClass } = useHubSidebar('admin')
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
      || path.startsWith('/admin/governance')
      || path.startsWith('/admin/activity')
      || path.startsWith('/admin/registrations')
      || path.startsWith('/admin/health')
      || path.startsWith('/admin/jobs')
      || path.startsWith('/admin/master-data')
      || path.startsWith('/admin/subscriptions')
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
  if (route.path.startsWith('/platform/organisers')) {
    return 'Search organisers, registration numbers, owners…'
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
  if (route.path.startsWith('/admin/jobs')) {
    return 'Search job type, ID, error, or entity...'
  }
  return 'Search users, events, applications...'
})

const adminStore = useAdminStore()

const navigationItems = computed(() => [
  { label: 'Dashboard', icon: 'i-lucide-layout-dashboard', to: adminDashboardPath, badge: 0 },
  { label: 'Users', icon: 'i-lucide-users', to: '/admin/users', badge: 0 },
  { label: 'Events', icon: 'i-lucide-calendar', to: '/admin/events', badge: adminStore.overview.pending_draft_events },
  { label: 'Organizer Applications', icon: 'i-lucide-building-2', to: '/admin/organizer-applications', badge: adminStore.overview.pending_organizer_applications },
  { label: 'Organisers', icon: 'i-lucide-building', to: '/platform/organisers', badge: 0 },
  { label: 'Tenant governance', icon: 'i-lucide-scale', to: '/admin/governance', badge: 0 },
  { label: 'Analytics', icon: 'i-lucide-chart-line', to: '/admin/analytics', badge: 0 },
  { label: 'Finances', icon: 'i-lucide-wallet', to: '/admin/finances', badge: adminStore.overview.pending_payments },
  { label: 'Subscriptions', icon: 'i-lucide-badge-dollar-sign', to: '/admin/subscriptions', badge: 0 },
  { label: 'Registrations', icon: 'i-lucide-ticket', to: '/admin/registrations', badge: 0 },
  { label: 'Communications', icon: 'i-lucide-megaphone', to: '/admin/communications', badge: 0 },
  { label: 'Audit log', icon: 'i-lucide-history', to: '/admin/activity', badge: 0 },
  { label: 'Export Centre', icon: 'i-lucide-file-down', to: '/admin/exports', badge: 0 },
  { label: 'Roles', icon: 'i-lucide-shield-check', to: '/admin/roles', badge: 0 },
  { label: 'Master Data', icon: 'i-lucide-database', to: '/admin/master-data', badge: 0 },
  { label: 'Currencies', icon: 'i-lucide-banknote', to: '/admin/currencies', badge: 0 },
  { label: 'Health', icon: 'i-lucide-activity', to: '/admin/health', badge: adminStore.settings?.maintenance_mode ? 1 : 0 },
  { label: 'Jobs & queues', icon: 'i-lucide-list-checks', to: '/admin/jobs', badge: 0 },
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

    <AdminSidebar
      :brand-name="brandName"
      :dashboard-path="adminDashboardPath"
      :items="navigationItems"
      :is-sidebar-open="isSidebarOpen"
      :is-mobile-open="isMobileSidebarOpen"
      :user="user"
      :role-label="moderatorSubtitle"
      :support-email="adminStore.settings?.support_email || 'support@karibudirect.com'"
      :maintenance-mode="Boolean(adminStore.settings?.maintenance_mode)"
      :is-active-route="isActiveRoute"
      @toggle-collapse="toggleSidebar"
      @close-mobile="closeMobileSidebar"
      @logout="logout"
    />

    <!-- Main -->
    <div
      class="transition-[padding] duration-300"
      :class="contentOffsetClass"
    >
      <header class="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 px-3 py-2 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90 sm:px-4 lg:px-5">
        <div class="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
          <div class="flex items-center gap-2 lg:hidden">
            <button
              type="button"
              class="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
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

          <div class="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
            <NotificationBell />
            <AdminNotificationsMenu />

            <button
              type="button"
              class="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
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
        class="border-b border-amber-200 bg-amber-50 px-3 py-1.5 text-sm font-semibold text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/40 dark:text-amber-200 sm:px-5"
      >
        Maintenance mode is on. Non-admin checkout is paused.
        <NuxtLink
          to="/admin/health"
          class="ml-2 font-bold underline"
        >Manage</NuxtLink>
      </div>
      <main class="min-h-[calc(100vh-4rem)] px-3 py-3 sm:px-4 lg:px-5 lg:py-4">
        <slot />
      </main>
    </div>

    <ToastContainer />
  </div>
</template>
