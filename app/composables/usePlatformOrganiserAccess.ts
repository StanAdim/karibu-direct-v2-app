/** Permission checks for the organiser management UI (mirrors the API's `organiser.*` permissions). */
export function usePlatformOrganiserAccess() {
  const auth = useAuthStore()
  const can = (permission: string): boolean => auth.hasPermission(`organiser.${permission}`)

  return {
    can,
    canView: computed(() => can('view')),
    canCreate: computed(() => can('create')),
    canUpdate: computed(() => can('update')),
    canExport: computed(() => can('export')),
    canManageUsers: computed(() => can('manage_users')),
    canManageSubscriptions: computed(() => can('manage_subscriptions')),
    canViewActivity: computed(() => can('view_activity')),
    canManageSupport: computed(() => can('manage_support')),
    /** Permission each lifecycle action needs. */
    canRun: (action: string): boolean => {
      switch (action) {
        case 'verify': return can('verify')
        case 'approve': return can('approve')
        case 'reject':
        case 'request_changes': return can('reject')
        case 'suspend': return can('suspend')
        case 'reinstate':
        case 'reactivate':
        case 'restore': return can('reactivate')
        case 'deactivate':
        case 'archive': return can('deactivate')
        default: return false
      }
    }
  }
}
