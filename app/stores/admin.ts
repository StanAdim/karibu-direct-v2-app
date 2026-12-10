import { defineStore } from 'pinia'
import type {
  ActivityLog,
  AdminFinance,
  AdminHealth,
  AdminNotifications,
  AdminOverview,
  AdminRegistrations,
  AdminSearchHit,
  EmailTemplateDefaults,
  PlatformSettings
} from '~/types'
import { useApi } from '~/composables/useApi'
import { unwrapResource } from '~/utils/unwrapApiResource'

const emptyOverview = (): AdminOverview => ({
  currency: 'TZS',
  total_revenue: 0,
  total_revenue_display: 'TSh 0',
  revenue_trend_percent: null,
  active_users: 0,
  users_active_hint: '',
  total_events: 0,
  live_events: 0,
  avg_ticket_price: 0,
  tickets_sold: 0,
  pending_organizer_applications: 0,
  pending_draft_events: 0,
  pending_payments: 0,
  series: [],
  login_series: [],
  pending_actions: [],
  regions: [],
  activity: []
})

export const useAdminStore = defineStore('adminOps', () => {
  const api = useApi()
  const overview = ref<AdminOverview>(emptyOverview())
  const overviewLoading = ref(false)
  const finances = ref<AdminFinance | null>(null)
  const financesLoading = ref(false)
  const settings = ref<PlatformSettings | null>(null)
  const settingsLoading = ref(false)
  const settingsSaving = ref(false)
  const searchHits = ref<AdminSearchHit[]>([])
  const searchLoading = ref(false)
  const notificationsInbox = ref<AdminNotifications>({ items: [], unread: 0 })
  const notificationsLoading = ref(false)
  const health = ref<AdminHealth | null>(null)
  const healthLoading = ref(false)
  const registrations = ref<AdminRegistrations | null>(null)
  const registrationsLoading = ref(false)
  const auditLogs = ref<ActivityLog[]>([])
  const auditLoading = ref(false)
  const auditPagination = ref({
    total: 0,
    page: 1,
    size: 20,
    total_pages: 1
  })

  let overviewInflight: Promise<void> | null = null

  function fetchOverview(): Promise<void> {
    if (overviewInflight) return overviewInflight
    overviewInflight = loadOverview().finally(() => {
      overviewInflight = null
    })
    return overviewInflight
  }

  async function loadOverview(): Promise<void> {
    overviewLoading.value = true
    try {
      const raw = await api.get<AdminOverview | { data: AdminOverview }>('/admin/overview', {
        suppressErrorToast: true
      })
      overview.value = unwrapResource(raw) || emptyOverview()
    }
    catch {
      overview.value = emptyOverview()
    }
    finally {
      overviewLoading.value = false
    }
  }

  async function fetchFinances(params?: {
    page?: number
    size?: number
    tx_type?: string
    status?: string
    search?: string
    days?: number
  }): Promise<void> {
    financesLoading.value = true
    try {
      const raw = await api.get<AdminFinance | { data: AdminFinance }>('/admin/finances', {
        params: {
          page: params?.page ?? 1,
          size: params?.size ?? 10,
          ...(params?.tx_type && params.tx_type !== 'all' ? { tx_type: params.tx_type } : {}),
          ...(params?.status && params.status !== 'all' ? { status: params.status } : {}),
          ...(params?.search ? { search: params.search } : {}),
          ...(params?.days ? { days: params.days } : {})
        },
        suppressErrorToast: true
      })
      finances.value = unwrapResource(raw)
    }
    catch {
      finances.value = null
    }
    finally {
      financesLoading.value = false
    }
  }

  async function fetchSettings(): Promise<PlatformSettings | null> {
    settingsLoading.value = true
    try {
      const raw = await api.get<PlatformSettings | { data: PlatformSettings }>('/admin/settings')
      settings.value = unwrapResource(raw)
      return settings.value
    }
    catch {
      settings.value = null
      return null
    }
    finally {
      settingsLoading.value = false
    }
  }

  async function saveSettings(payload: Partial<PlatformSettings>): Promise<PlatformSettings | null> {
    settingsSaving.value = true
    try {
      const raw = await api.put<PlatformSettings | { data: PlatformSettings }>('/admin/settings', payload)
      settings.value = unwrapResource(raw)
      return settings.value
    }
    finally {
      settingsSaving.value = false
    }
  }

  async function fetchEmailTemplateDefaults(): Promise<EmailTemplateDefaults | null> {
    try {
      const raw = await api.get<EmailTemplateDefaults | { data: EmailTemplateDefaults }>(
        '/admin/settings/email-templates/defaults',
        { suppressErrorToast: true }
      )
      return unwrapResource(raw)
    }
    catch {
      return null
    }
  }

  async function sendTestEmail(payload: {
    to_email: string
    template_id: string
    title: string
    subject: string
    body: string
  }): Promise<{ to_email: string; subject: string }> {
    const raw = await api.post<
      { to_email: string; subject: string } | { data: { to_email: string; subject: string } }
    >('/admin/settings/email-templates/test', payload)
    return unwrapResource(raw)
  }

  async function search(q: string): Promise<AdminSearchHit[]> {
    const query = q.trim()
    if (query.length < 2) {
      searchHits.value = []
      return []
    }
    searchLoading.value = true
    try {
      const raw = await api.get<{ query: string; results: AdminSearchHit[] } | { data: { query: string; results: AdminSearchHit[] } }>(
        '/admin/search',
        { params: { q: query }, suppressErrorToast: true }
      )
      const data = unwrapResource(raw)
      searchHits.value = data?.results ?? []
      return searchHits.value
    }
    catch {
      searchHits.value = []
      return []
    }
    finally {
      searchLoading.value = false
    }
  }

  function clearSearch(): void {
    searchHits.value = []
  }

  let notificationsInflight: Promise<void> | null = null

  function fetchNotifications(): Promise<void> {
    if (notificationsInflight) return notificationsInflight
    notificationsInflight = loadNotifications().finally(() => {
      notificationsInflight = null
    })
    return notificationsInflight
  }

  async function loadNotifications(): Promise<void> {
    notificationsLoading.value = true
    try {
      const raw = await api.get<AdminNotifications | { data: AdminNotifications }>(
        '/admin/notifications',
        { suppressErrorToast: true }
      )
      notificationsInbox.value = unwrapResource(raw) || { items: [], unread: 0 }
    }
    catch {
      notificationsInbox.value = { items: [], unread: 0 }
    }
    finally {
      notificationsLoading.value = false
    }
  }

  async function fetchHealth(): Promise<void> {
    healthLoading.value = true
    try {
      const raw = await api.get<AdminHealth | { data: AdminHealth }>('/admin/health', {
        suppressErrorToast: true
      })
      health.value = unwrapResource(raw)
    }
    catch {
      health.value = null
    }
    finally {
      healthLoading.value = false
    }
  }

  async function fetchRegistrations(params?: {
    page?: number
    size?: number
    status?: string
    search?: string
  }): Promise<void> {
    registrationsLoading.value = true
    try {
      const raw = await api.get<AdminRegistrations | { data: AdminRegistrations }>(
        '/admin/registrations',
        {
          params: {
            page: params?.page ?? 1,
            size: params?.size ?? 15,
            ...(params?.status ? { status: params.status } : {}),
            ...(params?.search ? { search: params.search } : {})
          },
          suppressErrorToast: true
        }
      )
      registrations.value = unwrapResource(raw)
    }
    catch {
      registrations.value = null
    }
    finally {
      registrationsLoading.value = false
    }
  }

  async function fetchAuditLogs(params?: {
    page?: number
    size?: number
    action?: string
    status?: string
  }): Promise<void> {
    auditLoading.value = true
    try {
      const raw = await api.get<{
        data?: ActivityLog[]
        meta?: { pagination?: { total?: number; page?: number; size?: number; total_pages?: number } }
      }>('/activity-logs/', {
        params: {
          page: params?.page ?? 1,
          size: params?.size ?? 20,
          ...(params?.action ? { action: params.action } : {}),
          ...(params?.status ? { status: params.status } : {})
        },
        suppressErrorToast: true
      })
      auditLogs.value = Array.isArray(raw?.data) ? raw.data : []
      const p = raw?.meta?.pagination
      const total = Number(p?.total ?? 0)
      const size = Number(p?.size ?? params?.size ?? 20)
      const page = Number(p?.page ?? params?.page ?? 1)
      auditPagination.value = {
        total,
        page,
        size,
        total_pages: Number(p?.total_pages ?? Math.max(1, Math.ceil(total / size) || 1))
      }
    }
    catch {
      auditLogs.value = []
    }
    finally {
      auditLoading.value = false
    }
  }

  return {
    overview,
    overviewLoading,
    finances,
    financesLoading,
    settings,
    settingsLoading,
    settingsSaving,
    searchHits,
    searchLoading,
    notificationsInbox,
    notificationsLoading,
    health,
    healthLoading,
    registrations,
    registrationsLoading,
    auditLogs,
    auditLoading,
    auditPagination,
    fetchOverview,
    fetchFinances,
    fetchSettings,
    saveSettings,
    sendTestEmail,
    fetchEmailTemplateDefaults,
    search,
    clearSearch,
    fetchNotifications,
    fetchHealth,
    fetchRegistrations,
    fetchAuditLogs
  }
})
