import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type {
  AnnouncementRecord,
  AudiencePreview,
  DeliveryAnalytics,
  FailedDelivery,
  InboxNotification,
  MessageTemplate,
  NotificationPreferences,
  NotificationRule
} from '~/types/notification'

interface ListResponse<T> {
  success: boolean
  data: T
  meta?: {
    unread?: number
    pagination?: {
      total: number
      page: number
      size: number
      total_pages: number
      has_next: boolean
    }
  }
}

export const useNotificationCenterStore = defineStore('notificationCenter', () => {
  const api = useApi()
  const toast = useNotifications()
  const auth = useAuthStore()

  const items = ref<InboxNotification[]>([])
  const unread = ref(0)
  const loading = ref(false)
  const error = ref('')
  const page = ref(1)
  const hasNext = ref(false)
  const preferences = ref<NotificationPreferences | null>(null)
  const preferencesLoading = ref(false)
  const connected = ref(false)
  const announcements = ref<AnnouncementRecord[]>([])
  const templates = ref<MessageTemplate[]>([])
  const rules = ref<NotificationRule[]>([])

  const seen = new Set<string>()
  let source: EventSource | null = null
  let pollTimer: ReturnType<typeof setInterval> | null = null

  const inboxPath = computed(() => {
    if (auth.isAdmin) return '/admin/inbox'
    if (auth.isOrganizer) return '/organizer/notifications'
    return '/attendee/notifications'
  })

  function remember(notification: InboxNotification, announce: boolean) {
    if (seen.has(notification.id)) return
    seen.add(notification.id)
    items.value = [notification, ...items.value.filter(item => item.id !== notification.id)]
    if (!notification.read_at) unread.value += 1
    if (announce && (notification.priority === 'high' || notification.priority === 'urgent')) {
      toast.info({ title: notification.title, description: notification.body })
    }
  }

  let unreadInflight: Promise<void> | null = null
  let lastUnreadAt = 0
  const UNREAD_MIN_INTERVAL_MS = 5000

  /** Deduped + throttled so multiple mounts (bell, plugin, poll) share one request. */
  function fetchUnread(): Promise<void> {
    if (unreadInflight) return unreadInflight
    if (Date.now() - lastUnreadAt < UNREAD_MIN_INTERVAL_MS) return Promise.resolve()
    lastUnreadAt = Date.now()
    unreadInflight = api
      .get<ListResponse<{ unread: number }>>('/notifications/unread-count', { suppressErrorToast: true })
      .then((response) => {
        unread.value = response.data.unread
      })
      .finally(() => {
        unreadInflight = null
      })
    return unreadInflight
  }

  async function fetchInbox(params: Record<string, string | number | boolean> = {}, append = false) {
    loading.value = true
    error.value = ''
    try {
      const response = await api.get<ListResponse<InboxNotification[]>>('/notifications', { params })
      const rows = response.data || []
      rows.forEach(row => seen.add(row.id))
      items.value = append ? [...items.value, ...rows] : rows
      unread.value = response.meta?.unread ?? unread.value
      page.value = Number(params.page || 1)
      hasNext.value = Boolean(response.meta?.pagination?.has_next)
    }
    catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Could not load notifications'
    }
    finally {
      loading.value = false
    }
  }

  async function markRead(id: string) {
    const response = await api.post<ListResponse<InboxNotification>>(`/notifications/${id}/read`)
    const updated = response.data
    const current = items.value.find(item => item.id === id)
    if (current && !current.read_at) unread.value = Math.max(0, unread.value - 1)
    items.value = items.value.map(item => item.id === id ? updated : item)
  }

  async function markAllRead() {
    await api.post('/notifications/read-all')
    const now = new Date().toISOString()
    items.value = items.value.map(item => item.read_at ? item : { ...item, read_at: now })
    unread.value = 0
  }

  async function dismiss(id: string) {
    try {
      await api.post(`/notifications/${id}/dismiss`, undefined, { suppressErrorToast: true })
    }
    catch (cause) {
      const status = (cause as { statusCode?: number, status?: number }).statusCode
        ?? (cause as { status?: number }).status
      // Already dismissed/removed server-side: just drop it locally.
      if (status !== 404) {
        toast.error({ title: 'Error', description: 'Could not dismiss notification' })
        throw cause
      }
    }
    const current = items.value.find(item => item.id === id)
    if (current && !current.read_at) unread.value = Math.max(0, unread.value - 1)
    items.value = items.value.filter(item => item.id !== id)
  }

  async function fetchPreferences() {
    preferencesLoading.value = true
    try {
      const response = await api.get<ListResponse<NotificationPreferences>>('/notifications/preferences')
      preferences.value = response.data
    }
    finally {
      preferencesLoading.value = false
    }
  }

  async function savePreferences(body: NotificationPreferences) {
    const response = await api.put<ListResponse<NotificationPreferences>>('/notifications/preferences', body)
    preferences.value = response.data
    toast.success('Notification preferences saved')
  }

  function connect() {
    if (!import.meta.client || source || !auth.isAuthenticated) return
    const config = useRuntimeConfig()
    const base = String(config.public.apiBase || '').replace(/\/$/, '')
    source = new EventSource(`${base}/notifications/stream`, { withCredentials: true })
    source.onopen = () => {
      connected.value = true
    }
    source.onmessage = (event) => {
      if (!event.data) return
      try {
        const payload = JSON.parse(event.data) as { notification?: InboxNotification }
        if (payload.notification) remember(payload.notification, true)
      }
      catch {
        connected.value = false
      }
    }
    source.onerror = () => {
      connected.value = false
    }
    void fetchUnread().catch(() => {})
    if (!pollTimer) {
      pollTimer = setInterval(() => {
        void fetchUnread().catch(() => {})
      }, 45000)
    }
  }

  function disconnect() {
    source?.close()
    source = null
    connected.value = false
    if (pollTimer) {
      clearInterval(pollTimer)
      pollTimer = null
    }
  }

  async function fetchAnnouncements(params: Record<string, string | number | boolean> = {}) {
    const response = await api.get<ListResponse<AnnouncementRecord[]>>('/organizer/communications', { params })
    announcements.value = response.data || []
    return announcements.value
  }

  async function createAnnouncement(body: unknown, idempotencyKey?: string) {
    const response = await api.post<ListResponse<AnnouncementRecord>>(
      '/organizer/communications',
      body,
      idempotencyKey ? { headers: { 'Idempotency-Key': idempotencyKey } } : undefined
    )
    return response.data
  }

  async function fetchAnnouncement(id: string) {
    const response = await api.get<ListResponse<AnnouncementRecord>>(`/organizer/communications/${id}`)
    return response.data
  }

  async function previewAudience(body: unknown) {
    const response = await api.post<ListResponse<AudiencePreview>>('/organizer/communications/preview', body)
    return response.data
  }

  async function fetchTemplates() {
    const response = await api.get<ListResponse<MessageTemplate[]>>('/organizer/communications/templates')
    templates.value = response.data || []
  }

  async function saveTemplate(body: unknown, id?: string) {
    const response = id
      ? await api.put<ListResponse<MessageTemplate>>(`/organizer/communications/templates/${id}`, body)
      : await api.post<ListResponse<MessageTemplate>>('/organizer/communications/templates', body)
    await fetchTemplates()
    return response.data
  }

  async function fetchRules() {
    const response = await api.get<ListResponse<NotificationRule[]>>('/organizer/communications/rules')
    rules.value = response.data || []
  }

  async function saveRule(body: unknown) {
    const response = await api.post<ListResponse<NotificationRule>>('/organizer/communications/rules', body)
    await fetchRules()
    return response.data
  }

  async function cancelAnnouncement(id: string) {
    const response = await api.post<ListResponse<AnnouncementRecord>>(`/organizer/communications/${id}/cancel`)
    return response.data
  }

  async function broadcast(body: unknown) {
    const response = await api.post<ListResponse<AnnouncementRecord>>('/admin/communications/broadcasts', body)
    return response.data
  }

  async function fetchAnalytics() {
    const response = await api.get<ListResponse<DeliveryAnalytics>>('/admin/communications/analytics')
    return response.data
  }

  async function fetchFailedDeliveries(params?: { page?: number, size?: number, channel?: string }) {
    const response = await api.get<ListResponse<FailedDelivery[]>>('/admin/communications/failed-deliveries', {
      params
    })
    return {
      items: response.data || [],
      total: response.meta?.pagination?.total ?? 0
    }
  }

  return {
    items,
    unread,
    loading,
    error,
    page,
    hasNext,
    preferences,
    preferencesLoading,
    connected,
    announcements,
    templates,
    rules,
    inboxPath,
    fetchUnread,
    fetchInbox,
    markRead,
    markAllRead,
    dismiss,
    fetchPreferences,
    savePreferences,
    connect,
    disconnect,
    fetchAnnouncements,
    createAnnouncement,
    fetchAnnouncement,
    previewAudience,
    fetchTemplates,
    saveTemplate,
    fetchRules,
    saveRule,
    cancelAnnouncement,
    broadcast,
    fetchAnalytics,
    fetchFailedDeliveries
  }
})
