export type VerificationChannel = 'email' | 'phone'

export interface ChannelVerificationStatus {
  /** Admin has switched this channel on. */
  enabled: boolean
  verified: boolean
  verified_at?: string | null
  has_value: boolean
  masked_value?: string | null
  /** A new address awaiting its code (masked). */
  pending_value?: string | null
  /** Enabled and not yet verified: drives the warning banner. */
  action_required: boolean
  resend_available_in: number
}

export interface VerificationStatus {
  email: ChannelVerificationStatus
  phone: ChannelVerificationStatus
  pending_channels: VerificationChannel[]
  protected_actions: string[]
  otp_length: number
  otp_expiry_minutes: number
}

export interface VerificationSendResult {
  channel: VerificationChannel
  sent: boolean
  masked_target: string
  expires_in: number
  resend_available_in: number
  message: string
}

export interface VerificationSettings {
  email_enabled: boolean
  phone_enabled: boolean
  otp_expiry_minutes: number
  resend_cooldown_seconds: number
  max_attempts: number
  max_sends_per_hour: number
  protected_actions: string[]
}

export interface VerificationChannelStats {
  enabled: boolean
  total_users: number
  verified_users: number
  unverified_users: number
  verified_percent: number
  codes_sent: number
  codes_verified: number
  failed_attempts: number
  lockouts: number
  delivery_failures: number
  success_rate: number
}

export interface VerificationEventRow {
  id: string
  user_id?: string | null
  channel: VerificationChannel
  event_type: string
  outcome: string
  masked_target?: string | null
  detail?: string | null
  ip_address?: string | null
  created_at: string
}

export interface VerificationStats {
  days: number
  email: VerificationChannelStats
  phone: VerificationChannelStats
  blocked_actions: number
  recent_events: VerificationEventRow[]
}

/** Actions an admin can protect; keep in sync with `api/app/verification/constants.py`. */
export const VERIFICATION_PROTECTED_ACTIONS: Array<{ id: string; label: string; description: string }> = [
  { id: 'event_registration', label: 'Register for events', description: 'Free registrations, ticket booking and session registration.' },
  { id: 'ticket_purchase', label: 'Buy tickets', description: 'Start a paid checkout for an event.' },
  { id: 'payment', label: 'Make payments', description: 'Initiate a payment for an order.' },
  { id: 'organizer_application', label: 'Apply to become an organizer', description: 'Submit an organizer application.' },
  { id: 'event_creation', label: 'Create and publish events', description: 'Create a new event or publish a draft.' },
  { id: 'team_invitation', label: 'Invite team members', description: 'Invite people to an organisation.' }
]

export const VERIFICATION_DEFAULTS: VerificationSettings = {
  email_enabled: false,
  phone_enabled: false,
  otp_expiry_minutes: 10,
  resend_cooldown_seconds: 60,
  max_attempts: 5,
  max_sends_per_hour: 5,
  protected_actions: ['event_registration', 'ticket_purchase', 'payment', 'organizer_application', 'event_creation']
}
