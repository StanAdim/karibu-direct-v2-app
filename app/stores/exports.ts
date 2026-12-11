import { defineStore } from 'pinia'
import type {
  ExportAuditEvent,
  ExportCatalog,
  ExportDownloadLink,
  ExportJob,
  ExportListFilters,
  ExportPagination,
  ExportPreview,
  ExportRequest,
  ExportTemplate
} from '~/types'
import { unwrapResource } from '~/utils/unwrapApiResource'

export const DEFAULT_EXPORT_FILTERS: ExportListFilters = {
  status: '',
  format: '',
  q: '',
  mine: false
}

function listQuery(filters: ExportListFilters, page: number, size: number): string {
  const query = new URLSearchParams()
  query.set('page', String(page))
  query.set('size', String(size))
  if (filters.status) query.set('status', filters.status)
  if (filters.format) query.set('format', filters.format)
  if (filters.q.trim()) query.set('q', filters.q.trim())
  if (filters.mine) query.set('mine', 'true')
  return query.toString()
}

/**
 * The signed link is relative to the API host (`/api/v1/exports/download/<token>`).
 * Resolve it against the configured API origin so it also works when the app and the API
 * are served from different hosts.
 */
export function resolveDownloadUrl(path: string, apiBase: string): string {
  if (/^https?:\/\//i.test(path)) return path
  const origin = /^https?:\/\//i.test(apiBase)
    ? new URL(apiBase).origin
    : (typeof window !== 'undefined' ? window.location.origin : '')
  return `${origin}${path.startsWith('/') ? path : `/${path}`}`
}

/** Central export service: catalog, previews, jobs, history and downloads. */
export const useExportStore = defineStore('exports', () => {
  const api = useApi()

  const catalog = ref<ExportCatalog | null>(null)
  const catalogLoading = ref(false)
  const catalogError = ref<string | null>(null)

  const templates = ref<ExportTemplate[]>([])

  const exports = ref<ExportJob[]>([])
  const exportsLoading = ref(false)
  const pagination = ref<ExportPagination>({ total: 0, page: 1, size: 20, total_pages: 0 })

  const detail = ref<ExportJob | null>(null)
  const detailEvents = ref<ExportAuditEvent[]>([])
  const detailLoading = ref(false)

  const acting = ref(false)

  const canCreate = computed(() => Boolean(catalog.value?.permissions.create))
  const canView = computed(() => Boolean(catalog.value?.permissions.view))

  async function fetchCatalog(force = false): Promise<ExportCatalog | null> {
    if (catalog.value && !force) return catalog.value
    catalogLoading.value = true
    try {
      const raw = await api.get<ExportCatalog | { data: ExportCatalog }>('/exports/catalog', {
        suppressErrorToast: true
      })
      catalog.value = unwrapResource<ExportCatalog>(raw)
      catalogError.value = null
    }
    catch {
      catalogError.value = 'Exports are not available for your account.'
    }
    finally {
      catalogLoading.value = false
    }
    return catalog.value
  }

  async function fetchTemplates(): Promise<ExportTemplate[]> {
    const raw = await api.get<ExportTemplate[] | { data: ExportTemplate[] }>('/exports/templates', {
      suppressErrorToast: true
    })
    templates.value = unwrapResource<ExportTemplate[]>(raw) ?? []
    return templates.value
  }

  async function saveTemplate(body: {
    name: string
    description?: string | null
    format: ExportRequest['format']
    datasets: ExportRequest['datasets']
    options?: ExportRequest['options']
    is_shared?: boolean
  }): Promise<ExportTemplate> {
    const raw = await api.post<ExportTemplate | { data: ExportTemplate }>('/exports/templates', body)
    const created = unwrapResource<ExportTemplate>(raw)
    templates.value = [...templates.value, created]
    return created
  }

  async function deleteTemplate(templateId: string): Promise<void> {
    await api.delete(`/exports/templates/${templateId}`)
    templates.value = templates.value.filter(t => t.id !== templateId)
  }

  async function preview(request: ExportRequest): Promise<ExportPreview> {
    const raw = await api.post<ExportPreview | { data: ExportPreview }>('/exports/preview', request, {
      suppressErrorToast: true
    })
    return unwrapResource<ExportPreview>(raw)
  }

  async function create(request: ExportRequest): Promise<{ export: ExportJob, deduplicated: boolean }> {
    acting.value = true
    try {
      const raw = await api.post<
        { export: ExportJob, deduplicated: boolean } | { data: { export: ExportJob, deduplicated: boolean } }
      >('/exports', request)
      return unwrapResource<{ export: ExportJob, deduplicated: boolean }>(raw)
    }
    finally {
      acting.value = false
    }
  }

  async function fetchOne(exportId: string, silent = true): Promise<ExportJob> {
    const raw = await api.get<ExportJob | { data: ExportJob }>(`/exports/${exportId}`, {
      suppressErrorToast: silent
    })
    return unwrapResource<ExportJob>(raw)
  }

  async function fetchList(filters: ExportListFilters, page = 1, size = 20, silent = false): Promise<void> {
    if (!silent) exportsLoading.value = true
    try {
      const raw = await api.get<{
        data: ExportJob[]
        meta?: { pagination?: ExportPagination }
      }>(`/exports?${listQuery(filters, page, size)}`, { suppressErrorToast: silent })
      exports.value = raw.data ?? []
      pagination.value = raw.meta?.pagination ?? {
        total: exports.value.length,
        page,
        size,
        total_pages: 1
      }
    }
    finally {
      exportsLoading.value = false
    }
  }

  async function fetchDetail(exportId: string): Promise<ExportJob | null> {
    detailLoading.value = true
    try {
      const [job, events] = await Promise.all([
        fetchOne(exportId, false),
        api.get<ExportAuditEvent[] | { data: ExportAuditEvent[] }>(`/exports/${exportId}/events`, {
          suppressErrorToast: true
        }).catch(() => [] as ExportAuditEvent[])
      ])
      detail.value = job
      detailEvents.value = unwrapResource<ExportAuditEvent[]>(events) ?? []
      return job
    }
    finally {
      detailLoading.value = false
    }
  }

  function replaceInList(job: ExportJob) {
    exports.value = exports.value.map(item => (item.id === job.id ? job : item))
    if (detail.value?.id === job.id) detail.value = job
  }

  async function cancel(exportId: string): Promise<ExportJob> {
    acting.value = true
    try {
      const raw = await api.post<ExportJob | { data: ExportJob }>(`/exports/${exportId}/cancel`)
      const job = unwrapResource<ExportJob>(raw)
      replaceInList(job)
      return job
    }
    finally {
      acting.value = false
    }
  }

  async function retry(exportId: string): Promise<ExportJob> {
    acting.value = true
    try {
      const raw = await api.post<ExportJob | { data: ExportJob }>(`/exports/${exportId}/retry`)
      return unwrapResource<ExportJob>(raw)
    }
    finally {
      acting.value = false
    }
  }

  async function remove(exportId: string): Promise<void> {
    acting.value = true
    try {
      await api.delete(`/exports/${exportId}`)
      exports.value = exports.value.filter(item => item.id !== exportId)
      if (detail.value?.id === exportId) detail.value = null
    }
    finally {
      acting.value = false
    }
  }

  /**
   * Ask for a short-lived, single-use link and let the browser download it.
   * The link carries its own signature, so no cookies or headers are needed for the file request.
   */
  async function download(job: Pick<ExportJob, 'id' | 'file_name'>): Promise<void> {
    const config = useRuntimeConfig()
    const raw = await api.post<ExportDownloadLink | { data: ExportDownloadLink }>(
      `/exports/${job.id}/download-link`
    )
    const link = unwrapResource<ExportDownloadLink>(raw)
    const anchor = document.createElement('a')
    anchor.href = resolveDownloadUrl(link.url, String(config.public.apiBase))
    anchor.download = link.file_name || job.file_name || 'export'
    anchor.rel = 'noopener'
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
  }

  return {
    catalog,
    catalogLoading,
    catalogError,
    templates,
    exports,
    exportsLoading,
    pagination,
    detail,
    detailEvents,
    detailLoading,
    acting,
    canCreate,
    canView,
    fetchCatalog,
    fetchTemplates,
    saveTemplate,
    deleteTemplate,
    preview,
    create,
    fetchOne,
    fetchList,
    fetchDetail,
    cancel,
    retry,
    remove,
    download
  }
})
