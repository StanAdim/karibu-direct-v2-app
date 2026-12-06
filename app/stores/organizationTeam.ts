import { defineStore } from 'pinia'
import type { TeamOverview } from '~/types'
import { unwrapResource } from '~/utils/unwrapApiResource'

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
    await api.post('/organizer/team/invitations', payload)
    await fetchOverview()
  }

  async function updateMember(memberId: string, payload: { role?: string; event_ids?: string[] }) {
    await api.patch(`/organizer/team/members/${memberId}`, payload)
    await fetchOverview()
  }

  async function revokeMember(memberId: string) {
    await api.delete(`/organizer/team/members/${memberId}`)
    await fetchOverview()
  }

  async function revokeInvitation(invitationId: string) {
    await api.delete(`/organizer/team/invitations/${invitationId}`)
    await fetchOverview()
  }

  return {
    overview,
    loading,
    fetchOverview,
    invite,
    updateMember,
    revokeMember,
    revokeInvitation
  }
})
