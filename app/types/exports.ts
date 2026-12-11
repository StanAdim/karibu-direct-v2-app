/** Contracts for the central export system (`/exports`). */

export type ExportFormat = 'xlsx' | 'csv' | 'pdf' | 'json'

export type ExportStatus =
  | 'pending'
  | 'queued'
  | 'processing'
  | 'completed'
  | 'failed'
  | 'cancelled'
  | 'expired'

export const EXPORT_ACTIVE_STATUSES: readonly ExportStatus[] = ['pending', 'queued', 'processing']

export type ExportColumnType =
  | 'text'
  | 'integer'
  | 'number'
  | 'money'
  | 'percent'
  | 'boolean'
  | 'date'
  | 'datetime'
  | string

export type ExportSensitivity = 'public' | 'pii' | 'financial' | 'restricted'

export type ExportFilterKind =
  | 'text'
  | 'select'
  | 'multiselect'
  | 'boolean'
  | 'date_range'
  | 'number_range'
  | 'id'
  | 'event'
  | 'organizer'
  | string

export type CsvDelimiter = 'comma' | 'semicolon' | 'tab' | 'pipe'

export interface ExportCatalogColumn {
  key: string
  label: string
  type: ExportColumnType
  sensitivity: ExportSensitivity
  default: boolean
  sortable: boolean
  aggregate: string | null
  description: string | null
}

export interface ExportCatalogFilter {
  key: string
  label: string
  kind: ExportFilterKind
  op: string
  options: Array<{ value: string, label: string }>
  description: string | null
}

export interface ExportCatalogDataset {
  key: string
  label: string
  group: string
  description: string | null
  module: string | null
  kind: 'records' | 'report' | string
  scope: 'platform' | 'tenant' | string
  tenant_private: boolean
  supports_selection: boolean
  date_field: string | null
  default_sort: Array<{ field: string, direction: 'asc' | 'desc' }>
  columns: ExportCatalogColumn[]
  filters: ExportCatalogFilter[]
}

export interface ExportCatalog {
  datasets: ExportCatalogDataset[]
  groups: string[]
  formats: ExportFormat[]
  csv_delimiters: CsvDelimiter[]
  default_timezone: string
  limits: {
    max_rows: number
    pdf_max_rows: number
    bulk_row_threshold: number
    max_selected_ids: number
    max_datasets_per_job: number
    max_active_per_user: number
    retention_hours: number
    max_retention_hours: number
  }
  permissions: {
    view: boolean
    create: boolean
    download: boolean
    delete: boolean
    manage: boolean
  }
  scope: 'platform' | 'tenant'
}

export interface ExportDateRange {
  field?: string | null
  from?: string | null
  to?: string | null
}

export interface ExportSelection {
  dataset: string
  columns?: string[] | null
  filters?: Record<string, unknown>
  search?: string | null
  sort?: Array<{ field: string, direction: 'asc' | 'desc' }>
  date_range?: ExportDateRange | null
  selected_ids?: string[] | null
  limit?: number | null
  sheet_name?: string | null
}

export interface ExportOptions {
  timezone?: string | null
  csv_delimiter?: CsvDelimiter
  csv_bom?: boolean
  csv_header?: boolean
  csv_include_totals?: boolean
  include_summary?: boolean
  include_totals?: boolean
  orientation?: 'landscape' | 'portrait'
}

export interface ExportRequest {
  name?: string | null
  format: ExportFormat
  datasets: ExportSelection[]
  options?: ExportOptions
  template_id?: string | null
  idempotency_key?: string | null
}

export interface ExportPreviewDataset {
  key: string
  dataset: string
  label: string
  sheet_name: string
  rows: number
  columns: Array<{ key: string, label: string, type: string }>
  sample: string[][]
  filters: Array<Record<string, unknown>> | Record<string, unknown>
}

export interface ExportPreview {
  format: ExportFormat
  name: string
  scope: string
  timezone: string
  total_rows: number
  datasets: ExportPreviewDataset[]
  warnings: string[]
  allowed: boolean
  blocked_reason: string | null
}

export interface ExportJob {
  id: string
  owner_id: string
  owner_name: string | null
  name: string
  format: ExportFormat
  scope_kind: string
  dataset_keys: string[]
  status: ExportStatus
  stage: string | null
  progress: number
  rows_total: number | null
  rows_processed: number
  row_counts: Record<string, unknown>
  file_name: string | null
  file_size: number | null
  content_type: string | null
  checksum_sha256: string | null
  attempt_count: number
  max_attempts: number
  error_code: string | null
  error_message: string | null
  cancel_requested: boolean
  retry_of_id: string | null
  template_id: string | null
  created_at: string
  started_at: string | null
  completed_at: string | null
  expires_at: string | null
  retention_hours: number
  download_count: number
  last_downloaded_at: string | null
  can_download: boolean
  can_retry: boolean
  can_cancel: boolean
  can_delete: boolean
  is_expired: boolean
  config: Record<string, unknown> | null
}

export interface ExportAuditEvent {
  id: string
  action: string
  actor_id: string | null
  detail: Record<string, unknown>
  ip_address: string | null
  created_at: string
}

export interface ExportTemplate {
  id: string
  name: string
  description: string | null
  format: ExportFormat
  scope_kind: string
  config: {
    datasets?: ExportSelection[]
    options?: ExportOptions
    [key: string]: unknown
  }
  is_shared: boolean
  is_system: boolean
  owner_id: string | null
  created_at: string | null
  can_edit: boolean
}

export interface ExportDownloadLink {
  url: string
  expires_at: string
  file_name: string | null
}

export interface ExportListFilters {
  status: ExportStatus | ''
  format: ExportFormat | ''
  q: string
  mine: boolean
}

export interface ExportPagination {
  total: number
  page: number
  size: number
  total_pages: number
}

/**
 * What a page hands to the shared export modal: which dataset, and the state of the
 * listing the user is looking at so "export what I see" is one click.
 */
export interface ExportLaunchContext {
  dataset: string
  /** Extra datasets the user may add in the same file (bulk export). */
  relatedDatasets?: string[]
  title?: string
  /** Suggested report name. */
  name?: string
  filters?: Record<string, unknown>
  search?: string | null
  dateRange?: ExportDateRange | null
  /** Ids ticked in the listing; enables "selected records only". */
  selectedIds?: string[]
  /** Event that scopes the listing (adds the `event_id` filter and locks it). */
  eventId?: string | null
  /** Events the user can pick from when the dataset has an event filter and none is locked. */
  eventOptions?: Array<{ value: string, label: string }>
  /** Columns pre-checked, in order. Falls back to the dataset defaults. */
  columns?: string[]
  format?: ExportFormat
}
