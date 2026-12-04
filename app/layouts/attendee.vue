<script setup lang="ts">
import { computed } from 'vue'
import { getFullName } from '~/types'
import UserAccountMenu from '~/components/common/UserAccountMenu.vue'
import AttendeeSidebar from '~/components/attendee/AttendeeSidebar.vue'

type AccountMenuItem = {
  label: string
  icon?: string
  to?: string
  click?: () => void
  disabled?: boolean
  slot?: string
  type?: 'label'
}

const config = useRuntimeConfig()
const { user, logout } = useAuth()
const authStore = useAuthStore()
const organizerApplicationStore = useOrganizerApplicationStore()
const route = useRoute()
const router = useRouter()
const { isSidebarOpen, toggleSidebar } = useHubSidebar('attendee')
const isMobileSidebarOpen = ref(false)
const searchQuery = ref('')

const isExploreEventsIndex = computed(() => route.path === '/attendee/events')

watch(
  () => [route.path, route.query.q] as const,
  () => {
    if (!isExploreEventsIndex.value) return
    const q = route.query.q
    searchQuery.value = typeof q === 'string' ? q : Array.isArray(q) && typeof q[0] === 'string' ? q[0] : ''
  },
  { immediate: true },
)

function submitHeaderSearch(): void {
  const q = searchQuery.value.trim()
  if (isExploreEventsIndex.value) {
    const next = { ...route.query } as Record<string, string | string[] | undefined>
    if (q) next.q = q
    else delete next.q
    void router.replace({ path: '/attendee/events', query: next })
    return
  }
  void router.push({ path: '/attendee/events', query: q ? { q } : {} })
}

const mainNavItems = computed(() => {
  const base = [
    { id: 'overview', label: 'Dashboard', icon: 'i-lucide-layout-dashboard', to: '/attendee/dashboard' },
    { id: 'events', label: 'Explore Events', icon: 'i-lucide-compass', to: '/attendee/events' },
    { id: 'tickets', label: 'My Tickets', icon: 'i-lucide-ticket', to: '/attendee/tickets' },
    { id: 'saved', label: 'Saved Events', icon: 'i-lucide-heart', to: '/attendee/saved' },
    { id: 'calendar', label: 'Calendar', icon: 'i-lucide-calendar', to: '/attendee/schedule' }
  ]
  if (authStore.user?.primary_role?.name === 'Organizer') {
    return base
  }
  const hasApp = Boolean(organizerApplicationStore.application)
  const organizerItem = {
    id: 'organizer-apply',
    label: hasApp ? 'Organizer Application' : 'Become an Organizer',
    icon: 'i-lucide-briefcase',
    to: '/attendee/organizer/application' as const
  }
  return [...base, organizerItem]
})

onMounted(() => {
  if (import.meta.client && authStore.isAuthenticated && authStore.user?.primary_role?.name !== 'Organizer') {
    void organizerApplicationStore.fetchMine().catch(() => {})
  }
})

watch(
  () => route.path,
  (p) => {
    if (p.startsWith('/attendee/organizer') && authStore.user?.primary_role?.name !== 'Organizer') {
      void organizerApplicationStore.fetchMine().catch(() => {})
    }
  }
)

const accountNavItems = [
  { id: 'profile', label: 'Profile', icon: 'i-lucide-user', to: '/attendee/profile' },
  // { id: 'activity', label: 'Activity', icon: 'activity_history', to: '/attendee/profile/activity' }
]

const userMenuItems = computed((): AccountMenuItem[][] => [
  [{
    label: user.value ? getFullName(user.value) : 'Attendee',
    slot: 'account',
    disabled: true
  }],
  [{
    label: 'Profile',
    icon: 'i-lucide-user',
    to: '/attendee/profile'
  }, {
    label: 'Settings',
    icon: 'i-lucide-settings',
    to: '/attendee/profile/setting'
  }, {
    label: 'Activity',
    icon: 'i-lucide-history',
    to: '/attendee/profile/activity'
  }, {
    label: 'My Tickets',
    icon: 'i-lucide-ticket',
    to: '/attendee/tickets'
  }],
  [{
    label: 'Sign out',
    icon: 'i-lucide-log-out',
    click: () => logout()
  }]
])

function isActiveRoute(path: string): boolean {
  if (path === '/attendee/dashboard') {
    return route.path === '/attendee/dashboard' || route.path === '/attendee'
  }
  if (path === '/attendee/organizer/application') {
    return route.path.startsWith('/attendee/organizer')
  }
  return route.path.startsWith(path)
}

function closeMobileSidebar() {
  isMobileSidebarOpen.value = false
}

function isAccountNavActive(item: (typeof accountNavItems)[number]): boolean {
  const p = route.path.replace(/\/$/, '') || '/'
  if (item.id === 'profile') {
    return p === '/attendee/profile' || p.startsWith('/attendee/profile/activity')
  }
  if (item.id === 'activity') {
    return p.startsWith('/attendee/profile/activity')
  }
  return isActiveRoute(item.to)
}

const showReviewBanner = computed(() =>
  authStore.user?.primary_role?.name !== 'Organizer'
  && organizerApplicationStore.application?.status === 'UNDER_REVIEW'
)
</script>

<template>
  <div class="flex min-h-screen bg-slate-50 dark:bg-slate-950">
    <!-- Mobile menu button -->
    <button
      type="button"
      class="lg:hidden fixed top-3 left-3 z-50 p-2 bg-white dark:bg-slate-900 rounded-xl shadow-lg border border-slate-200 dark:border-slate-700"
      aria-label="Toggle menu"
      @click="isMobileSidebarOpen = !isMobileSidebarOpen"
    >
      <AppLucideIcon
        :name="isMobileSidebarOpen ? 'close' : 'menu'"
        class="text-slate-600 dark:text-slate-300 text-2xl"
      />
    </button>

    <!-- Mobile sidebar backdrop -->
    <Transition name="fade">
      <div
        v-if="isMobileSidebarOpen"
        class="lg:hidden fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-sm"
        aria-hidden="true"
        @click="closeMobileSidebar"
      />
    </Transition>

    <AttendeeSidebar
      :app-name="config.public.appName"
      :main-items="mainNavItems"
      :account-items="accountNavItems"
      :is-sidebar-open="isSidebarOpen"
      :is-mobile-open="isMobileSidebarOpen"
      :user="user"
      :is-active-route="isActiveRoute"
      :is-account-nav-active="isAccountNavActive"
      @toggle-collapse="toggleSidebar"
      @close-mobile="closeMobileSidebar"
      @logout="logout"
    />

    <!-- Main content -->
    <main class="flex-1 min-h-screen flex flex-col min-w-0">
      <!-- Header: search + actions -->
      <header class="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 lg:px-5 py-2.5 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div class="relative flex-1 min-w-0 order-2 sm:order-1 pl-12 sm:pl-0 max-w-full sm:max-w-md">
          <AppLucideIcon name="search" class="absolute left-0 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none hidden sm:inline ml-1 text-xl" />
          <input
            v-model="searchQuery"
            type="search"
            placeholder="Search events, venues, or bookings..."
            class="w-full bg-slate-100 dark:bg-slate-800 border-0 rounded-xl py-2 pl-10 pr-3 text-sm placeholder:text-slate-400 focus:ring-2 focus:ring-primary-500/20 outline-none"
            aria-label="Search events"
            @keydown.enter.prevent="submitHeaderSearch"
          >
        </div>

        <div class="flex items-center gap-2 sm:gap-3 order-1 sm:order-2 ml-auto">
          <button
            type="button"
            class="p-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl relative transition-colors"
            aria-label="Notifications"
          >
            <AppLucideIcon name="notifications" class="text-xl text-slate-600 dark:text-slate-400" />
            <span class="absolute top-2 right-2 size-2 bg-red-500 rounded-full border-2 border-white dark:border-slate-900" />
          </button>
          <button
            type="button"
            class="hidden sm:flex p-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
            aria-label="Help"
          >
            <AppLucideIcon name="help_outline" class="text-xl text-slate-600 dark:text-slate-400" />
          </button>
          <AppButton
            to="/attendee/events"
          >
            Find Events
          </AppButton>
          <UserAccountMenu
            :items="userMenuItems"
            :avatar-alt="user ? getFullName(user) : 'Attendee'"
            :avatar-src="user?.avatar"
            :user-email="user?.email"
            subtitle="Attendee"
          />
        </div>
      </header>

      <!-- Page content: consistent padding for all attendee routes -->
      <div class="p-3 sm:p-4 lg:p-5 flex-1 overflow-x-hidden">
        <div
          v-if="showReviewBanner"
          class="mb-4 rounded-2xl border border-blue-200 dark:border-blue-900/50 bg-blue-50/80 dark:bg-blue-950/25 px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4"
          role="status"
        >
          <div class="flex items-start gap-2 min-w-0">
            <AppLucideIcon name="info" class="text-blue-600 dark:text-blue-400 text-xl shrink-0 mt-0.5" />
            <p class="text-sm text-slate-800 dark:text-slate-100">
              <span class="font-semibold">Organizer application under review.</span>
              We will notify you when there is an update. You can track status on your application page.
            </p>
          </div>
          <AppButton
            to="/attendee/organizer/application"
            class="shrink-0 sm:ml-auto"
            size="sm"
          >
            View application
          </AppButton>
        </div>
        <slot />
      </div>
    </main>
  </div>
</template>
