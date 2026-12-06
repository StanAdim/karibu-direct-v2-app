import type { Ticket } from './ticket'

/** POST /registrations/ */
export interface RegisterForEventPayload {
  event_id: string
  ticket_type_id: string
  quantity?: number
  payment_method?: string
  participants?: {
    first_name: string
    last_name: string
    email: string
    phone?: string
  }[]
}

/** POST /registrations/checkin — matches API CheckInRequest */
export interface RegistrationCheckInPayload {
  qr_token?: string
  qr_code?: string
  code?: string
  ticket_number?: string
  confirmation_code?: string
}

/** POST /checkins/verify */
export interface TicketVerifyResult {
  valid: boolean
  verified: boolean
  can_check_in: boolean
  reason: string | null
  registration_id: string | null
  ticket_number: string | null
  confirmation_code: string | null
  attendee_name: string | null
  attendee_email: string | null
  ticket_type_name: string | null
  event_id: string | null
  event_title: string | null
  status: string | null
  checked_in: boolean
  checked_in_at: string | null
  payment_ok: boolean
}

export interface TicketScanConfirmation {
  code: string
  attendeeName: string | null
  ticketNumber: string | null
  eventTitle: string | null
}

export type RegistrationTicket = Ticket
