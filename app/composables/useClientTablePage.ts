import type { MaybeRefOrGetter } from 'vue'

export interface ClientTablePage<T> {
  page: number
  perPage: number
  total: number
  lastPage: number
  from: number
  to: number
  rows: T[]
  onPageChange: (page: number) => void
  reset: () => void
}

/** Slice an in-memory list into pages for AdminPagination. */
export function useClientTablePage<T>(
  source: MaybeRefOrGetter<readonly T[] | null | undefined>,
  perPage = 10
): ClientTablePage<T> {
  const size = Math.max(1, perPage)
  const page = ref(1)
  const items = computed(() => {
    const value = toValue(source)
    return Array.isArray(value) ? value : []
  })
  const total = computed(() => items.value.length)
  const lastPage = computed(() => Math.max(1, Math.ceil(total.value / size) || 1))

  watch(lastPage, (last) => {
    if (page.value > last) page.value = last
  })

  const from = computed(() => (total.value === 0 ? 0 : (page.value - 1) * size + 1))
  const to = computed(() => Math.min(page.value * size, total.value))
  const rows = computed(() => {
    const start = (page.value - 1) * size
    return items.value.slice(start, start + size)
  })

  function onPageChange(next: number) {
    page.value = Math.min(Math.max(1, next), lastPage.value)
  }

  function reset() {
    page.value = 1
  }

  return reactive({
    page,
    perPage: size,
    total,
    lastPage,
    from,
    to,
    rows,
    onPageChange,
    reset
  })
}
