export interface OrganizerNavItem {
  id: string
  label: string
  icon: string
  to: string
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
