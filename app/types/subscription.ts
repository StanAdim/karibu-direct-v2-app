export type BillingCycle = 'monthly' | 'annual'

export type TrialStatus = 'none' | 'pending' | 'active' | 'expired' | 'converted' | 'cancelled'

export type SubscriptionStatus =
  | 'pending'
  | 'trialing'
  | 'active'
  | 'past_due'
  | 'suspended'
  | 'cancelled'
  | 'expired'

export interface FeatureCatalogItem {
  key: string
  label: string
  group: string
}

export interface LimitCatalogItem {
  key: string
  label: string
  unit: string
}

export interface PlanEntitlements {
  features: Record<string, boolean>
  limits: Record<string, number | null>
}

export interface ValidityOption {
  months: number
  price: number | string
  label?: string | null
  enabled?: boolean
}

export interface CreditBalance {
  allocated: number
  consumed: number
  expired: number
  available: number | null
  unlimited: boolean
}

export interface CreditLedgerEntry {
  id: string
  entry_type: string
  quantity: number
  balance_after: number
  event_id?: string | null
  reason?: string | null
  created_at: string
  payload?: Record<string, unknown>
}

export interface CommercialTerms {
  extra_event_price: number | string
  extra_event_currency: string
  extension_price_per_month: number | string
  credit_rollover_policy: 'none' | 'full' | 'capped' | 'percent' | string
  rollover_cap: number
  rollover_percent: number
  expiry_notice_days: number[]
  promotional_offers: Array<{
    code: string
    label: string
    percent_off: number | string
    active: boolean
    applies_to: string
  }>
}

export interface RevenueSummary {
  subscription_revenue: number | string
  onboarding_revenue: number | string
  credit_revenue: number | string
  currency: string
  credits_allocated: number
  credits_consumed: number
  credits_expired: number
  credits_available: number
  active_subscriptions: number
}

export interface SubscriptionPlan {
  id: string
  slug: string
  name: string
  tagline?: string | null
  description?: string | null
  sort_order: number
  is_active: boolean
  is_public: boolean
  is_system: boolean
  is_default: boolean
  monthly_enabled: boolean
  annual_enabled: boolean
  monthly_price: number
  annual_price: number
  currency: string
  transaction_fee_percent: number
  transaction_fee_flat: number
  entitlements: PlanEntitlements
  trial_enabled: boolean
  trial_duration_unit?: 'days' | 'months' | null
  trial_duration_value?: number | null
  trial_entitlements?: PlanEntitlements | null
  onboarding_fee?: number | string
  package_price?: number | string
  event_allowance?: number | null
  validity_months?: number
  validity_options?: ValidityOption[]
}

export interface SubscriptionAddOn {
  id: string
  slug: string
  name: string
  description?: string | null
  kind: string
  is_active: boolean
  monthly_price: number
  annual_price: number
  currency: string
  extra_entitlements: PlanEntitlements
}

export interface UsageMetric {
  key: string
  label: string
  used: number
  limit: number | null
  unit: string
  percent: number | null
  warning: boolean
}

export interface SubscriptionNotice {
  id: string
  kind: string
  title: string
  body: string
  href?: string | null
  read_at?: string | null
  created_at: string
  payload?: Record<string, unknown>
}

export interface SubscriptionInvoice {
  order_id: string
  status: string
  action?: string | null
  plan_name?: string | null
  billing_cycle?: string | null
  subtotal: number
  fees: number
  total: number
  currency: string
  created_at: string
  paid_at?: string | null
  payment_status?: string | null
  transaction_reference?: string | null
}

export interface OrganizerSubscription {
  id: string
  organizer_id: string
  organizer_email?: string | null
  organizer_name?: string | null
  plan: SubscriptionPlan
  status: SubscriptionStatus
  billing_cycle: BillingCycle
  current_period_start: string
  current_period_end: string
  cancel_at_period_end: boolean
  pending_plan?: SubscriptionPlan | null
  pending_billing_cycle?: string | null
  custom_limits: Record<string, number | null>
  add_on_ids: string[]
  add_ons: SubscriptionAddOn[]
  entitlements: PlanEntitlements
  usage: UsageMetric[]
  access_granted: boolean
  notes?: string | null
  trial_status: TrialStatus | string
  trial_started_at?: string | null
  trial_ends_at?: string | null
  trial_converted_at?: string | null
  trial_days_remaining?: number | null
  is_trial: boolean
  validity_months?: number
  onboarding_fee_paid?: boolean
  credits?: CreditBalance
}

export interface TrialSettings {
  enabled: boolean
  auto_activate: boolean
  duration_unit: 'days' | 'months'
  duration_value: number
  eligible_plan_slugs: string[]
  one_trial_per_organizer: boolean
  one_trial_per_organization: boolean
  notify_days_before: number[]
  expire_policy: 'expire' | 'downgrade_to_default'
  fallback_plan_slug: string
  entitlements?: PlanEntitlements | null
}

export interface BillingCatalog {
  features: FeatureCatalogItem[]
  limits: LimitCatalogItem[]
  plans: SubscriptionPlan[]
  add_ons: SubscriptionAddOn[]
  trial?: TrialSettings | null
  commercial?: CommercialTerms | null
}

export interface SubscriptionCheckout {
  order_id: string
  payment_required: boolean
  total: number
  currency: string
  status: string
  subscription?: OrganizerSubscription | null
}

export interface OrganizerBillingWorkspace {
  access_granted: boolean
  status?: string | null
  plan_name?: string | null
  plan_slug?: string | null
  current_period_end?: string | null
  notices: SubscriptionNotice[]
  usage: UsageMetric[]
  entitlements: PlanEntitlements
  upgrade_suggested: boolean
  billing_href: string
  trial_status?: string | null
  trial_started_at?: string | null
  trial_ends_at?: string | null
  trial_days_remaining?: number | null
  is_trial?: boolean
  validity_months?: number | null
  onboarding_fee_paid?: boolean
  credits?: CreditBalance
  existing_events_operational?: boolean
}
