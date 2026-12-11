/** Types for the platform organiser management centre (`/platform/organisers`). */

export type OrganiserLifecycle =
  | 'invited'
  | 'pending_verification'
  | 'pending_approval'
  | 'active'
  | 'suspended'
  | 'rejected'
  | 'deactivated'
  | 'archived'

/** Action keys exactly as the API reports them in `available_actions`. */
export type OrganiserAction =
  | 'verify'
  | 'approve'
  | 'reject'
  | 'request_changes'
  | 'suspend'
  | 'reinstate'
  | 'deactivate'
  | 'reactivate'
  | 'archive'
  | 'restore'

export type OrganiserHealthLevel = 'healthy' | 'attention' | 'at_risk' | 'inactive'

export interface OrganiserHealthSignal {
  code: string
  label: string
  severity: 'info' | 'warning' | 'critical'
  weight: number
}

export interface OrganiserHealth {
  level: OrganiserHealthLevel
  score: number
  signals?: OrganiserHealthSignal[]
}

export interface OrganiserPerson {
  id: string
  first_name: string
  last_name: string
  full_name: string
  email: string
  phone: string | null
  status: string
  is_active: boolean
  email_verified: boolean
  phone_verified: boolean
  last_login: string | null
  created_at: string | null
}

export interface OrganiserDirectoryRow {
  id: string
  organization_name: string
  organization_type: string
  registration_number: string
  email: string
  phone_number: string
  country: string
  region: string | null
  lifecycle: OrganiserLifecycle
  application_status: string
  verified: boolean
  owner: OrganiserPerson
  plan_name: string | null
  subscription_status: string | null
  subscription_ends_at: string | null
  events_total: number
  events_published: number
  events_completed: number
  registrations: number
  team_members: number
  open_issues: number
  restricted: boolean
  health: { level: OrganiserHealthLevel, score: number }
  last_activity_at: string | null
  created_at: string
}

export interface OrganiserPaginationMeta {
  pagination: {
    total: number
    page: number
    size: number
    total_pages: number
    has_next: boolean
    has_prev: boolean
  }
}

export interface OrganiserDirectoryResponse {
  data: OrganiserDirectoryRow[]
  meta: OrganiserPaginationMeta
}

export interface OrganiserFacets {
  lifecycle_counts: Record<OrganiserLifecycle, number>
  total: number
  countries: string[]
  organization_types: string[]
  plans: Array<{ id: string, name: string, slug: string }>
}

export interface OrganiserDirectoryFilters {
  search: string
  lifecycle: OrganiserLifecycle[]
  verified: '' | 'true' | 'false'
  country: string
  organization_type: string
  restricted: '' | 'true' | 'false'
  include_archived: boolean
  sort: string
  order: 'asc' | 'desc'
  page: number
  size: number
}

export interface OrganiserProfile {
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
  status: string
  rejection_reason: string | null
  reviewed_by: string | null
  reviewed_at: string | null
  created_at: string
  updated_at: string
}

export interface OrganiserAccount {
  invited_at?: string | null
  invited_by?: string | null
  last_invite_sent_at?: string | null
  verified_at: string | null
  verified_by?: string | null
  verification_notes?: string | null
  suspended_at?: string | null
  suspended_by?: string | null
  deactivated_by?: string | null
  archived_by?: string | null
  suspension_reason?: string | null
  deactivated_at?: string | null
  deactivation_reason?: string | null
  archived_at?: string | null
  archive_reason?: string | null
  restrictions: Record<string, boolean>
  restriction_reason: string | null
}

export interface OrganiserSubscriptionBrief {
  id: string
  plan_id: string
  plan_name: string | null
  plan_slug: string | null
  status: string
  billing_cycle: string
  current_period_end: string | null
  is_trial: boolean
  trial_ends_at: string | null
  credits_allocated: number
  credits_consumed: number
  credits_expired: number
  credits_available: number
  utilisation_percent: number | null
  onboarding_fee_paid: boolean
}

export type MoneyByCurrency = Record<string, number>

export interface OrganiserKpis {
  events: {
    total: number
    draft: number
    published: number
    ongoing: number
    upcoming: number
    completed: number
    cancelled: number
  }
  registrations: number
  participants: number
  checked_in: number
  revenue: MoneyByCurrency
  team_members: number
  capacity: { tickets_total: number, tickets_sold: number, utilisation_percent: number | null }
  subscription_utilisation_percent: number | null
}

export interface OrganiserOverview {
  id: string
  lifecycle: OrganiserLifecycle
  application_status: string
  profile: OrganiserProfile
  owner: OrganiserPerson
  account: OrganiserAccount
  reviewed_by: string | null
  onboarding: {
    registered_at: string | null
    invited_at: string | null
    last_sign_in_at: string | null
    verified_at: string | null
    reviewed_at: string | null
    approved: boolean
  }
  subscription: OrganiserSubscriptionBrief | null
  kpis: OrganiserKpis
  last_activity_at: string | null
  open_issues: number
  health: OrganiserHealth
  available_actions: OrganiserAction[]
}

export interface OrganiserMember {
  member_id: string
  user: OrganiserPerson
  role: string
  role_label: string
  status: string
  is_owner: boolean
  joined_at: string | null
  invited_by: string | null
  failed_logins_30d: number
  event_assignments: number
}

export interface OrganiserInvitation {
  id: string
  email: string
  role: string
  role_label: string
  status: string
  expires_at: string | null
  invited_by: string | null
  created_at: string | null
}

export interface OrganiserAccessEntry {
  id: string
  user: string | null
  action: string
  status: string | null
  ip_address: string | null
  user_agent: string | null
  at: string | null
}

export interface OrganiserUsersTab {
  owner_user_id: string
  members: OrganiserMember[]
  invitations: OrganiserInvitation[]
  access_history: OrganiserAccessEntry[]
  access_history_hidden?: boolean
  roles: Array<{ value: string, label: string }>
}

export interface OrganiserEventRow {
  id: string
  title: string
  status: string
  phase: string
  start_date: string | null
  end_date: string | null
  location: string | null
  capacity: number
  registrations: number
  participants: number
  checked_in: number
  tickets_sold: number
  utilisation_percent: number | null
  revenue: MoneyByCurrency
  currency: string
  created_at: string
}

export interface OrganiserEventsResponse {
  data: OrganiserEventRow[]
  meta: OrganiserPaginationMeta & {
    status_counts: Record<string, number>
    summary: {
      registrations: number
      participants: number
      revenue: MoneyByCurrency
      capacity: { tickets_total: number, tickets_sold: number, utilisation_percent: number | null }
    }
  }
}

export interface OrganiserPlanOption {
  id: string
  slug: string
  name: string
  currency: string
  monthly_price: string
  annual_price: string
  package_price: string
  onboarding_fee: string
  event_allowance: number
  validity_months: number
  trial_enabled: boolean
}

export interface OrganiserSubscriptionDetail {
  id: string
  status: string
  billing_cycle: string
  current_period_start: string
  current_period_end: string
  cancel_at_period_end: boolean
  custom_limits: Record<string, number | null>
  notes: string | null
  trial_status: string
  trial_ends_at: string | null
  trial_days_remaining: number | null
  is_trial: boolean
  validity_months: number
  onboarding_fee_paid: boolean
  access_granted: boolean
  plan: OrganiserPlanOption & { name: string }
  usage: Array<{
    key: string
    label: string
    used: number
    limit: number | null
    unit: string
    percent: number | null
    warning: boolean
  }>
  credits: { allocated: number, consumed: number, expired: number, available: number | null, unlimited: boolean }
}

export interface OrganiserInvoice {
  order_id: string
  status: string
  action: string | null
  plan_name: string | null
  billing_cycle: string | null
  subtotal: string | number
  fees: string | number
  total: string | number
  currency: string
  created_at: string
  paid_at: string | null
  payment_status: string | null
}

export interface OrganiserCreditEntry {
  id: string
  entry_type: string
  quantity: number
  balance_after: number
  event_id: string | null
  reason: string | null
  created_at: string
}

export interface OrganiserSubscriptionTab {
  subscription: OrganiserSubscriptionDetail | null
  invoices: OrganiserInvoice[]
  credit_ledger: OrganiserCreditEntry[]
  audit: Array<{ id: string, action: string, actor: string | null, payload: Record<string, unknown>, at: string }>
  plans: OrganiserPlanOption[]
  limit_keys: Array<{ key: string, label: string, unit: string }>
  totals: { paid: number, outstanding: number, currency: string }
  alerts: Array<{ level: 'info' | 'warning' | 'critical', message: string }>
}

export interface OrganiserTimelineItem {
  id: string
  source: string
  category: string
  action: string
  actor: { id: string | null, name: string | null }
  from: string | null
  to: string | null
  reason: string | null
  detail: Record<string, unknown>
  ip_address: string | null
  at: string
}

export interface OrganiserTimeline {
  items: OrganiserTimelineItem[]
  has_more: boolean
  page: number
  size: number
}

export interface OrganiserNote {
  id: string
  kind: string
  subject: string
  body: string
  priority: 'low' | 'normal' | 'high' | 'urgent'
  status: 'open' | 'resolved' | 'closed'
  pinned: boolean
  author: string | null
  resolution: string | null
  resolved_by: string | null
  resolved_at: string | null
  created_at: string
}

export interface OrganiserNotesResponse {
  data: OrganiserNote[]
  meta: OrganiserPaginationMeta & { open_issues: number }
}

export interface OrganiserDelivery {
  channel: string
  status: string
  sent_at: string | null
  error: string | null
  attempts: number
}

export interface OrganiserCommunication {
  id: string
  title: string
  body: string
  kind: string | null
  priority: string
  recipient: { id: string, name: string | null, email: string | null }
  sent_by: string | null
  read_at: string | null
  created_at: string
  deliveries: OrganiserDelivery[]
}

export interface OrganiserCommunicationsResponse {
  data: OrganiserCommunication[]
  meta: OrganiserPaginationMeta
}

export interface OrganiserGrant {
  id: string
  grantee: { id: string, name: string | null }
  purpose: string
  scopes: string[]
  state: 'active' | 'expired' | 'revoked'
  expires_at: string | null
  revoked_at: string | null
  created_at: string
}

export interface OrganiserDashboardTotals {
  organisers: number
  active: number
  inactive: number
  suspended: number
  invited: number
  rejected: number
  pending_verification: number
  pending_approval: number
  pending: number
}

export interface OrganiserDashboardPeriod {
  organisers_created: number
  events_created: number
  registrations: number
  participants: number
  revenue: MoneyByCurrency
  organisers_with_new_events: number
}

export interface OrganiserDashboard {
  range: { from: string, to: string }
  totals: OrganiserDashboardTotals
  lifecycle: Record<string, number>
  period: OrganiserDashboardPeriod
  events: { total: number, published: number, completed: number, draft: number, cancelled: number }
  subscriptions: {
    by_status: Record<string, number>
    by_plan: Record<string, number>
    credits_allocated: number
    credits_consumed: number
    total: number
    utilisation_percent: number | null
    expiring: Array<{ organizer_id: string, organization_id: string | null, organization_name: string | null, owner: string | null, plan: string | null, status: string, ends_at: string | null }>
  }
  trend: Array<{ date: string, organisers: number, events: number, registrations: number }>
  top_organisers: Array<{ organization_id: string, organization_name: string, registrations: number, events: number }>
  comparison: null | {
    range: { from: string, to: string }
    previous: OrganiserDashboardPeriod
    change_percent: Record<string, number | null>
  }
}

export interface OrganiserBulkResult {
  results: Array<{ id: string, name: string | null, ok: boolean, error?: string, lifecycle?: string, sent?: number }>
  succeeded: number
  failed: number
}

export interface OrganiserCreatePayload {
  organization_name: string
  organization_type: string
  registration_number: string
  tax_number?: string | null
  description: string
  phone_number: string
  email: string
  website?: string | null
  country: string
  region?: string | null
  district?: string | null
  address?: string | null
  owner_first_name: string
  owner_last_name: string
  owner_email: string
  owner_phone?: string | null
  approve_now: boolean
  send_invitation: boolean
  plan_id?: string | null
  note?: string | null
}

export type OrganiserEditPayload = Partial<Pick<
  OrganiserProfile,
  | 'organization_name'
  | 'organization_type'
  | 'registration_number'
  | 'tax_number'
  | 'description'
  | 'phone_number'
  | 'email'
  | 'website'
  | 'country'
  | 'region'
  | 'district'
  | 'address'
>> & { reason?: string }
