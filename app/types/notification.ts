export type NotificationPriority = 'low' | 'normal' | 'high' | 'urgent'
export type NotificationChannel = 'in_app' | 'email' | 'sms' | 'push' | 'whatsapp'

export interface InboxNotification {
  id: string
  category: string
  priority: NotificationPriority
  title: string
  body: string
  action_url: string | null
  event_id: string | null
  organization_id: string | null
  announcement_id: string | null
  source: string
  read_at: string | null
  created_at: string
  payload: Record<string, unknown>
}

export interface NotificationPreferences {
  in_app: boolean
  email: boolean
  sms: boolean
  push: boolean
  whatsapp: boolean
  consent_email: boolean
  consent_sms: boolean
  consent_push: boolean
  consent_whatsapp: boolean
  categories: Record<string, boolean>
  timezone: string
  quiet_start: string | null
  quiet_end: string | null
}

export interface ChannelStat {
  channel: string
  status: string
  count: number
}

export interface AnnouncementRecord {
  id: string
  organization_id: string | null
  event_id: string | null
  author_user_id: string
  title: string
  body: string
  category: string
  priority: NotificationPriority
  audience_type: string
  audience: Record<string, unknown>
  channels: string[]
  template_id: string | null
  status: string
  timezone: string
  scheduled_for: string | null
  sent_at: string | null
  recipient_count: number
  action_url: string | null
  failure_reason: string | null
  created_at: string
  read_count: number
  read_rate: number
  channel_stats: ChannelStat[]
}

export interface MessageTemplate {
  id: string
  name: string
  key: string
  channel: string
  category: string
  subject: string
  body: string
  event_id: string | null
  is_system: boolean
}

export interface NotificationRule {
  id: string
  name: string
  trigger: string
  channels: string[]
  category: string
  priority: NotificationPriority
  template_id: string | null
  offset_minutes: number | null
  audience_type: string
  event_id: string | null
  enabled: boolean
}

export interface AudiencePreview {
  count: number
  sample: Array<{ id: string, name: string, email: string }>
}

export interface DeliveryAnalytics {
  notifications: number
  unread: number
  read: number
  read_rate: number
  deliveries: ChannelStat[]
}

export const NOTIFICATION_CATEGORIES = [
  'account',
  'registration',
  'approval',
  'payment',
  'ticket',
  'schedule',
  'reminder',
  'checkpoint',
  'attendance',
  'cancellation',
  'subscription',
  'announcement',
  'marketing'
] as const

export const NOTIFICATION_TRIGGERS = [
  { value: 'account.welcome', label: 'Account welcome' },
  { value: 'account.password_changed', label: 'Password changed' },
  { value: 'registration.confirmed', label: 'Registration confirmed' },
  { value: 'registration.cancelled', label: 'Registration cancelled' },
  { value: 'approval.granted', label: 'Approval granted' },
  { value: 'approval.rejected', label: 'Approval rejected' },
  { value: 'approval.received', label: 'Application received' },
  { value: 'approval.info_requested', label: 'More information requested' },
  { value: 'payment.received', label: 'Payment received' },
  { value: 'payment.failed', label: 'Payment failed' },
  { value: 'payment.pending', label: 'Payment pending' },
  { value: 'order.expired', label: 'Reservation expired' },
  { value: 'booking.requested', label: 'New booking request' },
  { value: 'booking.request_received', label: 'Booking request received' },
  { value: 'booking.payment_reported', label: 'Payment reported' },
  { value: 'booking.declined', label: 'Booking declined' },
  { value: 'booking.request_cancelled', label: 'Booking request withdrawn' },
  { value: 'ticket.issued', label: 'Ticket issued' },
  { value: 'schedule.changed', label: 'Schedule changed' },
  { value: 'session.reminder', label: 'Session reminder' },
  { value: 'checkpoint.updated', label: 'Checkpoint update' },
  { value: 'attendance.recorded', label: 'Attendance recorded' },
  { value: 'event.cancelled', label: 'Event cancelled' },
  { value: 'event.announcement', label: 'Announcement' },
  { value: 'subscription.activated', label: 'Subscription activated' },
  { value: 'subscription.expiring', label: 'Subscription expiring' },
  { value: 'subscription.expired', label: 'Subscription expired' },
  { value: 'subscription.trial', label: 'Trial update' },
  { value: 'subscription.payment_issue', label: 'Subscription payment issue' },
  { value: 'subscription.suspended', label: 'Subscription suspended' },
  { value: 'subscription.usage', label: 'Subscription usage alert' }
] as const

export interface FailedDelivery {
  id: string
  notification_id: string
  channel: string
  status: string
  provider: string | null
  attempt_count: number
  max_attempts: number
  last_error: string | null
  next_retry_at: string | null
  updated_at: string | null
  notification: {
    id: string
    email: string | null
    title: string
    category: string
  } | null
}
