import { defineStore } from 'pinia'
import type {
  OrganizationProfile,
  OrganizerApplicationLogEntry,
  OrganizationDocumentKind,
  OrganizerDashboard
} from '~/types/organizer'
import { useOrganizerWorkspaceUpload } from '~/composables/useOrganizerWorkspaceUpload'
import { unwrapResource } from '~/utils/unwrapApiResource'

type ApiEnvelope<T> = { success?: boolean; data?: T; meta?: Record<string, unknown> }

export type OrganizerDashboardSummary = {
  totalEvents: number
  upcomingEvents: number
  liveEvents: number
  draftEvents: number
  publishedEvents: number
  archivedEvents: number
  ticketsSold: number
  revenue: number
  revenueDisplay: string
  currency: string
  revenueTrendPercent: number | null
  pendingCheckIns: number
  checkedIn: number
  pendingEditRequests: number
  orgStatusLabel: string
  organizationName: string | null
}

export const useOrganizerWorkspaceStore = defineStore('organizerWorkspace', () => {
  const api = useApi()
  const { uploadWorkspaceAsset } = useOrganizerWorkspaceUpload()

  const profile = ref<OrganizationProfile | null>(null)
  const workspaceLogs = ref<OrganizerApplicationLogEntry[]>([])
  const loadingProfile = ref(false)
  const profileLoaded = ref(false)
  const savingProfile = ref(false)
  const uploadProgress = ref<Partial<Record<OrganizationDocumentKind, number | null>>>({})
  const dashboardSummary = ref<OrganizerDashboardSummary | null>(null)
  const dashboard = ref<OrganizerDashboard | null>(null)
  const loadingDashboard = ref(false)

  async function fetchProfile(): Promise<OrganizationProfile | null> {
    loadingProfile.value = true
    try {
      const raw = await api.get<ApiEnvelope<OrganizationProfile>>('/organizer/profile', {
        suppressErrorToast: true
      })
      const envelope = raw as ApiEnvelope<OrganizationProfile> & {
        meta?: { logs?: OrganizerApplicationLogEntry[] }
      }
      const data = unwrapResource<OrganizationProfile>(raw)
      profile.value = data
      workspaceLogs.value = Array.isArray(envelope.meta?.logs) ? envelope.meta.logs : []
      profileLoaded.value = true
      return data
    }
    catch (err: unknown) {
      const code = (err as { statusCode?: number; status?: number })?.statusCode
        ?? (err as { status?: number })?.status
      if (code === 404) {
        profile.value = null
        workspaceLogs.value = []
        profileLoaded.value = true
        return null
      }
      throw err
    }
    finally {
      loadingProfile.value = false
    }
  }

  function mergeProfilePatch(patch: Partial<OrganizationProfile>): void {
    if (!profile.value) return
    profile.value = { ...profile.value, ...patch }
  }

  async function updateProfile(body: Record<string, unknown>): Promise<OrganizationProfile> {
    savingProfile.value = true
    try {
      const raw = await api.put<ApiEnvelope<OrganizationProfile>>('/organizer/profile', body)
      const data = unwrapResource<OrganizationProfile>(raw)
      profile.value = data
      return data
    }
    finally {
      savingProfile.value = false
    }
  }

  async function uploadAsset(
    file: File,
    kind: OrganizationDocumentKind
  ): Promise<void> {
    uploadProgress.value = { ...uploadProgress.value, [kind]: 0 }
    try {
      await uploadWorkspaceAsset(file, kind, (pct) => {
        uploadProgress.value = { ...uploadProgress.value, [kind]: pct }
      })
      await fetchProfile()
    }
    finally {
      const { [kind]: _removed, ...rest } = uploadProgress.value
      void _removed
      uploadProgress.value = rest
    }
  }

  function applyDashboard(data: OrganizerDashboard): void {
    dashboard.value = data
    dashboardSummary.value = {
      totalEvents: data.total_events,
      upcomingEvents: data.upcoming_events,
      liveEvents: data.live_events,
      draftEvents: data.draft_events,
      publishedEvents: data.published_events,
      archivedEvents: data.archived_events,
      ticketsSold: data.tickets_sold,
      revenue: data.revenue,
      revenueDisplay: data.revenue_display,
      currency: data.currency || 'TZS',
      revenueTrendPercent: data.revenue_trend_percent,
      pendingCheckIns: data.pending_check_ins,
      checkedIn: data.checked_in,
      pendingEditRequests: data.pending_edit_requests,
      orgStatusLabel: data.org_status_label,
      organizationName: data.organization_name ?? null
    }
  }

  async function refreshDashboardSummary(): Promise<void> {
    loadingDashboard.value = true
    try {
      const raw = await api.get<OrganizerDashboard | { data: OrganizerDashboard }>('/organizer/dashboard', {
        suppressErrorToast: true
      })
      applyDashboard(unwrapResource(raw))
    }
    finally {
      loadingDashboard.value = false
    }
  }

  function reset(): void {
    profile.value = null
    workspaceLogs.value = []
    profileLoaded.value = false
    dashboardSummary.value = null
    dashboard.value = null
  }

  return {
    profile,
    workspaceLogs,
    loadingProfile,
    profileLoaded,
    savingProfile,
    uploadProgress,
    dashboardSummary,
    dashboard,
    loadingDashboard,
    fetchProfile,
    updateProfile,
    mergeProfilePatch,
    uploadAsset,
    refreshDashboardSummary,
    reset
  }
})
