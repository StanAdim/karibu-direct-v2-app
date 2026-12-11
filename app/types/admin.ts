import type { CommercialTerms } from './subscription'

export interface AdminSeriesPoint {
  date: string
  revenue: number
  fees: number
}

export interface AdminLoginPoint {
  date: string
  logins: number
  unique_users: number
  failed: number
}

export interface AdminPendingAction {
  key: string
  title: string
  count: number
  href: string
  icon: string
}

export interface AdminRegionStat {
  name: string
  tickets: number
}

export interface AdminActivityItem {
  id: string
  title: string
  description: string
  at: string
  action: string
}

export interface AdminOverview {
  currency: string
  total_revenue: number
  total_revenue_display: string
  revenue_trend_percent: number | null
  active_users: number
  users_active_hint: string
  total_events: number
  live_events: number
  avg_ticket_price: number
  tickets_sold: number
  pending_organizer_applications: number
  pending_draft_events: number
  pending_payments: number
  series: AdminSeriesPoint[]
  login_series: AdminLoginPoint[]
  pending_actions: AdminPendingAction[]
  regions: AdminRegionStat[]
  activity: AdminActivityItem[]
}

export type AdminTxType = 'SALE' | 'REFUND'
export type AdminTxStatus = 'completed' | 'pending' | 'failed'

export interface AdminFinanceTransaction {
  id: string
  entity: string
  entity_initials: string
  date: string
  type: AdminTxType
  amount: number
  currency: string
  status: AdminTxStatus
  event_id?: string | null
  order_id?: string | null
  payment_id: string
}

export interface AdminFinanceSummary {
  currency: string
  total_revenue: number
  pending_amount: number
  pending_count: number
  platform_fees: number
  refunded_amount: number
  failed_count: number
  series: AdminSeriesPoint[]
}

export interface AdminFinance {
  summary: AdminFinanceSummary
  transactions: AdminFinanceTransaction[]
  total: number
  page: number
  size: number
}

export interface AdminSearchHit {
  type: 'user' | 'event' | 'application' | 'payment' | 'registration' | 'registration'
  id: string
  title: string
  subtitle: string
  href: string
}

export interface PublicPlatformStatus {
  platform_name: string
  support_email: string
  maintenance_mode: boolean
}

export interface AdminHealthComponent {
  name: string
  healthy: boolean
  message: string
}

export interface AdminHealth {
  status: 'healthy' | 'degraded' | 'down'
  maintenance_mode: boolean
  components: AdminHealthComponent[]
}

export interface AdminOpsNotification {
  id: string
  title: string
  body: string
  href: string
  severity: 'info' | 'warning' | 'critical'
  count: number
}

export interface AdminNotifications {
  items: AdminOpsNotification[]
  unread: number
}

export interface AdminRegistrationRow {
  id: string
  ticket_number: string
  status: string
  checked_in: boolean
  attendee_name: string
  attendee_email: string
  event_id: string
  event_title: string
  ticket_type?: string | null
  created_at: string
}

export interface AdminRegistrations {
  items: AdminRegistrationRow[]
  total: number
  page: number
  size: number
  confirmed: number
  cancelled: number
  pending: number
  checked_in: number
}

export interface EmailTemplateSetting {
  id: string
  title: string
  description: string
  subject: string
  body: string
}

export interface EmailTemplateVariable {
  name: string
  sample: string
}

export interface EmailTemplateDefaults {
  templates: EmailTemplateSetting[]
  variables: EmailTemplateVariable[]
}

export interface SubscriptionMonetizationSettings extends Partial<CommercialTerms> {
  default_plan_slug: string
  grace_days: number
  usage_warning_percent: number
  auto_assign_default_plan: boolean
  trial?: import('./subscription').TrialSettings
}

export interface PlatformSettings {
  platform_name: string
  support_email: string
  maintenance_mode: boolean
  fee_mode: 'percent' | 'flat'
  fee_percent: number
  fee_flat: number
  email_templates: EmailTemplateSetting[]
  subscriptions?: SubscriptionMonetizationSettings
  verification?: import('./verification').VerificationSettings
  updated_at?: string | null
  updated_by?: string | null
  updated_by_name?: string | null
}
