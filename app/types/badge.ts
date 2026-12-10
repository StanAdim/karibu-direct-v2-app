export interface BadgeField {
  key: string
  label: string
  x: number
  y: number
  w: number
  h: number
  visible: boolean
  align: 'left' | 'center' | 'right' | string
  weight: 'regular' | 'bold' | string
}

export interface BadgeSizePreset {
  id: string
  label: string
  width_mm: number
  height_mm: number
  orientation: 'portrait' | 'landscape' | string
}

export interface BadgeAccessRule {
  checkpoint_id?: string | null
  session_id?: string | null
  area_label?: string | null
}

export interface BadgeCategory {
  id: string
  event_id: string
  slug: string
  name: string
  color: string
  sort_order: number
  is_default: boolean
  access: BadgeAccessRule[]
}

export interface BadgeTemplate {
  id: string
  event_id: string
  category_id: string | null
  name: string
  width_mm: number
  height_mm: number
  orientation: string
  background_color: string
  accent_color: string
  text_color: string
  font_family: string
  logo_url: string | null
  background_url: string | null
  fields: BadgeField[]
  collection_instructions: string | null
  is_active: boolean
}

export interface BadgeContent {
  full_name: string
  title: string
  organisation: string
  country: string
  category: string
  ticket_type: string
  event_name: string
  event_dates: string
  venue?: string
  badge_code: string
  logo: string | null
  event_logo: string | null
  qr_payload: string
}

export interface BadgeRosterItem {
  registration_id: string
  attendee_name: string
  attendee_email: string | null
  ticket_type_id: string
  ticket_type_name: string
  registration_status: string
  badge_id: string | null
  badge_status: string | null
  category_id: string | null
  category_name: string | null
  category_slug: string | null
  category_color: string | null
  public_code: string | null
  reprint_count: number
  issued_at: string | null
  printed_at: string | null
}

export interface BadgeDetail extends BadgeRosterItem {
  event_id?: string | null
  qr_payload: string | null
  template_id: string | null
  content: BadgeContent | null
  collection_instructions: string | null
  revoke_reason: string | null
}

export interface BadgeHistoryItem {
  id: string
  badge_id: string
  action: string
  actor_id: string | null
  actor_name: string | null
  note: string | null
  details: Record<string, unknown>
  created_at: string
}

export interface BadgeConfig {
  presets: BadgeSizePreset[]
  field_catalog: BadgeField[]
  categories: BadgeCategory[]
  templates: BadgeTemplate[]
}

export interface BadgeVerifyResult {
  allowed: boolean
  result: string
  message: string
  scan_id: string | null
  badge_id: string | null
  registration_id: string | null
  attendee_name: string | null
  attendee_email: string | null
  category_name: string | null
  ticket_type_name: string | null
  event_id: string | null
  event_title: string | null
  badge_status: string | null
  checkpoint_id: string | null
  checkpoint_name: string | null
  session_id: string | null
  scanned_at: string | null
  scanned_by: string | null
}

export interface BadgeOfflineEntry {
  qr_code: string
  badge_id: string
  registration_id: string
  status: string
  attendee_name: string
  category_name: string
  event_id: string
  event_title: string
  checkpoint_ids: string[]
  session_ids: string[]
  unrestricted: boolean
}

export interface BadgeBulkRequest {
  registration_ids?: string[]
  ticket_type_id?: string
  category_id?: string
  assign_category_id?: string
  all_confirmed?: boolean
}

export const BADGE_STATUSES = [
  'draft',
  'generated',
  'issued',
  'printed',
  'reprinted',
  'revoked',
  'replaced'
] as const
