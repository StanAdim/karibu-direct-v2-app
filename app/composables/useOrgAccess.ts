import type { AuthOrganization, OrgPermission } from '~/types'

export function useOrgAccess() {
  const auth = useAuthStore()

  const organization = computed<AuthOrganization | null>(() => auth.user?.organization ?? null)

  const permissions = computed(() => new Set(organization.value?.permissions || []))

  const isOrgMember = computed(() => Boolean(organization.value?.organization_id) || auth.isOrganizer || auth.isAdmin)

  function can(permission: OrgPermission | string): boolean {
    if (auth.isAdmin) return true
    if (auth.isOrganizer && !organization.value) return true
    return permissions.value.has(permission)
  }

  function canAccessEvent(eventId: string): boolean {
    if (auth.isAdmin) return true
    const ids = organization.value?.event_ids
    if (ids == null) return true
    return ids.includes(eventId)
  }

  return {
    organization,
    permissions,
    isOrgMember,
    can,
    canAccessEvent
  }
}
