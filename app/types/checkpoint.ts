export interface Checkpoint {
  id: string
  event_id: string
  name: string
  description?: string
  type: CheckpointType
  checkpoint_type?: CheckpointType
  location?: string
  is_active: boolean
  scan_count: number
  settings: CheckpointSettings
  created_at: string
  updated_at: string
}

export type CheckpointType = string

export interface CheckpointSettings {
  allow_multiple_scans: boolean
  require_ticket: boolean
  restrict_to_ticket_types?: string[]
  max_capacity?: number
  auto_close?: string
}

/** POST /checkpoints/scan */
export interface CheckpointScanPayload {
  checkpoint_id: string
  qr_code?: string
  ticket_code?: string
  registration_id?: string
}

export interface CheckpointScan {
  id: string
  checkpoint_id: string
  participant_id: string
  ticket_id?: string
  scanned_at: string
  scanned_by?: string
  status: ScanStatus
  notes?: string
}

export type ScanStatus = 'success' | 'failed' | 'duplicate' | 'invalid_ticket' | 'capacity_reached'

export interface CheckpointCreateInput {
  event_id: string
  name: string
  description?: string
  type: CheckpointType
  checkpoint_type?: CheckpointType
  location?: string
  settings?: Partial<CheckpointSettings>
}

export interface CheckpointUpdateInput extends Partial<Omit<CheckpointCreateInput, 'event_id'>> {
  is_active?: boolean
}

export interface CheckpointStats {
  total_scans: number
  unique_scans: number
  failed_scans: number
  last_scan_time?: string
  scans_by_hour: { hour: string; count: number }[]
}

export function getCheckpointTypeLabel(type: CheckpointType): string {
  const labels: Record<string, string> = {
    entrance: 'Entrance',
    entry: 'Entrance',
    exit: 'Exit',
    room: 'Room',
    session: 'Session check-in',
    workshop: 'Workshop',
    exhibition: 'Exhibition',
    booth: 'Booth',
    networking: 'Networking',
    food: 'Food',
    other: 'Other',
    custom: 'Custom'
  }
  return labels[type] || type.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
}

export function getCheckpointTypeIcon(type: CheckpointType): string {
  const icons: Record<string, string> = {
    entrance: 'i-lucide-log-in',
    entry: 'i-lucide-log-in',
    exit: 'i-lucide-log-out',
    room: 'i-lucide-door-open',
    session: 'i-lucide-calendar-check',
    workshop: 'i-lucide-hammer',
    exhibition: 'i-lucide-store',
    booth: 'i-lucide-store',
    networking: 'i-lucide-handshake',
    food: 'i-lucide-utensils',
    other: 'i-lucide-qr-code',
    custom: 'i-lucide-qr-code'
  }
  return icons[type] || 'i-lucide-qr-code'
}
