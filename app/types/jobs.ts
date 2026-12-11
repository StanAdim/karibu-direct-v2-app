/** Background job and queue contracts (`/admin/jobs`, `/jobs`). */

export type JobStatus =
  | 'pending'
  | 'queued'
  | 'processing'
  | 'retrying'
  | 'completed'
  | 'failed'
  | 'cancelled'

export const JOB_STATUSES: JobStatus[] = [
  'pending',
  'queued',
  'processing',
  'retrying',
  'completed',
  'failed',
  'cancelled'
]

export const JOB_TERMINAL_STATUSES: JobStatus[] = ['completed', 'failed', 'cancelled']

export interface JobEvent {
  id: string
  attempt: number
  event_type: string
  status: JobStatus | null
  message: string | null
  worker: string | null
  actor_id: string | null
  duration_ms: number | null
  detail: Record<string, unknown>
  created_at: string
}

export interface JobSummary {
  id: string
  job_type: string
  queue: string
  priority: number
  priority_label: string
  status: JobStatus
  progress: number
  stage: string | null
  attempt: number
  max_attempts: number
  owner_id: string | null
  entity_type: string | null
  entity_id: string | null
  schedule_name: string | null
  created_at: string
  available_at: string
  started_at: string | null
  completed_at: string | null
  duration_ms: number | null
  worker: string | null
  error_code: string | null
  error_message: string | null
  cancel_requested: boolean
  has_artifact: boolean
  can_retry: boolean
  can_cancel: boolean
}

export interface JobDetail extends JobSummary {
  description: string
  payload: Record<string, unknown>
  result: Record<string, unknown> | null
  error_type: string | null
  idempotency_key: string | null
  request_id: string | null
  timeout_seconds: number
  manual_retries: number
  publish_count: number
  queued_at: string | null
  last_heartbeat_at: string | null
  lease_expires_at: string | null
  artifact_name: string | null
  artifact_size: number | null
  artifact_expires_at: string | null
  events: JobEvent[]
}

/** What the person who started a job may see while waiting for it. */
export interface JobStatusInfo {
  id: string
  job_type: string
  status: JobStatus
  progress: number
  stage: string | null
  attempt: number
  max_attempts: number
  error_code: string | null
  created_at: string
  completed_at: string | null
  cancel_requested: boolean
  artifact_name: string | null
  artifact_size: number | null
  artifact_expires_at: string | null
  result: Record<string, unknown> | null
  finished: boolean
}

export interface QueueHealth {
  name: string
  broker_name: string
  description: string
  depth: number | null
  pending: number
  queued: number
  processing: number
  retrying: number
  failed_24h: number
  completed_24h: number
  oldest_waiting_seconds: number | null
  healthy: boolean
  issues: string[]
}

export interface WorkerInfo {
  hostname: string
  container: string | null
  queues: string[]
  concurrency: number | null
  started_at: string | null
  last_seen_seconds: number | null
}

export interface JobOverview {
  generated_at: string
  healthy: boolean
  broker_ok: boolean
  database_ok: boolean
  scheduler_alive: boolean
  relay_alive: boolean
  workers: WorkerInfo[]
  totals: Record<string, number>
  last_24h: Record<string, number>
  throughput_per_minute: number
  avg_duration_ms: number | null
  p95_duration_ms: number | null
  oldest_waiting_seconds: number | null
  queues: QueueHealth[]
  issues: string[]
  execution_mode: string
}

export interface JobDefinition {
  name: string
  queue: string
  description: string
  priority: number
  priority_label: string
  max_attempts: number
  timeout_seconds: number
  backoff_base_seconds: number
  backoff_max_seconds: number
  singleton: boolean
  secret: boolean
  retryable: boolean
  tags: string[]
}

export interface JobSchedule {
  name: string
  job_type: string
  description: string
  interval_seconds: number
  enabled: boolean
  last_run_at: string | null
  last_status: string | null
  next_run_at: string | null
}

export interface JobListFilters {
  status: JobStatus[]
  queue: string
  job_type: string
  search: string
  created_from: string
  created_to: string
  sort: 'created_at' | 'completed_at' | 'started_at' | 'duration_ms' | 'priority'
  order: 'asc' | 'desc'
}

export interface JobActionResult {
  affected: number
  job: JobSummary | null
  detail: Record<string, unknown>
}

/** Response of endpoints that start a background job (HTTP 202). */
export interface JobStarted {
  job_id: string
  count?: number
  already_running: boolean
}
