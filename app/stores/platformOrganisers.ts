import { defineStore } from 'pinia'
import { unwrapList, unwrapResource } from '~/utils/unwrapApiResource'
import type {
  OrganiserAction,
  OrganiserBulkResult,
  OrganiserCommunication,
  OrganiserCommunicationsResponse,
  OrganiserCreatePayload,
  OrganiserDashboard,
  OrganiserDirectoryFilters,
  OrganiserDirectoryResponse,
  OrganiserDirectoryRow,
  OrganiserEditPayload,
  OrganiserEventsResponse,
  OrganiserFacets,
  OrganiserGrant,
  OrganiserNote,
  OrganiserNotesResponse,
  OrganiserOverview,
  OrganiserPaginationMeta,
  OrganiserSubscriptionTab,
  OrganiserTimeline,
  OrganiserUsersTab
} from '~/types/platformOrganiser'
import { ACTION_META, buildQuery } from '~/utils/platformOrganiser'

const ROOT = '/platform/organisers'

export function defaultDirectoryFilters(): OrganiserDirectoryFilters {
  return {
    search: '',
    lifecycle: [],
    verified: '',
    country: '',
    organization_type: '',
    restricted: '',
    include_archived: false,
    sort: 'created_at',
    order: 'desc',
    page: 1,
    size: 20
  }
}

type Json = Record<string, unknown>

export const usePlatformOrganisersStore = defineStore('platformOrganisers', () => {
  const api = useApi()

  const rows = ref<OrganiserDirectoryRow[]>([])
  const pagination = ref<OrganiserPaginationMeta['pagination'] | null>(null)
  const facets = ref<OrganiserFacets | null>(null)
  const dashboard = ref<OrganiserDashboard | null>(null)
  const filters = ref<OrganiserDirectoryFilters>(defaultDirectoryFilters())
  const loadingList = ref(false)
  const loadingFacets = ref(false)
  const loadingDashboard = ref(false)
  const listError = ref<string | null>(null)

  const base = (id: string) => `${ROOT}/${id}`

  function resetFilters(): void {
    filters.value = defaultDirectoryFilters()
  }

  // ---- directory ------------------------------------------------------------------

  async function fetchDirectory(): Promise<void> {
    loadingList.value = true
    listError.value = null
    const f = filters.value
    const query = buildQuery({
      search: f.search.trim(),
      lifecycle: f.lifecycle,
      verified: f.verified,
      country: f.country,
      organization_type: f.organization_type,
      restricted: f.restricted,
      include_archived: f.include_archived ? true : undefined,
      sort: f.sort,
      order: f.order,
      page: f.page,
      size: f.size
    })
    try {
      const raw = await api.get<unknown>(`${ROOT}${query}`, { suppressErrorToast: true })
      const list = unwrapList<OrganiserDirectoryRow>(raw)
      rows.value = list.data
      pagination.value = (raw as Partial<OrganiserDirectoryResponse>).meta?.pagination ?? null
    }
    catch (error) {
      rows.value = []
      pagination.value = null
      listError.value = error instanceof Error ? error.message : 'Could not load organisers.'
      throw error
    }
    finally {
      loadingList.value = false
    }
  }

  async function fetchFacets(): Promise<OrganiserFacets | null> {
    loadingFacets.value = true
    try {
      facets.value = unwrapResource<OrganiserFacets>(await api.get(`${ROOT}/facets`))
      return facets.value
    }
    finally {
      loadingFacets.value = false
    }
  }

  async function fetchDashboard(params: { date_from?: string, date_to?: string, compare?: boolean } = {}): Promise<OrganiserDashboard> {
    loadingDashboard.value = true
    try {
      const query = buildQuery({
        date_from: params.date_from,
        date_to: params.date_to,
        compare: params.compare ? true : undefined
      })
      dashboard.value = unwrapResource<OrganiserDashboard>(await api.get(`${ROOT}/dashboard${query}`))
      return dashboard.value
    }
    finally {
      loadingDashboard.value = false
    }
  }

  // ---- create / edit --------------------------------------------------------------

  async function create(payload: OrganiserCreatePayload): Promise<{ id: string, lifecycle: string, invitation?: { sent: boolean, reason?: string | null } }> {
    return unwrapResource(await api.post(ROOT, payload))
  }

  async function fetchOverview(id: string): Promise<OrganiserOverview> {
    return unwrapResource<OrganiserOverview>(await api.get(base(id)))
  }

  async function update(id: string, payload: OrganiserEditPayload): Promise<OrganiserOverview> {
    return unwrapResource<OrganiserOverview>(await api.patch(base(id), payload))
  }

  async function resendInvitation(id: string, reason?: string): Promise<{ sent: boolean, reason?: string | null }> {
    return unwrapResource(await api.post(`${base(id)}/resend-invitation`, { reason: reason || null }))
  }

  // ---- lifecycle ------------------------------------------------------------------

  async function transition(
    id: string,
    action: OrganiserAction,
    body: Json = {}
  ): Promise<{ id: string, lifecycle: string, previous: string }> {
    return unwrapResource(await api.post(`${base(id)}/${ACTION_META[action].path}`, body))
  }

  async function saveRestrictions(id: string, restrictions: Record<string, boolean>, reason?: string): Promise<OrganiserOverview> {
    return unwrapResource(await api.put(`${base(id)}/restrictions`, { restrictions, reason: reason || null }))
  }

  async function bulk(action: string, ids: string[], extra: Json = {}): Promise<OrganiserBulkResult> {
    return unwrapResource(await api.post(`${ROOT}/bulk`, { action, ids, ...extra }))
  }

  // ---- users & access ---------------------------------------------------------------

  async function fetchUsers(id: string): Promise<OrganiserUsersTab> {
    return unwrapResource<OrganiserUsersTab>(await api.get(`${base(id)}/users`))
  }

  async function changeOwner(id: string, body: { new_owner_user_id: string, previous_owner_role: string, reason: string }): Promise<unknown> {
    return unwrapResource(await api.post(`${base(id)}/ownership`, body))
  }

  async function inviteMember(id: string, body: { email: string, role: string, reason?: string }): Promise<unknown> {
    return unwrapResource(await api.post(`${base(id)}/users/invitations`, body))
  }

  async function resendMemberInvitation(id: string, invitationId: string): Promise<unknown> {
    return unwrapResource(await api.post(`${base(id)}/users/invitations/${invitationId}/resend`, {}))
  }

  async function revokeMemberInvitation(id: string, invitationId: string, reason: string): Promise<unknown> {
    return unwrapResource(await api.post(`${base(id)}/users/invitations/${invitationId}/revoke`, { reason }))
  }

  async function updateMember(id: string, memberId: string, body: { role?: string, status?: string, reason: string }): Promise<unknown> {
    return unwrapResource(await api.patch(`${base(id)}/users/members/${memberId}`, body))
  }

  async function removeMember(id: string, memberId: string, reason: string): Promise<unknown> {
    return unwrapResource(await api.post(`${base(id)}/users/members/${memberId}/remove`, { reason }))
  }

  async function resetCredentials(id: string, userId: string, body: { reason: string, revoke_sessions: boolean }): Promise<unknown> {
    return unwrapResource(await api.post(`${base(id)}/users/${userId}/reset-credentials`, body))
  }

  // ---- events ------------------------------------------------------------------------

  async function fetchEvents(id: string, params: { status?: string, search?: string, page?: number, size?: number } = {}): Promise<OrganiserEventsResponse> {
    const raw = await api.get<unknown>(`${base(id)}/events${buildQuery(params)}`)
    const list = unwrapList<OrganiserEventsResponse['data'][number]>(raw)
    return { data: list.data, meta: (raw as OrganiserEventsResponse).meta }
  }

  // ---- subscription ------------------------------------------------------------------

  async function fetchSubscription(id: string): Promise<OrganiserSubscriptionTab> {
    return unwrapResource<OrganiserSubscriptionTab>(await api.get(`${base(id)}/subscription`))
  }

  async function subscriptionAction(id: string, action: 'assign' | 'change' | 'exception' | 'suspend' | 'restore' | 'trial', body: Json): Promise<unknown> {
    return unwrapResource(await api.post(`${base(id)}/subscription/${action}`, body))
  }

  // ---- activity -----------------------------------------------------------------------

  async function fetchActivity(id: string, params: { category?: string, page?: number, size?: number } = {}): Promise<OrganiserTimeline> {
    return unwrapResource<OrganiserTimeline>(await api.get(`${base(id)}/activity${buildQuery(params)}`))
  }

  // ---- notes / support -----------------------------------------------------------------

  async function fetchNotes(id: string, params: { kind?: string, status?: string, page?: number, size?: number } = {}): Promise<OrganiserNotesResponse> {
    const raw = await api.get<unknown>(`${base(id)}/notes${buildQuery(params)}`)
    const list = unwrapList<OrganiserNote>(raw)
    return { data: list.data, meta: (raw as OrganiserNotesResponse).meta }
  }

  async function createNote(id: string, body: Json): Promise<OrganiserNote> {
    return unwrapResource(await api.post(`${base(id)}/notes`, body))
  }

  async function updateNote(id: string, noteId: string, body: Json): Promise<OrganiserNote> {
    return unwrapResource(await api.patch(`${base(id)}/notes/${noteId}`, body))
  }

  // ---- communications --------------------------------------------------------------------

  async function fetchCommunications(id: string, params: { page?: number, size?: number } = {}): Promise<OrganiserCommunicationsResponse> {
    const raw = await api.get<unknown>(`${base(id)}/communications${buildQuery(params)}`)
    const list = unwrapList<OrganiserCommunication>(raw)
    return { data: list.data, meta: (raw as OrganiserCommunicationsResponse).meta }
  }

  async function sendCommunication(id: string, body: Json): Promise<unknown> {
    return unwrapResource(await api.post(`${base(id)}/communications`, body))
  }

  async function sendReminder(id: string, body: Json): Promise<unknown> {
    return unwrapResource(await api.post(`${base(id)}/reminders`, body))
  }

  async function sendAnnouncement(body: Json): Promise<unknown> {
    return unwrapResource(await api.post(`${ROOT}/announcements`, body))
  }

  // ---- support access ----------------------------------------------------------------------

  async function fetchGrants(id: string): Promise<OrganiserGrant[]> {
    return unwrapList<OrganiserGrant>(await api.get(`${base(id)}/support-access`)).data
  }

  async function grantSupportAccess(id: string, body: { purpose: string, hours: number }): Promise<OrganiserGrant> {
    return unwrapResource(await api.post(`${base(id)}/support-access`, body))
  }

  async function revokeSupportAccess(id: string, grantId: string): Promise<unknown> {
    return unwrapResource(await api.post(`${base(id)}/support-access/${grantId}/revoke`, {}))
  }

  return {
    rows,
    pagination,
    facets,
    dashboard,
    filters,
    loadingList,
    loadingFacets,
    loadingDashboard,
    listError,
    resetFilters,
    fetchDirectory,
    fetchFacets,
    fetchDashboard,
    create,
    fetchOverview,
    update,
    resendInvitation,
    transition,
    saveRestrictions,
    bulk,
    fetchUsers,
    changeOwner,
    inviteMember,
    resendMemberInvitation,
    revokeMemberInvitation,
    updateMember,
    removeMember,
    resetCredentials,
    fetchEvents,
    fetchSubscription,
    subscriptionAction,
    fetchActivity,
    fetchNotes,
    createNote,
    updateNote,
    fetchCommunications,
    sendCommunication,
    sendReminder,
    sendAnnouncement,
    fetchGrants,
    grantSupportAccess,
    revokeSupportAccess
  }
})
