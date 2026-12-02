export interface PagedMeta {
  total: number
  page: number
  per_page: number
  last_page: number
}

export function toFiniteNumber(value: unknown, fallback: number): number {
  const num = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(num) ? num : fallback
}

export function extractPaginatedRows<T>(raw: unknown): { rows: T[]; meta: unknown } {
  if (Array.isArray(raw)) {
    return { rows: raw as T[], meta: undefined }
  }
  if (raw && typeof raw === 'object') {
    const o = raw as { data?: unknown; meta?: unknown }
    if (Array.isArray(o.data)) {
      return { rows: o.data as T[], meta: o.meta }
    }
  }
  return { rows: [], meta: undefined }
}

export function normalizePagedMeta(
  rawMeta: unknown,
  fallback: PagedMeta
): PagedMeta {
  if (!rawMeta || typeof rawMeta !== 'object') {
    return { ...fallback }
  }
  const m = rawMeta as Record<string, unknown>
  const nested = m.pagination as Record<string, unknown> | undefined
  const src = nested && typeof nested === 'object' ? nested : m

  const total = toFiniteNumber(src.total, fallback.total)
  const page = toFiniteNumber(src.page ?? src.current_page, fallback.page)
  const perPage = toFiniteNumber(src.size ?? src.per_page ?? src.perPage, fallback.per_page)

  let lastPage = toFiniteNumber(
    src.last_page ?? src.lastPage ?? src.total_pages,
    fallback.last_page
  )

  if (!Number.isFinite(lastPage) || lastPage < 1) {
    lastPage = Math.max(1, Math.ceil(total / Math.max(perPage, 1)) || 1)
  }

  return {
    total,
    page,
    per_page: perPage,
    last_page: lastPage
  }
}
