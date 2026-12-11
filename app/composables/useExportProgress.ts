import type { ExportJob } from '~/types'
import { EXPORT_ACTIVE_STATUSES } from '~/types'

interface ExportProgressOptions {
  intervalMs?: number
  onFinished?: (job: ExportJob) => void
}

/**
 * Follows one export job until it reaches a terminal status.
 * Polling backs off on errors and stops when the component unmounts.
 */
export function useExportProgress(options: ExportProgressOptions = {}) {
  const store = useExportStore()
  const intervalMs = options.intervalMs ?? 1500

  const job = ref<ExportJob | null>(null)
  const error = ref<string | null>(null)
  const downloading = ref(false)

  let timer: ReturnType<typeof setTimeout> | null = null
  let generation = 0
  let failures = 0

  const active = computed(() => Boolean(job.value) && EXPORT_ACTIVE_STATUSES.includes(job.value!.status))
  const percent = computed(() => Math.max(0, Math.min(100, job.value?.progress ?? 0)))
  const completed = computed(() => job.value?.status === 'completed')
  const failed = computed(() => job.value?.status === 'failed')
  const cancelled = computed(() => job.value?.status === 'cancelled')

  function stop() {
    generation++
    if (timer) clearTimeout(timer)
    timer = null
  }

  async function poll(current: number, id: string) {
    if (current !== generation) return
    try {
      const next = await store.fetchOne(id)
      if (current !== generation) return
      failures = 0
      error.value = null
      job.value = next
      if (!EXPORT_ACTIVE_STATUSES.includes(next.status)) {
        options.onFinished?.(next)
        return
      }
    }
    catch {
      failures++
      if (failures >= 5) {
        error.value = 'We lost track of this export. Open the Export Centre to check on it.'
        return
      }
    }
    timer = setTimeout(() => void poll(current, id), Math.min(intervalMs * (1 + failures), 10_000))
  }

  /** Start following `initial` (as returned when the export was created). */
  function track(initial: ExportJob) {
    stop()
    const current = generation
    job.value = initial
    error.value = null
    failures = 0
    if (EXPORT_ACTIVE_STATUSES.includes(initial.status)) {
      timer = setTimeout(() => void poll(current, initial.id), intervalMs)
    }
    else {
      options.onFinished?.(initial)
    }
  }

  function reset() {
    stop()
    job.value = null
    error.value = null
  }

  async function cancel() {
    if (!job.value) return
    const id = job.value.id
    job.value = await store.cancel(id)
    track(job.value)
  }

  async function download() {
    if (!job.value) return
    downloading.value = true
    try {
      await store.download(job.value)
    }
    catch (caught) {
      error.value = caught instanceof Error ? caught.message : 'Could not download the file'
    }
    finally {
      downloading.value = false
    }
  }

  onBeforeUnmount(stop)

  return { job, error, active, percent, completed, failed, cancelled, downloading, track, reset, cancel, download }
}
