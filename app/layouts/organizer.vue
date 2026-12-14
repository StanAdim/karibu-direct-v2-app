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
const { isSidebarOpen, toggleSidebar, contentOffsetClass } = useHubSidebar('organizer')
const isMobileSidebarOpen = ref(false)
const searchQuery = ref('')
const legalDialogKind = ref<'terms' | 'privacy' | null>(null)
const billing = useSubscriptionStore()
const governance = useGovernanceStore()
const {
  subscriptionHold,
  gatePending,
  blocked,
  showBanner
} = useSubscriptionAccess()

if (import.meta.client) {
  void billing.fetchWorkspace()
  void governance.fetchStatus().catch(() => {})
}

const billingAlert = computed(() => {
  if (subscriptionHold.value || gatePending.value) return null
  const status = billing.workspace?.status
  if (status === 'past_due' || status === 'expired' || status === 'cancelled') {
    return 'This term has ended. You can still run events that were already published. Renew or buy credits to publish new ones.'
  }
  const credits = billing.workspace?.credits
  if (credits && !credits.unlimited && credits.available === 0) {
    return 'Event credits are exhausted. Upgrade or buy credits before publishing another event.'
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

const { can, organization } = useOrgAccess()

function lockIfOperational(item: OrganizerNavItem): OrganizerNavItem {
  return subscriptionHold.value && isOperationalNavId(item.id)
    ? { ...item, restricted: true }
    : item
}

/** Builds a collapsible group; a lone child is shown directly, an empty group is dropped. */
function navGroup(
  id: string,
  label: string,
  icon: string,
  children: OrganizerNavItem[]
): OrganizerNavItem[] {
  const visible = children.map(lockIfOperational)
  if (!visible.length) return []
  if (visible.length === 1) return visible
  return [{
    id,
    label,
    icon,
    to: visible[0]!.to,
    accent: visible.some(child => child.accent),
    restricted: visible.every(child => child.restricted),
    children: visible
  }]
}

const navigationItems = computed<OrganizerNavItem[]>(() => {
  const events: OrganizerNavItem[] = []
  if (can('org.event.view')) {
    events.push({ id: 'events', label: 'All events', icon: 'i-lucide-calendar', to: '/organizer/events' })
  }
  if (can('org.registration.view')) {
    events.push({ id: 'booking-requests', label: 'Booking requests', icon: 'i-lucide-inbox', to: '/organizer/booking-requests' })
    events.push({ id: 'attendees', label: 'Attendees', icon: 'i-lucide-users', to: '/organizer/participants' })
  }

  const sales: OrganizerNavItem[] = []
  if (can('org.finance.view')) {
    sales.push({ id: 'tickets', label: 'Tickets', icon: 'i-lucide-ticket', to: '/organizer/ticket-sales' })
    sales.push({ id: 'payments', label: 'Payments', icon: 'i-lucide-credit-card', to: '/organizer/payments' })
    sales.push({ id: 'payouts', label: 'Payouts', icon: 'i-lucide-wallet', to: '/organizer/payouts' })
  }

  const insights: OrganizerNavItem[] = []
  if (can('org.analytics.view')) {
    insights.push({ id: 'analytics', label: 'Analytics', icon: 'i-lucide-chart-line', to: '/organizer/analytics' })
  }
  if (can('org.export.view')) {
    insights.push({ id: 'exports', label: 'Exports', icon: 'i-lucide-file-down', to: '/organizer/exports' })
  }

  const organization: OrganizerNavItem[] = []
  if (can('org.team.manage')) {
    organization.push({ id: 'team', label: 'Team', icon: 'i-lucide-users-round', to: '/organizer/team' })
  }
  if (can('org.billing.view')) {
    organization.push({
      id: 'billing',
      label: 'Billing',
      icon: 'i-lucide-badge-dollar-sign',
      to: '/organizer/billing',
      accent: subscriptionHold.value
    })
  }
  organization.push({ id: 'governance', label: 'Responsibilities', icon: 'i-lucide-scale', to: '/organizer/governance' })

  const items: OrganizerNavItem[] = [
    lockIfOperational({ id: 'overview', label: 'Overview', icon: 'i-lucide-layout-dashboard', to: '/organizer/dashboard' }),
    ...navGroup('group-events', 'Events', 'i-lucide-calendar-days', events),
    ...navGroup('group-sales', 'Sales', 'i-lucide-ticket', sales),
    ...navGroup('group-insights', 'Insights', 'i-lucide-pie-chart', insights)
  ]
  if (can('org.communications.manage')) {
    items.push(lockIfOperational({ id: 'communications', label: 'Communications', icon: 'i-lucide-megaphone', to: '/organizer/communications' }))
  }
  items.push(...navGroup('group-organization', 'Organization', 'i-lucide-building', organization))
  if (can('org.profile.view')) {
    items.push({ id: 'account', label: 'My account', icon: 'i-lucide-user', to: '/organizer/organization' })
  }
  return items
})

/** Flat list (groups expanded) for title lookup. */
const flatNavigationItems = computed(() =>
  navigationItems.value.flatMap(item => item.children ?? [item])
)

const userMenuItems = computed(() => [
  [{
    label: user.value ? getFullName(user.value) : 'Organizer',
    slot: 'account',
    disabled: true
  }],
  [{
    label: organization.value?.organization_name || 'My Organization',
    icon: 'i-lucide-building',
    to: '/organizer/organization'
  }, ...(can('org.team.manage') && !subscriptionHold.value
    ? [{
        label: 'Team',
        icon: 'i-lucide-users-round',
        to: '/organizer/team'
      }]
    : []), {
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
  if (blocked.value) return 'Subscription Inactive'
  if (route.path.startsWith('/organizer/profile/setting')) return 'Profile settings'
  if (route.path.startsWith('/organizer/profile')) return 'Profile'
  if (route.path.startsWith('/organizer/team')) return 'Team'
  if (route.path.startsWith('/organizer/organization')) return 'My account'
  if (route.path.startsWith('/organizer/analytics')) return 'Analytics'
  if (route.path.startsWith('/organizer/billing')) return 'Billing'
  if (route.path.startsWith('/organizer/payouts')) return 'Payouts'
  if (route.path.startsWith('/organizer/events')) return 'Events'
  if (route.path.startsWith('/organizer/dashboard') || route.path === '/organizer') return 'Overview'
  const currentItem = flatNavigationItems.value.find(item => isActiveRoute(activePathForItem(item)))
  return currentItem?.label || 'Overview'
})
</script>

<template>
  <div class="min-h-screen overflow-x-hidden bg-background-light dark:bg-background-dark">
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

    <main
      class="flex min-h-screen min-w-0 flex-col transition-[padding] duration-300"
      :class="contentOffsetClass"
    >
      <OrganizerHeader
        :title="pageTitle"
        :alert="showBanner || blocked ? null : billingAlert"
        alert-to="/organizer/billing"
        v-model:search="searchQuery"
      >
        <template #alerts>
          <VerificationBanner profile-path="/organizer/profile" />
        </template>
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
        <SubscriptionInactivePanel v-if="blocked" />
        <template v-else>
          <NuxtLink
            v-if="governance.status?.agreement_required"
            to="/organizer/governance"
            class="block rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/40 dark:text-amber-100"
          >
            Accept the tenant agreement before changing events, team access, content, or billing.
            KaribCon operates the platform; your organisation remains responsible for its events and commitments.
          </NuxtLink>
          <SubscriptionInactivePanel
            v-if="showBanner"
            mode="banner"
          />
          <slot />
        </template>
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
