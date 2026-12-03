import { defineStore } from 'pinia'
import type {
  MasterDataCatalog,
  MasterDataCategory,
  MasterDataItem,
  MasterDataLocation,
  MasterDataLocationLevel
} from '~/types'
import { useApi } from '~/composables/useApi'
import { unwrapList, unwrapResource } from '~/utils/unwrapApiResource'

function paginationMeta(raw: unknown): { total: number; page: number; size: number; total_pages: number } {
  const meta = (raw as { meta?: { pagination?: Record<string, number> } })?.meta?.pagination
  const total = Number(meta?.total ?? 0)
  const page = Number(meta?.page ?? 1)
  const size = Number(meta?.size ?? 20)
  return {
    total,
    page,
    size,
    total_pages: Number(meta?.total_pages ?? Math.max(1, Math.ceil(total / size) || 1))
  }
}

export const useMasterDataStore = defineStore('masterData', () => {
  const api = useApi()
  const catalogs = ref<MasterDataCatalog[]>([])
  const publicCache = ref<Record<string, MasterDataItem[]>>({})
  const publicLoading = ref<Record<string, boolean>>({})

  async function fetchCatalogs(): Promise<MasterDataCatalog[]> {
    const raw = await api.get<unknown>('/master-data/catalogs', { suppressErrorToast: true })
    catalogs.value = unwrapResource<MasterDataCatalog[]>(raw) || []
    return catalogs.value
  }

  async function fetchPublicCatalog(catalog: string, force = false): Promise<MasterDataItem[]> {
    const key = catalog
    if (!force && publicCache.value[key]?.length) {
      return publicCache.value[key]!
    }
    publicLoading.value = { ...publicLoading.value, [key]: true }
    try {
      const raw = await api.get<unknown>(`/master-data/${encodeURIComponent(key)}`, {
        suppressErrorToast: true
      })
      const items = unwrapResource<MasterDataItem[]>(raw) || []
      publicCache.value = { ...publicCache.value, [key]: items }
      return items
    }
    catch {
      publicCache.value = { ...publicCache.value, [key]: publicCache.value[key] ?? [] }
      return publicCache.value[key] ?? []
    }
    finally {
      publicLoading.value = { ...publicLoading.value, [key]: false }
    }
  }

  async function listAdminItems(params: {
    catalog: string
    page?: number
    size?: number
    search?: string
    is_active?: string
  }): Promise<{ items: MasterDataItem[]; total: number; page: number; size: number; total_pages: number }> {
    const raw = await api.get<unknown>('/admin/master-data/items', {
      params: {
        catalog: params.catalog,
        page: params.page ?? 1,
        size: params.size ?? 20,
        ...(params.search ? { search: params.search } : {}),
        ...(params.is_active && params.is_active !== 'all' ? { is_active: params.is_active === 'true' } : {})
      }
    })
    const { data } = unwrapList<MasterDataItem>(raw)
    return { items: data, ...paginationMeta(raw) }
  }

  async function createItem(payload: Partial<MasterDataItem> & { catalog: string; code: string; label: string }) {
    const raw = await api.post<unknown>('/admin/master-data/items', payload)
    const item = unwrapResource<MasterDataItem>(raw)
    invalidatePublic(payload.catalog)
    return item
  }

  async function updateItem(id: string, payload: Partial<MasterDataItem>, catalog?: string) {
    const raw = await api.put<unknown>(`/admin/master-data/items/${id}`, payload)
    const item = unwrapResource<MasterDataItem>(raw)
    if (catalog) invalidatePublic(catalog)
    return item
  }

  async function deleteItem(id: string, catalog?: string) {
    await api.delete(`/admin/master-data/items/${id}`)
    if (catalog) invalidatePublic(catalog)
  }

  async function listAdminCategories(params: {
    page?: number
    size?: number
    search?: string
    is_active?: string
  }): Promise<{ items: MasterDataCategory[]; total: number; page: number; size: number; total_pages: number }> {
    const raw = await api.get<unknown>('/admin/master-data/categories', {
      params: {
        page: params.page ?? 1,
        size: params.size ?? 20,
        ...(params.search ? { search: params.search } : {}),
        ...(params.is_active && params.is_active !== 'all' ? { is_active: params.is_active === 'true' } : {})
      }
    })
    const { data } = unwrapList<MasterDataCategory>(raw)
    return { items: data, ...paginationMeta(raw) }
  }

  async function createCategory(payload: { name: string; slug?: string; description?: string; is_active?: boolean }) {
    const raw = await api.post<unknown>('/admin/master-data/categories', payload)
    return unwrapResource<MasterDataCategory>(raw)
  }

  async function updateCategory(id: string, payload: Partial<MasterDataCategory>) {
    const raw = await api.put<unknown>(`/admin/master-data/categories/${id}`, payload)
    return unwrapResource<MasterDataCategory>(raw)
  }

  async function deleteCategory(id: string) {
    await api.delete(`/admin/master-data/categories/${id}`)
  }

  async function fetchLevels(): Promise<MasterDataLocationLevel[]> {
    const raw = await api.get<unknown>('/admin/master-data/location-levels')
    return unwrapResource<MasterDataLocationLevel[]>(raw) || []
  }

  async function listAdminLocations(params: {
    page?: number
    size?: number
    search?: string
    level_id?: number | ''
    parent_id?: number | ''
    is_active?: string
  }): Promise<{ items: MasterDataLocation[]; total: number; page: number; size: number; total_pages: number }> {
    const raw = await api.get<unknown>('/admin/master-data/locations', {
      params: {
        page: params.page ?? 1,
        size: params.size ?? 20,
        ...(params.search ? { search: params.search } : {}),
        ...(params.level_id ? { level_id: params.level_id } : {}),
        ...(params.parent_id ? { parent_id: params.parent_id } : {}),
        ...(params.is_active && params.is_active !== 'all' ? { is_active: params.is_active === 'true' } : {})
      }
    })
    const { data } = unwrapList<MasterDataLocation>(raw)
    return { items: data, ...paginationMeta(raw) }
  }

  async function createLocation(payload: {
    name: string
    level_id: number
    parent_id?: number | null
    postcode?: string
    is_active?: boolean
  }) {
    const raw = await api.post<unknown>('/admin/master-data/locations', payload)
    return unwrapResource<MasterDataLocation>(raw)
  }

  async function updateLocation(id: number, payload: Partial<MasterDataLocation>) {
    const raw = await api.put<unknown>(`/admin/master-data/locations/${id}`, {
      name: payload.name,
      level_id: payload.level_id,
      parent_id: payload.parent_id,
      postcode: payload.postcode,
      is_active: payload.is_active
    })
    return unwrapResource<MasterDataLocation>(raw)
  }

  function invalidatePublic(catalog: string) {
    const next = { ...publicCache.value }
    delete next[catalog]
    publicCache.value = next
  }

  return {
    catalogs,
    publicCache,
    publicLoading,
    fetchCatalogs,
    fetchPublicCatalog,
    listAdminItems,
    createItem,
    updateItem,
    deleteItem,
    listAdminCategories,
    createCategory,
    updateCategory,
    deleteCategory,
    fetchLevels,
    listAdminLocations,
    createLocation,
    updateLocation,
    invalidatePublic
  }
})
