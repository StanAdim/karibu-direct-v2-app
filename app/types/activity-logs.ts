export interface ActivityLog {
  id?: string | number
  user_id?: string | null
  action?: string
  type?: string
  title?: string
  description?: string
  details?: string
  meta?: unknown
  metadata?: Record<string, unknown> | unknown
  entity?: unknown
  entity_type?: string | null
  entity_id?: string | null
  entity_name?: string
  status?: string
  ip_address?: string | null
  user_agent?: string | null
  created_at?: string
  timestamp?: string
  /**
   * Backend fields are not fully known yet, so we keep the object open.
   * This prevents type errors when the API returns additional keys.
   */
  [key: string]: unknown
}

export const ACTIVITY_ACTIONS = [
  'LOGIN',
  'LOGOUT',
  'TOKEN_REFRESH',
  'USER_REGISTERED',
  'CREATE_EVENT',
  'UPDATE_EVENT',
  'DELETE_EVENT',
  'VIEW_EVENT',
  'EVENT_PUBLISHED',
  'EVENT_CANCELLED',
  'EVENT_FEATURED',
  'TICKET_PURCHASE',
  'TICKET_TYPE_CREATED',
  'TICKET_TYPE_UPDATED',
  'TICKET_TYPE_DELETED',
  'REGISTRATION_CREATE',
  'REGISTRATION_CANCEL',
  'REGISTRATION_CHECKED_IN',
  'PAYMENT_INITIATED',
  'PAYMENT_COMPLETED',
  'PAYMENT_FAILED',
  'PROFILE_UPDATE',
  'ORGANIZER_APPLICATION_CREATED',
  'ORGANIZER_APPLICATION_UPDATED',
  'ORGANIZER_APPLICATION_APPROVED',
  'ORGANIZER_APPLICATION_REJECTED',
  'ORGANIZER_APPLICATION_REVIEW_REQUESTED',
  'CHECKPOINT_SCAN_RECORDED',
  'ATTENDANCE_QR_CHECKIN_RECORDED',
  'EXPORT_CREATED',
  'EXPORT_COMPLETED',
  'EXPORT_FAILED',
  'EXPORT_CANCELLED',
  'EXPORT_DOWNLOADED',
  'EXPORT_DELETED',
  'EXPORT_RETRIED',
  'ADMIN_ACTION',
  'VERIFICATION_SUCCEEDED',
  'VERIFICATION_LOCKED',
  'VERIFICATION_STATUS_CHANGED',
  'VERIFICATION_CONTACT_CHANGED',
  'VERIFICATION_ACTION_BLOCKED',
  'ROLE_ASSIGN',
  'USER_SUSPEND',
  'HTTP_REQUEST'
] as const

export type ActivityActionName = (typeof ACTIVITY_ACTIONS)[number]
