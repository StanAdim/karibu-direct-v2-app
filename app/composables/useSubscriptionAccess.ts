/**
 * Presentation gate for an inactive organisation subscription.
 * Access itself still comes from `workspace.access_granted`, which the API
 * already computes. This composable only decides which screens to show.
 */
export function useSubscriptionAccess() {
  const billing = useSubscriptionStore()
  const auth = useAuthStore()
  const route = useRoute()
  const { can, organization } = useOrgAccess()

  const ready = computed(() => billing.workspaceLoaded)

  const inactive = computed(() =>
    ready.value
    && billing.workspace != null
    && billing.workspace.access_granted === false
  )

  const renewalNeeded = computed(() =>
    inactive.value
    && !auth.isAdmin
    && ['expired', 'cancelled', 'past_due'].includes(billing.workspace?.status || '')
  )

  const subscriptionHold = computed(() => inactive.value && !renewalNeeded.value && !auth.isAdmin)

  const allowedRoute = computed(() => isSubscriptionAllowedPath(route.path))

  const gatePending = computed(() =>
    !auth.isAdmin && !ready.value && !allowedRoute.value
  )

  const blocked = computed(() => subscriptionHold.value && !allowedRoute.value)

  const onCheckout = computed(() => route.path.startsWith('/organizer/billing/checkout'))

  const showBanner = computed(() =>
    (subscriptionHold.value && allowedRoute.value && !onCheckout.value) || renewalNeeded.value
  )

  const canManageBilling = computed(() => can('org.billing.manage'))

  const canViewBilling = computed(() => can('org.billing.view') || canManageBilling.value)

  const organizationName = computed(() => organization.value?.organization_name || null)

  return {
    ready,
    inactive,
    subscriptionHold,
    renewalNeeded,
    allowedRoute,
    gatePending,
    blocked,
    showBanner,
    canManageBilling,
    canViewBilling,
    organizationName,
    workspace: computed(() => billing.workspace)
  }
}
