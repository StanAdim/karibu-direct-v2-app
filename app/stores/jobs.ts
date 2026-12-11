import { defineStore } from 'pinia'
import type {
  JobActionResult,
  JobDefinition,
  JobDetail,
  JobListFilters,
  JobOverview,
  JobSchedule,
  JobStatusInfo,
  JobSummary
} from '~/types'
import { unwrapResource } from '~/utils/unwrapApiResource'

interface JobPagination {
  total: number
  page: number
  size: number
  total_pages: number
}

export const DEFAULT_JOB_FILTERS: JobListFilters = {
  status: [],
  queue: '',
  job_type: '',
  search: '',
  created_from: '',
  created_to: '',
  sort: 'created_at',
  order: 'desc'
}

function listQuery(filters: JobListFilters, page: number, size: number): string {
  const query = new URLSearchParams()
  query.set('page', String(page))
  query.set('size', String(size))
  for (const status of filters.status) query.append('status', status)
  if (filters.queue) query.set('queue', filters.queue)
  if (filters.job_type) query.set('job_type', filters.job_type)
  if (filters.search.trim()) query.set('search', filters.search.trim())
  if (filters.created_from) query.set('created_from', new Date(filters.created_from).toISOString())
  if (filters.created_to) query.set('created_to', new Date(filters.created_to).toISOString())
  query.set('sort', filters.sort)
  query.set('order', filters.order)
  return query.toString()
}

/** Admin job and queue management plus the owner-facing job status calls. */
export const useJobStore = defineStore('jobs', () => {
  const api = useApi()
  const notifications = useNotifications()

  const overview = ref<JobOverview | null>(null)
  const overviewLoading = ref(false)
  const overviewError = ref<string | null>(null)

  const jobs = ref<JobSummary[]>([])
  const jobsLoading = ref(false)
  const pagination = ref<JobPagination>({ total: 0, page: 1, size: 20, total_pages: 0 })

  const detail = ref<JobDetail | null>(null)
  const detailLoading = ref(false)

  const definitions = ref<JobDefinition[]>([])
  const schedules = ref<JobSchedule[]>([])

  const acting = ref(false)

  async function fetchOverview(silent = false): Promise<void> {
    if (!silent) overviewLoading.value = true
    try {
      const raw = await api.get<JobOverview | { data: JobOverview }>('/admin/jobs/overview', {
        suppressErrorToast: true
      })
      overview.value = unwrapResource<JobOverview>(raw)
      overviewError.value = null
    }
    catch {
      overviewError.value = 'Queue status is unavailable right now.'
    }
    finally {
      overviewLoading.value = false
    }
  }

  async function fetchJobs(filters: JobListFilters, page = 1, size = 20, silent = false): Promise<void> {
    if (!silent) jobsLoading.value = true
    try {
      const raw = await api.get<{
        data: JobSummary[]
        meta?: { pagination?: JobPagination }
      }>(`/admin/jobs?${listQuery(filters, page, size)}`, { suppressErrorToast: silent })
      jobs.value = raw.data ?? []
      pagination.value = raw.meta?.pagination ?? { total: jobs.value.length, page, size, total_pages: 1 }
    }
    finally {
      jobsLoading.value = false
    }
  }

  async function fetchDetail(jobId: string, silent = false): Promise<JobDetail | null> {
    if (!silent) detailLoading.value = true
    try {
      const raw = await api.get<JobDetail | { data: JobDetail }>(`/admin/jobs/${jobId}`, {
        suppressErrorToast: silent
      })
      detail.value = unwrapResource<JobDetail>(raw)
      return detail.value
    }
    finally {
      detailLoading.value = false
    }
  }

  async function fetchDefinitions(): Promise<void> {
    const raw = await api.get<JobDefinition[] | { data: JobDefinition[] }>('/admin/jobs/definitions', {
      suppressErrorToast: true
    })
    definitions.value = unwrapResource<JobDefinition[]>(raw) ?? []
  }

  async function fetchSchedules(): Promise<void> {
    const raw = await api.get<JobSchedule[] | { data: JobSchedule[] }>('/admin/jobs/schedules', {
      suppressErrorToast: true
    })
    schedules.value = unwrapResource<JobSchedule[]>(raw) ?? []
  }

  async function act(
    path: string,
    body: unknown,
    success: (result: JobActionResult) => string
  ): Promise<JobActionResult> {
    acting.value = true
    try {
      const raw = await api.post<JobActionResult | { data: JobActionResult }>(path, body)
      const result = unwrapResource<JobActionResult>(raw)
      notifications.success(success(result))
      return result
    }
    finally {
      acting.value = false
    }
  }

  const retry = (jobId: string) =>
    act(`/admin/jobs/${jobId}/retry`, undefined, () => 'Job queued again')

  const cancel = (jobId: string) =>
    act(`/admin/jobs/${jobId}/cancel`, undefined, result =>
      result.job?.status === 'processing' ? 'Cancellation requested' : 'Job cancelled')

  const retryFailed = (scope: { job_type?: string, queue?: string, limit?: number }) =>
    act('/admin/jobs/retry-failed', scope, result => `${result.affected} job(s) queued again`)

  const recover = () =>
    act('/admin/jobs/recover', undefined, () => 'Recovery pass finished')

  /** Status of a job the signed-in user started. */
  async function fetchMine(jobId: string): Promise<JobStatusInfo> {
    const raw = await api.get<JobStatusInfo | { data: JobStatusInfo }>(`/jobs/${jobId}`, {
      suppressErrorToast: true
    })
    return unwrapResource<JobStatusInfo>(raw)
  }

  async function cancelMine(jobId: string): Promise<void> {
    await api.post(`/jobs/${jobId}/cancel`)
  }

  /** Download a job's file. `admin` uses the RBAC-protected route, otherwise the owner route. */
  async function download(jobId: string, filename: string, admin = false): Promise<void> {
    const config = useRuntimeConfig()
    const path = admin ? `/admin/jobs/${jobId}/download` : `/jobs/${jobId}/download`
    const response = await fetch(`${config.public.apiBase}${path}`, { credentials: 'include' })
    if (!response.ok) {
      throw new Error(response.status === 404 ? 'This file is no longer available' : 'Could not download the file')
    }
    const blob = await response.blob()
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    link.click()
    URL.revokeObjectURL(url)
  }

  return {
    overview,
    overviewLoading,
    overviewError,
    jobs,
    jobsLoading,
    pagination,
    detail,
    detailLoading,
    definitions,
    schedules,
    acting,
    fetchOverview,
    fetchJobs,
    fetchDetail,
    fetchDefinitions,
    fetchSchedules,
    retry,
    cancel,
    retryFailed,
    recover,
    fetchMine,
    cancelMine,
    download
  }
})
