import type { AnalyticsAudience, AnalyticsQuery, AnalyticsSnapshot, AnalyticsTable } from '~/types'
import { normalizeFetchError } from '~/utils/normalizeFetchError'
import { unwrapResource } from '~/utils/unwrapApiResource'

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>
  }
  return null
}

function subscriptionUpgradeHref(error: unknown): string | null {
  const rec = asRecord(error)
  const data = asRecord(rec?.data)
  const details = asRecord(data?.details)
  const href = details?.upgrade_href
  return typeof href === 'string' && href.startsWith('/') ? href : null
}

function compactParams(query: AnalyticsQuery): Record<string, string | number> {
  const params: Record<string, string | number> = {}
  if (query.days) params.days = query.days
  if (query.event_id) params.event_id = query.event_id
  if (query.organizer_id) params.organizer_id = query.organizer_id
  if (query.registration_status) params.registration_status = query.registration_status
  if (query.participation_type) params.participation_type = query.participation_type
  if (query.group_by) params.group_by = query.group_by
  if (query.ticket_type_id) params.ticket_type_id = query.ticket_type_id
  return params
}

const MONEY_KPI_KEYS = new Set(['revenue', 'outstanding', 'refunds', 'platform_fees'])

export function useAnalyticsDashboard(audience: AnalyticsAudience) {
  const api = useApi()
  const config = useRuntimeConfig()
  const currency = useCurrencyStore()
  const snapshot = ref<AnalyticsSnapshot | null>(null)
  const table = ref<AnalyticsTable | null>(null)
  const loading = ref(false)
  const tableLoading = ref(false)
  const error = ref<string | null>(null)
  const upgradeHref = ref<string | null>(null)
  const query = reactive<AnalyticsQuery>({
    days: 90,
    group_by: 'day'
  })
  const page = ref(1)

  const basePath = audience === 'admin' ? '/admin/analytics' : '/organizer/analytics'

  async function loadSnapshot(): Promise<void> {
    loading.value = true
    error.value = null
    upgradeHref.value = null
    try {
      const raw = await api.get<AnalyticsSnapshot | { data: AnalyticsSnapshot }>(basePath, {
        params: compactParams(query),
        suppressErrorToast: true
      })
      snapshot.value = unwrapResource(raw)
    }
    catch (err: unknown) {
      snapshot.value = null
      error.value = normalizeFetchError(err).message || 'Unable to load analytics'
      upgradeHref.value = audience === 'organizer' ? subscriptionUpgradeHref(err) : null
    }
    finally {
      loading.value = false
    }
  }

  async function loadEventTable(): Promise<void> {
    tableLoading.value = true
    try {
      const raw = await api.get<AnalyticsTable | { data: AnalyticsTable }>(`${basePath}/events`, {
        params: { ...compactParams(query), page: page.value, size: 10 },
        suppressErrorToast: true
      })
      table.value = unwrapResource(raw)
    }
    catch {
      table.value = null
    }
    finally {
      tableLoading.value = false
    }
  }

  async function refresh(): Promise<void> {
    await Promise.all([loadSnapshot(), loadEventTable()])
  }

  async function downloadExport(format: 'csv' | 'xlsx'): Promise<void> {
    const url = new URL(`${config.public.apiBase}${basePath}/export`)
    const params = compactParams(query)
    Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, String(value)))
    url.searchParams.set('format', format)
    const response = await fetch(url.toString(), {
      credentials: 'include',
      headers: cookieAuthHeaders('GET')
    })
    if (!response.ok) {
      throw new Error('Export failed')
    }
    const blob = await response.blob()
    const objectUrl = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = objectUrl
    link.download = `${audience}-analytics.${format === 'xlsx' ? 'xls' : 'csv'}`
    link.click()
    URL.revokeObjectURL(objectUrl)
  }

  function kpi(key: string) {
    return snapshot.value?.kpis.find(item => item.key === key) ?? null
  }

  function kpis(keys: string[]) {
    const source = snapshot.value?.currency || 'TZS'
    return keys
      .map(kpi)
      .filter((item): item is NonNullable<typeof item> => item != null)
      .map((item) => {
        if (!MONEY_KPI_KEYS.has(item.key)) return item
        return { ...item, display: currency.formatDisplayAmount(item.value, source) }
      })
  }

  function breakdown(key: string) {
    return snapshot.value?.breakdowns[key] ?? []
  }

  function ranking(key: string) {
    return snapshot.value?.rankings[key] ?? []
  }

  return {
    snapshot,
    table,
    loading,
    tableLoading,
    error,
    upgradeHref,
    query,
    page,
    loadSnapshot,
    loadEventTable,
    refresh,
    downloadExport,
    kpi,
    kpis,
    breakdown,
    ranking
  }
}
