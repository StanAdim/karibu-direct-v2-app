export interface OrganizerNavItem {
  id: string
  label: string
  icon: string
  to: string
  /** Workspace tool paused while the organisation subscription is inactive. */
  restricted?: boolean
  /** Draw attention to an available action, such as billing during a hold. */
  accent?: boolean
  /** Sub-items. When present, `to` is the first child's path and the item renders as a collapsible group. */
  children?: OrganizerNavItem[]
}

/** Organizer application workflow types (aligned with API `OrganizationProfile` + admin review). */

export type ApplicationStatus = 'PENDING' | 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED'

export type AdminReviewAction = 'APPROVE' | 'REJECT' | 'REQUEST_CHANGES'

export type OrganizationDocumentKind =
  | 'certificate'
  | 'business_license'
  | 'logo'
  | 'banner'
  | 'verification_document'

export type OrganizerLogAction =
  | 'CREATED'
  | 'UPDATED'
  | 'DOCUMENT_UPLOADED'
  | 'STATUS_CHANGED'
  | 'REVIEW_APPROVED'
  | 'REVIEW_REJECTED'
  | 'REVIEW_REQUEST_CHANGES'
  | string

export interface OrganizationProfile {
  id: string
  user_id: string
  organization_name: string
  organization_type: string
  registration_number: string
  tax_number: string | null
  description: string
  phone_number: string
  email: string
  website: string | null
  country: string
  region: string | null
  district: string | null
  ward: string | null
  address: string | null
  logo_url: string | null
  banner_url: string | null
  certificate_url: string | null
  business_license_url: string | null
  verification_document_url: string | null
  status: ApplicationStatus
  rejection_reason: string | null
  reviewed_by: string | null
  reviewed_at: string | null
  created_at: string
  updated_at: string
}

export interface OrganizerApplicationLogEntry {
  id: string
  organization_profile_id: string
  action: OrganizerLogAction
  previous_status: ApplicationStatus | string | null
  new_status: ApplicationStatus | string | null
  comment: string | null
  performed_by: string | null
  created_at: string
}

export interface OrganizerApplicationAdminDetail {
  profile: OrganizationProfile
  logs: OrganizerApplicationLogEntry[]
}

export interface UploadResponse {
  document_kind: OrganizationDocumentKind
  url: string
  stored_path: string
}

export type OrganizerApplication = OrganizationProfile

export interface ApplicationReview {
  action: AdminReviewAction
  comment?: string | null
}

/** @deprecated Use ApplicationReview */
export type ApplicationReviewPayload = ApplicationReview

export interface OrganizerApplicationFormState {
  organization_name: string
  organization_type: string
  registration_number: string
  tax_number: string
  description: string
  phone_number: string
  email: string
  website: string
  country: string
  region: string
  district: string
  ward: string
  address: string
}

export interface OrganizerApplicationsPaginationMeta {
  total: number
  page: number
  size: number
  total_pages: number
  has_next: boolean
  has_prev: boolean
}

export interface OrganizerDashboardSeriesPoint {
  date: string
  revenue: number
  tickets: number
}

export interface OrganizerDashboardAction {
  key: string
  title: string
  count: number
  href: string
  icon: string
}

export interface OrganizerDashboardActivity {
  id: string
  title: string
  description: string
  at: string
  action: string
}

export interface OrganizerDashboardUpcoming {
  id: string
  title: string
  start_date: string
  end_date?: string | null
  venue_label: string
  cover_image?: string | null
  listing_image?: string | null
  capacity: number
  registered_count: number
  revenue: number
  status: string
  selling_fast: boolean
}

export type OrganizerTxType = 'SALE' | 'REFUND'
export type OrganizerTxStatus = 'completed' | 'pending' | 'failed'

export interface OrganizerEventOption {
  id: string
  title: string
}

export interface OrganizerTicketTypeSlice {
  id: string
  name: string
  tickets: number
  revenue: number
}

export interface OrganizerFinanceSeriesPoint {
  date: string
  revenue: number
  tickets: number
}

export interface OrganizerFinanceTransaction {
  id: string
  entity: string
  entity_initials: string
  customer: string
  customer_email?: string | null
  date: string
  type: OrganizerTxType
  amount: number
  currency: string
  status: OrganizerTxStatus
  method?: string | null
  ticket_type?: string | null
  event_id?: string | null
  event_title?: string | null
  order_id?: string | null
  payment_id: string
}

export interface OrganizerFinanceSummary {
  currency: string
  total_revenue: number
  net_revenue: number
  available_balance: number
  pending_amount: number
  pending_count: number
  platform_fees: number
  refunded_amount: number
  failed_count: number
  tickets_sold: number
  series: OrganizerFinanceSeriesPoint[]
}

export interface OrganizerFinance {
  summary: OrganizerFinanceSummary
  transactions: OrganizerFinanceTransaction[]
  events: OrganizerEventOption[]
  ticket_types: OrganizerTicketTypeSlice[]
  next_settlement_dates: string[]
  total: number
  page: number
  size: number
}

export interface OrganizerAttendeeRow {
  id: string
  user_id: string
  event_id: string
  event_title?: string | null
  ticket_type_id: string
  ticket_type_name?: string | null
  order_id?: string | null
  attendee_name?: string | null
  attendee_email?: string | null
  attendee_phone?: string | null
  status: string
  ticket_number: string
  confirmation_code: string
  checked_in: boolean
  checked_in_at?: string | null
  created_at: string
  updated_at: string
  user_name?: string | null
  user_email?: string | null
  payment_status?: string | null
  price: number
  currency: string
  badge?: {
    id: string
    status: string
    public_code: string
  } | null
}

export interface OrganizerAttendeeStats {
  total: number
  checked_in: number
  pending: number
  cancelled: number
}

export interface OrganizerAttendees {
  items: OrganizerAttendeeRow[]
  stats: OrganizerAttendeeStats
  events: OrganizerEventOption[]
  ticket_types: OrganizerTicketTypeSlice[]
  total: number
  page: number
  size: number
}

export interface OrganizerDashboard {
  currency: string
  organization_name?: string | null
  org_status?: string | null
  org_status_label: string
  total_events: number
  upcoming_events: number
  live_events: number
  draft_events: number
  published_events: number
  archived_events: number
  tickets_sold: number
  revenue: number
  revenue_display: string
  revenue_trend_percent: number | null
  pending_check_ins: number
  checked_in: number
  pending_edit_requests: number
  series: OrganizerDashboardSeriesPoint[]
  upcoming: OrganizerDashboardUpcoming[]
  pending_actions: OrganizerDashboardAction[]
  activity: OrganizerDashboardActivity[]
}
