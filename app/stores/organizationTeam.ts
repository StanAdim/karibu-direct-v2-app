import { defineStore } from 'pinia'
import type { IssuedTeamInvitation, TeamInvitation, TeamMember, TeamOverview } from '~/types'
import { unwrapResource } from '~/utils/unwrapApiResource'

const quiet = { suppressErrorToast: true }

export const useOrganizationTeamStore = defineStore('organizationTeam', () => {
  const api = useApi()
  const overview = ref<TeamOverview | null>(null)
  const loading = ref(false)

  async function fetchOverview(): Promise<TeamOverview | null> {
    loading.value = true
    try {
      const response = await api.get<TeamOverview | { data: TeamOverview }>('/organizer/team')
      overview.value = unwrapResource(response)
      return overview.value
    }
    finally {
      loading.value = false
    }
  }

  async function invite(payload: { email: string; role: string; event_ids: string[] }) {
    const response = await api.post<IssuedTeamInvitation | { data: IssuedTeamInvitation }>(
      '/organizer/team/invitations',
      payload,
      quiet
    )
    await fetchOverview()
    return unwrapResource<IssuedTeamInvitation>(response)
  }

  async function resendInvitation(invitationId: string) {
    const response = await api.post<IssuedTeamInvitation | { data: IssuedTeamInvitation }>(
      `/organizer/team/invitations/${invitationId}/resend`,
      {},
      quiet
    )
    await fetchOverview()
    return unwrapResource<IssuedTeamInvitation>(response)
  }

  async function updateInvitation(
    invitationId: string,
    payload: { role?: string; event_ids?: string[] }
  ) {
    const response = await api.patch<TeamInvitation | { data: TeamInvitation }>(
      `/organizer/team/invitations/${invitationId}`,
      payload,
      quiet
    )
    await fetchOverview()
    return unwrapResource<TeamInvitation>(response)
  }

  async function updateMember(
    memberId: string,
    payload: { role?: string; event_ids?: string[]; status?: 'active' | 'suspended' }
  ) {
    const response = await api.patch<TeamMember | { data: TeamMember }>(
      `/organizer/team/members/${memberId}`,
      payload,
      quiet
    )
    await fetchOverview()
    return unwrapResource<TeamMember>(response)
  }

  async function revokeMember(memberId: string) {
    await api.delete(`/organizer/team/members/${memberId}`, quiet)
    await fetchOverview()
  }

  async function revokeInvitation(invitationId: string) {
    await api.delete(`/organizer/team/invitations/${invitationId}`, quiet)
    await fetchOverview()
  }

  return {
    overview,
    loading,
    fetchOverview,
    invite,
    resendInvitation,
    updateInvitation,
    updateMember,
    revokeMember,
    revokeInvitation
  }
})
