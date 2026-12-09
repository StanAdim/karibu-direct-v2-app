import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import type {
  Checkpoint,
  CheckpointCreateInput,
  CheckpointScan,
  CheckpointScanPayload,
  CheckpointUpdateInput,
  NormalizedAppError
} from '~/types'
import { useApi } from '~/composables/useApi'
import { normalizeFetchError } from '~/utils/normalizeFetchError'
import { unwrapList, unwrapResource } from '~/utils/unwrapApiResource'

const SCAN_DEBOUNCE_MS = 800

export const useCheckpointStore = defineStore('checkpoint', () => {
  const api = useApi()

  /** Normalized map for O(1) access */
  const checkpointById = ref<Record<string, Checkpoint>>({})
  /** Checkpoints grouped by event (server order preserved per fetch). */
  const checkpointIdsByEvent = ref<Record<string, string[]>>({})
  const currentCheckpoint = ref<Checkpoint | null>(null)
  const lastScanResult = ref<CheckpointScan | null>(null)

  const loadingEventCheckpoints = ref(false)
  const loadingCheckpoint = ref(false)
  const loadingWrite = ref(false)
  const loadingScan = ref(false)

  const error = ref<NormalizedAppError | null>(null)
  /** Totals from the last full event fetch, including rows beyond the loaded page cap. */
  const eventListMeta = ref<Record<string, { total: number, loaded: number }>>({})

  const loading = computed(
    () =>
      loadingEventCheckpoints.value
      || loadingCheckpoint.value
      || loadingWrite.value
      || loadingScan.value
  )

  let fetchEventSeq = 0
  let fetchAllSeq = 0
  let lastScanKey = ''
  let lastScanAt = 0
  let inFlightScan: Promise<CheckpointScan | null> | null = null

  function setError(err: unknown | null): void {
    error.value = err ? normalizeFetchError(err) : null
  }

  function normalizeCheckpoint(checkpoint: Checkpoint): Checkpoint {
    const type = checkpoint.type || checkpoint.checkpoint_type || 'other'
    return {
      ...checkpoint,
      type,
      checkpoint_type: checkpoint.checkpoint_type || type,
      scan_count: checkpoint.scan_count ?? 0
    }
  }

  function mergeCheckpoints(eventId: string, list: Checkpoint[]): void {
    const ids: string[] = []
    const byId = { ...checkpointById.value }
    for (const c of list) {
      ids.push(c.id)
      byId[c.id] = normalizeCheckpoint(c)
    }
    checkpointById.value = byId
    checkpointIdsByEvent.value = {
      ...checkpointIdsByEvent.value,
      [eventId]: ids
    }
  }

  function readListMeta(meta: unknown, fallbackSize: number): { total: number, page: number, totalPages: number } {
    const root = meta && typeof meta === 'object' ? meta as Record<string, unknown> : {}
    const pagination = root.pagination && typeof root.pagination === 'object'
      ? root.pagination as Record<string, unknown>
      : root
    const total = Number(pagination.total ?? 0)
    const size = Number(pagination.size ?? pagination.per_page ?? fallbackSize) || fallbackSize
    const page = Number(pagination.page ?? 1) || 1
    const totalPages = Number(pagination.total_pages ?? pagination.last_page ?? 0)
      || (size > 0 ? Math.ceil(total / size) : 1)
    return { total: Number.isFinite(total) ? total : 0, page, totalPages: Math.max(totalPages, 1) }
  }

  function eventCheckpoints(eventId: string): Checkpoint[] {
    const ids = checkpointIdsByEvent.value[eventId] ?? []
    return ids.map(id => checkpointById.value[id]).filter(Boolean) as Checkpoint[]
  }

  async function fetchEventCheckpoints(eventId: string): Promise<Checkpoint[]> {
    const seq = ++fetchEventSeq
    loadingEventCheckpoints.value = true
    setError(null)
    try {
      const raw = await api.get<unknown>(`/checkpoints/event/${eventId}`)
      if (seq !== fetchEventSeq) {
        return eventCheckpoints(eventId)
      }
      const { data } = unwrapList<Checkpoint>(raw)
      mergeCheckpoints(eventId, data)
      return data
    }
    catch (e) {
      setError(e)
      throw e
    }
    finally {
      if (seq === fetchEventSeq) {
        loadingEventCheckpoints.value = false
      }
    }
  }

  /**
   * Loads every checkpoint page for an event (capped) so search and sort
   * can run on the full set the list endpoint returns.
   */
  async function fetchAllEventCheckpoints(eventId: string): Promise<Checkpoint[]> {
    const seq = ++fetchAllSeq
    loadingEventCheckpoints.value = true
    setError(null)
    const size = 100
    try {
      const raw = await api.get<unknown>(`/checkpoints/event/${eventId}`, {
        params: { page: 1, size }
      })
      if (seq !== fetchAllSeq) return eventCheckpoints(eventId)
      const first = unwrapList<Checkpoint>(raw)
      const meta = readListMeta(first.meta, size)
      let all = [...first.data]
      const lastPage = Math.min(meta.totalPages, 5)
      for (let page = 2; page <= lastPage; page++) {
        const nextRaw = await api.get<unknown>(`/checkpoints/event/${eventId}`, {
          params: { page, size }
        })
        if (seq !== fetchAllSeq) return eventCheckpoints(eventId)
        all = all.concat(unwrapList<Checkpoint>(nextRaw).data)
      }
      mergeCheckpoints(eventId, all)
      eventListMeta.value = {
        ...eventListMeta.value,
        [eventId]: { total: meta.total || all.length, loaded: all.length }
      }
      return all
    }
    catch (e) {
      setError(e)
      throw e
    }
    finally {
      if (seq === fetchAllSeq) {
        loadingEventCheckpoints.value = false
      }
    }
  }

  async function createCheckpoint(payload: CheckpointCreateInput): Promise<Checkpoint> {
    loadingWrite.value = true
    setError(null)
    try {
      const raw = await api.post<unknown>('/checkpoints/', payload)
      const created = normalizeCheckpoint(unwrapResource<Checkpoint>(raw))
      checkpointById.value = {
        ...checkpointById.value,
        [created.id]: created
      }
      const existing = checkpointIdsByEvent.value[payload.event_id] ?? []
      checkpointIdsByEvent.value = {
        ...checkpointIdsByEvent.value,
        [payload.event_id]: [...existing, created.id]
      }
      const previousMeta = eventListMeta.value[payload.event_id]
      if (previousMeta) {
        eventListMeta.value = {
          ...eventListMeta.value,
          [payload.event_id]: {
            total: previousMeta.total + 1,
            loaded: previousMeta.loaded + 1
          }
        }
      }
      return created
    }
    catch (e) {
      setError(e)
      throw e
    }
    finally {
      loadingWrite.value = false
    }
  }

  async function fetchCheckpoint(id: string): Promise<Checkpoint | null> {
    loadingCheckpoint.value = true
    setError(null)
    try {
      const raw = await api.get<unknown>(`/checkpoints/${id}`)
      const cp = normalizeCheckpoint(unwrapResource<Checkpoint>(raw))
      currentCheckpoint.value = cp
      checkpointById.value = { ...checkpointById.value, [cp.id]: cp }
      return cp
    }
    catch (e) {
      setError(e)
      currentCheckpoint.value = null
      return null
    }
    finally {
      loadingCheckpoint.value = false
    }
  }

  async function updateCheckpoint(id: string, payload: CheckpointUpdateInput): Promise<Checkpoint> {
    loadingWrite.value = true
    setError(null)
    try {
      const raw = await api.put<unknown>(`/checkpoints/${id}`, payload)
      const updated = normalizeCheckpoint(unwrapResource<Checkpoint>(raw))
      const previous = checkpointById.value[id]
      const merged = previous
        ? { ...previous, ...updated, scan_count: updated.scan_count ?? previous.scan_count }
        : updated
      checkpointById.value = { ...checkpointById.value, [updated.id]: merged }
      if (currentCheckpoint.value?.id === id) {
        currentCheckpoint.value = merged
      }
      return merged
    }
    catch (e) {
      setError(e)
      throw e
    }
    finally {
      loadingWrite.value = false
    }
  }

  async function deleteCheckpoint(id: string): Promise<void> {
    const existing = checkpointById.value[id]
    loadingWrite.value = true
    setError(null)
    try {
      await api.delete(`/checkpoints/${id}`)
      const { [id]: _removed, ...rest } = checkpointById.value
      checkpointById.value = rest
      if (existing) {
        const evId = existing.event_id
        const ids = (checkpointIdsByEvent.value[evId] ?? []).filter(x => x !== id)
        checkpointIdsByEvent.value = { ...checkpointIdsByEvent.value, [evId]: ids }
        const previousMeta = eventListMeta.value[evId]
        if (previousMeta) {
          eventListMeta.value = {
            ...eventListMeta.value,
            [evId]: {
              total: Math.max(0, previousMeta.total - 1),
              loaded: Math.max(0, previousMeta.loaded - 1)
            }
          }
        }
      }
      if (currentCheckpoint.value?.id === id) {
        currentCheckpoint.value = null
      }
    }
    catch (e) {
      setError(e)
      throw e
    }
    finally {
      loadingWrite.value = false
    }
  }

  /**
   * Debounces identical payloads and collapses parallel scans to a single request.
   * Returns null when the call was deduplicated (UI can ignore or show no-op).
   */
  async function scanCheckpoint(payload: CheckpointScanPayload): Promise<CheckpointScan | null> {
    const key = JSON.stringify(payload)
    const now = Date.now()

    if (inFlightScan && key === lastScanKey) {
      return inFlightScan
    }

    if (key === lastScanKey && now - lastScanAt < SCAN_DEBOUNCE_MS) {
      return Promise.resolve(null)
    }

    lastScanKey = key
    lastScanAt = now
    loadingScan.value = true
    setError(null)

    const run = (async () => {
      try {
        const raw = await api.post<unknown>('/checkpoints/scan', payload, {
          retry: { attempts: 3, delayMs: 400 }
        })
        const scan = unwrapResource<CheckpointScan>(raw)
        lastScanResult.value = scan
        const current = checkpointById.value[payload.checkpoint_id]
        if (current) {
          checkpointById.value = {
            ...checkpointById.value,
            [current.id]: { ...current, scan_count: (current.scan_count ?? 0) + 1 }
          }
        }
        return scan
      }
      catch (e) {
        setError(e)
        lastScanResult.value = null
        throw e
      }
      finally {
        loadingScan.value = false
        inFlightScan = null
      }
    })()

    inFlightScan = run
    return run
  }

  function clearCurrent(): void {
    currentCheckpoint.value = null
    lastScanResult.value = null
    setError(null)
  }

  function invalidateEvent(eventId: string): void {
    const ids = checkpointIdsByEvent.value[eventId] ?? []
    const { [eventId]: _removed, ...restEvents } = checkpointIdsByEvent.value
    checkpointIdsByEvent.value = restEvents
    const nextById = { ...checkpointById.value }
    for (const id of ids) {
      delete nextById[id]
    }
    checkpointById.value = nextById
    const { [eventId]: _meta, ...restMeta } = eventListMeta.value
    eventListMeta.value = restMeta
  }

  return {
    checkpointById,
    checkpointIdsByEvent,
    currentCheckpoint,
    lastScanResult,
    loadingEventCheckpoints,
    loadingCheckpoint,
    loadingWrite,
    loadingScan,
    loading,
    error,
    eventListMeta,
    eventCheckpoints,
    fetchEventCheckpoints,
    fetchAllEventCheckpoints,
    createCheckpoint,
    fetchCheckpoint,
    updateCheckpoint,
    deleteCheckpoint,
    scanCheckpoint,
    clearCurrent,
    invalidateEvent
  }
})
