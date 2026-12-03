export type MasterDataEntity = 'reference' | 'category' | 'location'

export interface MasterDataCatalog {
  key: string
  label: string
  description: string
  entity: MasterDataEntity
}

export interface MasterDataItem {
  id: string
  catalog: string
  code: string
  label: string
  description?: string | null
  icon?: string | null
  sort_order: number
  is_active: boolean
  is_system: boolean
  created_at: string
  updated_at: string
}

export interface MasterDataCategory {
  id: string
  name: string
  slug: string
  description?: string | null
  is_active: boolean
  sort_order: number
  created_at: string
  updated_at: string
}

export interface MasterDataLocationLevel {
  id: number
  name: string
}

export interface MasterDataLocation {
  id: number
  name: string
  postcode?: string | null
  level_id: number
  level_name?: string | null
  parent_id?: number | null
  parent_name?: string | null
  is_active: boolean
  created_at?: string | null
  updated_at?: string | null
}

export interface MasterDataSelectOption {
  value: string
  label: string
  icon?: string | null
  description?: string | null
}
