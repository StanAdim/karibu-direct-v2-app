import { defineStore } from 'pinia'
import type {
  BadgeBulkRequest,
  BadgeCategory,
  BadgeConfig,
  BadgeDetail,
  BadgeHistoryItem,
  BadgeOfflineEntry,
  BadgeRosterItem,
  BadgeTemplate,
  BadgeVerifyResult,
  JobStarted
} from '~/types'
import { unwrapList, unwrapResource } from '~/utils/unwrapApiResource'
import { normalizePagedMeta, type PagedMeta } from '~/utils/pagination'

const PACK_KEY = 'karibcon.badge.pack'
const QUEUE_KEY = 'karibcon.badge.queue'

export interface QueuedBadgeScan {
  client_scan_id: string
  code: string
  event_id?: string
  checkpoint_id?: string
  session_id?: string
  scanned_at: string
}

export const useBadgeStore = defineStore('badges', () => {
  const api = useApi()
  const config = ref<BadgeConfig | null>(null)
  const roster = ref<BadgeRosterItem[]>([])
  const rosterTotal = ref(0)
  const rosterPagination = ref<PagedMeta>({
    total: 0,
    page: 1,
    per_page: 20,
    last_page: 1
  })
  const mine = ref<BadgeDetail[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)

  async function fetchConfig(eventId: string): Promise<BadgeConfig> {
    loading.value = true
    error.value = null
    try {
      const raw = await api.get<unknown>(`/badges/events/${eventId}/config`)
      const data = unwrapResource<BadgeConfig>(raw)
      config.value = data
      return data
    }
    catch (err) {
      error.value = messageOf(err)
      throw err
    }
    finally {
      loading.value = false
    }
  }

  async function saveTemplate(eventId: string, body: Partial<BadgeTemplate> & { fields: BadgeTemplate['fields'] }, templateId?: string) {
    const raw = await api.put<unknown>(`/badges/events/${eventId}/templates`, body, {
      params: templateId ? { template_id: templateId } : undefined
    })
    return unwrapResource<BadgeTemplate>(raw)
  }

  async function uploadAsset(eventId: string, templateId: string, kind: 'logo' | 'background', file: File) {
    const form = new FormData()
    form.append('file', file)
    const raw = await api.post<unknown>(`/badges/events/${eventId}/templates/${templateId}/assets/${kind}`, form)
    return unwrapResource<BadgeTemplate>(raw)
  }

  async function saveCategory(eventId: string, body: { name: string, slug: string, color: string, sort_order?: number, is_default?: boolean }, categoryId?: string) {
    const raw = await api.put<unknown>(`/badges/events/${eventId}/categories`, body, {
      params: categoryId ? { category_id: categoryId } : undefined
    })
    return unwrapResource<BadgeCategory>(raw)
  }

  async function saveAccess(eventId: string, categoryId: string, rules: BadgeCategory['access']) {
    const raw = await api.put<unknown>(`/badges/events/${eventId}/categories/${categoryId}/access`, { rules })
    return unwrapResource<BadgeCategory>(raw)
  }

  async function fetchRoster(eventId: string, params: Record<string, string | number | undefined> = {}) {
    loading.value = true
    error.value = null
    try {
      const query: Record<string, string | number | boolean> = { page: 1, size: 20 }
      for (const [key, value] of Object.entries(params)) {
        if (value !== undefined && value !== '') query[key] = value
      }
      const raw = await api.get<unknown>(`/badges/events/${eventId}/roster`, { params: query })
      const list = unwrapList<BadgeRosterItem>(raw)
      roster.value = list.data
      const page = Number(query.page) || 1
      const size = Number(query.size) || 20
      rosterPagination.value = normalizePagedMeta(list.meta, {
        total: list.data.length,
        page,
        per_page: size,
        last_page: 1
      })
      rosterTotal.value = rosterPagination.value.total
      return list.data
    }
    catch (err) {
      error.value = messageOf(err)
      throw err
    }
    finally {
      loading.value = false
    }
  }

  async function generate(eventId: string, body: BadgeBulkRequest) {
    const raw = await api.post<unknown>(`/badges/events/${eventId}/generate`, body)
    return unwrapList<BadgeDetail>(raw).data
  }

  async function issue(eventId: string, body: BadgeBulkRequest) {
    const raw = await api.post<unknown>(`/badges/events/${eventId}/issue`, body)
    return unwrapList<BadgeDetail>(raw).data
  }

  async function revoke(eventId: string, badgeIds: string[], reason: string) {
    const raw = await api.post<unknown>(`/badges/events/${eventId}/revoke`, { badge_ids: badgeIds, reason })
    return unwrapList<BadgeDetail>(raw).data
  }

  async function replace(eventId: string, badgeId: string) {
    const raw = await api.post<unknown>(`/badges/events/${eventId}/badges/${badgeId}/replace`)
    return unwrapResource<BadgeDetail>(raw)
  }

  async function history(eventId: string, badgeId: string) {
    const raw = await api.get<unknown>(`/badges/events/${eventId}/badges/${badgeId}/history`)
    return unwrapList<BadgeHistoryItem>(raw).data
  }

  async function fetchMine() {
    loading.value = true
    error.value = null
    try {
      const raw = await api.get<unknown>('/badges/me')
      mine.value = unwrapList<BadgeDetail>(raw).data
      return mine.value
    }
    catch (err) {
      error.value = messageOf(err)
      throw err
    }
    finally {
      loading.value = false
    }
  }

  async function fetchMineOne(badgeId: string) {
    const raw = await api.get<unknown>(`/badges/me/${badgeId}`)
    return unwrapResource<BadgeDetail>(raw)
  }

  async function downloadPdf(path: string, filename: string) {
    const configRuntime = useRuntimeConfig()
    const response = await fetch(`${configRuntime.public.apiBase}${path}`, { credentials: 'include' })
    if (!response.ok) throw new Error('Could not download the badge PDF')
    const blob = await response.blob()
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    link.click()
    URL.revokeObjectURL(url)
  }

  /** Start rendering the print file in the background; follow it with `useJobProgress`. */
  async function startPrintJob(eventId: string, body: BadgeBulkRequest): Promise<JobStarted> {
    const raw = await api.post<JobStarted | { data: JobStarted }>(
      `/badges/events/${eventId}/print/async`,
      body
    )
    return unwrapResource<JobStarted>(raw)
  }

  async function printPdf(eventId: string, body: BadgeBulkRequest) {
    const configRuntime = useRuntimeConfig()
    const response = await fetch(`${configRuntime.public.apiBase}/badges/events/${eventId}/print`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    })
    if (!response.ok) throw new Error('Could not build the print file')
    const blob = await response.blob()
    const url = URL.createObjectURL(blob)
    window.open(url, '_blank', 'noopener')
  }

  async function verify(payload: {
    code: string
    event_id?: string
    checkpoint_id?: string
    session_id?: string
    record?: boolean
    client_scan_id?: string
    scanned_at?: string
    offline?: boolean
  }) {
    const raw = await api.post<unknown>('/badges/verify', payload, { suppressErrorToast: true })
    return unwrapResource<BadgeVerifyResult>(raw)
  }

  function readPack(eventId: string): BadgeOfflineEntry[] {
    if (!import.meta.client) return []
    try {
      const all = JSON.parse(localStorage.getItem(PACK_KEY) || '{}') as Record<string, BadgeOfflineEntry[]>
      return all[eventId] || []
    }
    catch {
      return []
    }
  }

  async function refreshOfflinePack(eventId: string) {
    const raw = await api.get<unknown>(`/badges/events/${eventId}/offline-pack`)
    const rows = unwrapList<BadgeOfflineEntry>(raw).data
    if (import.meta.client) {
      const all = JSON.parse(localStorage.getItem(PACK_KEY) || '{}') as Record<string, BadgeOfflineEntry[]>
      all[eventId] = rows
      localStorage.setItem(PACK_KEY, JSON.stringify(all))
    }
    return rows
  }

  function queueScan(scan: QueuedBadgeScan) {
    if (!import.meta.client) return
    const rows = readQueue()
    rows.push(scan)
    localStorage.setItem(QUEUE_KEY, JSON.stringify(rows))
  }

  function readQueue(): QueuedBadgeScan[] {
    if (!import.meta.client) return []
    try {
      return JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]') as QueuedBadgeScan[]
    }
    catch {
      return []
    }
  }

  async function syncQueue() {
    const rows = readQueue()
    if (!rows.length) return []
    const raw = await api.post<unknown>('/badges/verify/sync', {
      scans: rows.map(row => ({ ...row, record: true, offline: true }))
    })
    if (import.meta.client) localStorage.removeItem(QUEUE_KEY)
    return unwrapList<BadgeVerifyResult>(raw).data
  }

  function previewOffline(code: string, eventId?: string, checkpointId?: string): BadgeVerifyResult | null {
    if (!eventId) return null
    const match = readPack(eventId).find(row => row.qr_code === code.trim())
    if (!match) {
      return {
        allowed: false,
        result: 'invalid',
        message: 'This badge is not in the offline pack. Connect to refresh the door list.',
        scan_id: null,
        badge_id: null,
        registration_id: null,
        attendee_name: null,
        attendee_email: null,
        category_name: null,
        ticket_type_name: null,
        event_id: eventId,
        event_title: null,
        badge_status: null,
        checkpoint_id: checkpointId || null,
        checkpoint_name: null,
        session_id: null,
        scanned_at: new Date().toISOString(),
        scanned_by: null
      }
    }
    const scannable = match.status === 'issued' || match.status === 'printed' || match.status === 'reprinted'
    const permitted = match.unrestricted || !checkpointId || match.checkpoint_ids.includes(checkpointId)
    const allowed = scannable && permitted
    return {
      allowed,
      result: allowed ? 'allowed' : (scannable ? 'denied_access' : match.status),
      message: allowed
        ? 'Offline match. The scan will sync when the connection returns.'
        : 'Offline pack says this badge cannot enter here.',
      scan_id: null,
      badge_id: match.badge_id,
      registration_id: match.registration_id,
      attendee_name: match.attendee_name,
      attendee_email: null,
      category_name: match.category_name,
      ticket_type_name: null,
      event_id: match.event_id,
      event_title: match.event_title,
      badge_status: match.status,
      checkpoint_id: checkpointId || null,
      checkpoint_name: null,
      session_id: null,
      scanned_at: new Date().toISOString(),
      scanned_by: null
    }
  }

  return {
    config,
    roster,
    rosterTotal,
    rosterPagination,
    mine,
    loading,
    error,
    fetchConfig,
    saveTemplate,
    uploadAsset,
    saveCategory,
    saveAccess,
    fetchRoster,
    generate,
    issue,
    revoke,
    replace,
    history,
    fetchMine,
    fetchMineOne,
    downloadPdf,
    printPdf,
    startPrintJob,
    verify,
    refreshOfflinePack,
    queueScan,
    syncQueue,
    previewOffline,
    readQueue
  }
})

function messageOf(err: unknown): string {
  if (err && typeof err === 'object' && 'message' in err) return String((err as { message: string }).message)
  return 'Badge request failed'
}
