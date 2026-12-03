import type { UserRole } from '~/types'

/**
 * Role assignment must use IDs from `GET /roles/` (admin UI), not public env UUIDs.
 * Kept as an empty map so leftover callers do not ship backend role IDs to the browser.
 */
export function usePlatformRoleIds(): Record<UserRole, string> {
  return {
    Admin: '',
    Organizer: '',
    Attendee: ''
  }
}
