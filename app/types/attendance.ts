import type { Participant } from './participant'

/** POST /attendance/checkin */
export interface QrCheckInPayload {
  qr_code: string
  event_id?: string
  session_id?: string
  checkpoint_id?: string
  notes?: string
}

export interface AttendanceRecord {
  id: string
  event_id: string
  session_id?: string
  registration_id?: string
  participant_id?: string
  user_id?: string
  checked_in_at: string
  checked_out_at?: string
  source?: 'qr' | 'manual' | 'api'
  participant?: Participant
}

/** GET /attendance/event/{event_id} */
export interface EventAttendanceStats {
  event_id: string
  event_title: string
  total_registrations: number
  total_checked_in: number
  attendance_rate: number
  session_attendance: Array<Record<string, unknown>>
  checkpoint_stats: Array<{
    checkpoint_id: string
    name: string
    type: string
    scans: number
  }>
}

export interface SessionAttendanceStats {
  session_id: string
  registered: number
  checked_in: number
  capacity?: number
  no_show?: number
  updated_at?: string
}
