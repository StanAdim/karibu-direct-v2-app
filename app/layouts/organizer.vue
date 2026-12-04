<script setup lang="ts">
import { getFullName } from '~/types'
import type { OrganizerNavItem } from '~/types/organizer'
import UserAccountMenu from '~/components/common/UserAccountMenu.vue'
import ToastContainer from '~/components/common/ToastContainer.vue'
import OrganizerSidebar from '~/components/organizer/OrganizerSidebar.vue'
import OrganizerHeader from '~/components/organizer/OrganizerHeader.vue'

const config = useRuntimeConfig()
const { user, logout } = useAuth()
const route = useRoute()
const { isSidebarOpen, toggleSidebar } = useHubSidebar('organizer')
const isMobileSidebarOpen = ref(false)
const searchQuery = ref('')
const legalDialogKind = ref<'terms' | 'privacy' | null>(null)
const billing = useSubscriptionStore()

onMounted(() => {
  void billing.fetchWorkspace()
})

const billingAlert = computed(() => {
  const status = billing.workspace?.status
  if (status === 'suspended') {
    return 'Your subscription is suspended. Restore billing to keep publishing events.'
  }
  if (status === 'past_due' || status === 'expired') {
    return 'Your subscription needs attention. Renew to keep full organizer access.'
  }
  if (billing.workspace?.is_trial && billing.workspace.trial_days_remaining != null) {
    const days = billing.workspace.trial_days_remaining
    if (days <= 14) {
      return `Your free trial ends in ${days} day(s). Upgrade to keep full organizer access.`
    }
  }
  const usage = billing.workspace?.usage?.find(item => item.warning)
  if (usage) {
    return `${usage.label} is at ${usage.percent}% of your plan. Upgrade before you hit the limit.`
  }
  return null
})

const navigationItems: OrganizerNavItem[] = [
  { id: 'overview', label: 'Overview', icon: 'i-lucide-layout-dashboard', to: '/organizer/dashboard' },
  { id: 'account', label: 'My account', icon: 'i-lucide-user', to: '/organizer/organization' },
  { id: 'events', label: 'Events', icon: 'i-lucide-calendar', to: '/organizer/events' },
  { id: 'tickets', label: 'Tickets', icon: 'i-lucide-ticket', to: '/organizer/ticket-sales' },
  { id: 'attendees', label: 'Attendees', icon: 'i-lucide-users', to: '/organizer/participants' },
  { id: 'analytics', label: 'Analytics', icon: 'i-lucide-chart-line', to: '/organizer/analytics' },
  { id: 'payouts', label: 'Payouts', icon: 'i-lucide-wallet', to: '/organizer/payouts' },
  { id: 'payments', label: 'Payments', icon: 'i-lucide-credit-card', to: '/organizer/payments' },
  { id: 'billing', label: 'Billing', icon: 'i-lucide-badge-dollar-sign', to: '/organizer/billing' },
  { id: 'settings', label: 'Settings', icon: 'i-lucide-settings', to: '/organizer/settings' }
]

const userMenuItems = computed(() => [
  [{
    label: user.value ? getFullName(user.value) : 'Organizer',
    slot: 'account',
    disabled: true
  }],
  [{
    label: 'My Organization',
    icon: 'i-lucide-building',
    to: '/organizer/organization'
  }, {
    label: 'Profile',
    icon: 'i-lucide-user',
    to: '/organizer/profile'
  }, {
    label: 'Account settings',
    icon: 'i-lucide-user-cog',
    to: '/organizer/profile/setting'
  }, {
    label: 'Activity',
    icon: 'i-lucide-history',
    to: '/organizer/profile/activity'
  }, {
    label: 'Settings',
    icon: 'i-lucide-settings',
    to: '/organizer/settings'
  }],
  [{
    label: 'Sign out',
    icon: 'i-lucide-log-out',
    click: logout
  }]
])

function activePathForItem(item: OrganizerNavItem): string {
  if (item.id === 'overview') {
    return '/organizer/dashboard'
  }
  return item.to
}

function isActiveRoute(path: string): boolean {
  if (path === '/organizer/dashboard') {
    return route.path === '/organizer/dashboard' || route.path === '/organizer'
  }
  if (path === '/organizer/organization') {
    return route.path.startsWith('/organizer/organization')
      || route.path.startsWith('/organizer/profile')
  }
  return route.path.startsWith(path)
}

function closeMobileSidebar() {
  isMobileSidebarOpen.value = false
}

const pageTitle = computed(() => {
  if (route.path.startsWith('/organizer/profile/setting')) return 'Profile settings'
  if (route.path.startsWith('/organizer/profile')) return 'Profile'
  if (route.path.startsWith('/organizer/organization')) return 'My account'
  if (route.path.startsWith('/organizer/settings')) return 'Settings'
  if (route.path.startsWith('/organizer/analytics')) return 'Analytics'
  if (route.path.startsWith('/organizer/billing')) return 'Billing'
  if (route.path.startsWith('/organizer/payouts')) return 'Payouts'
  if (route.path.startsWith('/organizer/dashboard') || route.path === '/organizer') return 'Overview'
  const currentItem = navigationItems.find(item => isActiveRoute(activePathForItem(item)))
  return currentItem?.label || 'Overview'
})
</script>

<template>
  <div class="flex min-h-screen overflow-x-hidden bg-background-light dark:bg-background-dark">
    <button
      class="lg:hidden fixed top-3 left-3 z-50 p-2 bg-white dark:bg-slate-900 rounded-lg shadow-lg border border-slate-200 dark:border-slate-700"
      type="button"
      aria-label="Toggle sidebar"
      @click="isMobileSidebarOpen = !isMobileSidebarOpen"
    >
      <AppLucideIcon
        :name="isMobileSidebarOpen ? 'close' : 'menu'"
        class="text-xl text-slate-700 dark:text-slate-200"
      />
    </button>

    <Transition name="fade">
      <div
        v-if="isMobileSidebarOpen"
        class="lg:hidden fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-sm"
        aria-hidden="true"
        @click="closeMobileSidebar"
      />
    </Transition>

    <OrganizerSidebar
      :app-name="config.public.appName"
      :items="navigationItems"
      :is-sidebar-open="isSidebarOpen"
      :is-mobile-open="isMobileSidebarOpen"
      :active-path-for-item="activePathForItem"
      :is-active-route="isActiveRoute"
      :user="user"
      @toggle-collapse="toggleSidebar"
      @close-mobile="closeMobileSidebar"
      @logout="logout"
    />

    <main class="flex-1 flex flex-col min-w-0">
      <OrganizerHeader
        :title="pageTitle"
        v-model:search="searchQuery"
      >
        <template #actions>
          <UserAccountMenu
            :items="userMenuItems"
            :avatar-alt="user ? getFullName(user) : 'Organizer'"
            :avatar-src="user?.avatar"
            :user-email="user?.email"
            subtitle="Organizer"
          />
        </template>
      </OrganizerHeader>

      <div class="p-4 lg:p-6 space-y-4 flex-1">
        <NuxtLink
          v-if="billingAlert"
          to="/organizer/billing"
          class="block rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/40 dark:text-amber-100"
        >
          {{ billingAlert }}
        </NuxtLink>
        <slot />
      </div>

      <footer class="mt-auto p-4 lg:p-6 border-t border-slate-100 dark:border-slate-800 text-center">
        <p class="text-xs text-slate-400 font-medium">
          &copy; {{ new Date().getFullYear() }} {{ config.public.appName }}. Built for professional organizers.
          <button
            type="button"
            class="text-primary-500 ml-1 underline underline-offset-2"
            @click="legalDialogKind = 'terms'"
          >
            Terms of Service
          </button>
        </p>
      </footer>
    </main>

    <ToastContainer />

    <LegalDocumentDialog
      :model-value="legalDialogKind !== null"
      :kind="legalDialogKind ?? 'terms'"
      @update:model-value="(open) => { if (!open) legalDialogKind = null }"
    />
  </div>
</template>
