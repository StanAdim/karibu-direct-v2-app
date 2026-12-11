import type { JobStatusInfo } from '~/types'
import { JOB_TERMINAL_STATUSES } from '~/types'

interface JobProgressOptions {
  /** Poll interval while the job runs. */
  intervalMs?: number
  /** Called once when the job reaches a terminal status. */
  onFinished?: (status: JobStatusInfo) => void
}

/**
 * Follows one background job started by the signed-in user.
 * Polls `GET /jobs/{id}` until the job finishes, then stops. Safe to call `track` again
 * for a new job; polling stops automatically when the component unmounts.
 */
export function useJobProgress(options: JobProgressOptions = {}) {
  const store = useJobStore()
  const intervalMs = options.intervalMs ?? 1500

  const jobId = ref<string | null>(null)
  const status = ref<JobStatusInfo | null>(null)
  const error = ref<string | null>(null)
  const downloading = ref(false)

  let timer: ReturnType<typeof setTimeout> | null = null
  let failures = 0
  let generation = 0

  const active = computed(() => Boolean(jobId.value) && !(status.value?.finished))
  const percent = computed(() => Math.max(0, Math.min(100, status.value?.progress ?? 0)))
  const failed = computed(() => status.value?.status === 'failed')
  const cancelled = computed(() => status.value?.status === 'cancelled')
  const completed = computed(() => status.value?.status === 'completed')
  const canDownload = computed(() => completed.value && Boolean(status.value?.artifact_name))

  function stop() {
    generation++
    if (timer) clearTimeout(timer)
    timer = null
  }

  async function poll(current: number) {
    if (!jobId.value || current !== generation) return
    try {
      const next = await store.fetchMine(jobId.value)
      if (current !== generation) return
      failures = 0
      error.value = null
      status.value = next
      if (next.finished || JOB_TERMINAL_STATUSES.includes(next.status)) {
        options.onFinished?.(next)
        return
      }
    }
    catch {
      failures++
      // A few network blips are normal; a job that vanished is not.
      if (failures >= 5) {
        error.value = 'We lost track of this job. Refresh the page to check on it.'
        return
      }
    }
    timer = setTimeout(() => void poll(current), Math.min(intervalMs * (1 + failures), 10_000))
  }

  function track(id: string) {
    stop()
    const current = generation
    jobId.value = id
    status.value = null
    error.value = null
    failures = 0
    void poll(current)
  }

  function reset() {
    stop()
    jobId.value = null
    status.value = null
    error.value = null
  }

  async function cancel() {
    if (!jobId.value) return
    await store.cancelMine(jobId.value)
    stop()
    track(jobId.value)
  }

  async function download(fallbackName = 'download') {
    if (!jobId.value || !canDownload.value) return
    downloading.value = true
    try {
      await store.download(jobId.value, status.value?.artifact_name || fallbackName)
    }
    catch (caught) {
      error.value = caught instanceof Error ? caught.message : 'Could not download the file'
    }
    finally {
      downloading.value = false
    }
  }

  onBeforeUnmount(stop)

  return {
    jobId,
    status,
    error,
    active,
    percent,
    failed,
    cancelled,
    completed,
    canDownload,
    downloading,
    track,
    reset,
    cancel,
    download
  }
}
