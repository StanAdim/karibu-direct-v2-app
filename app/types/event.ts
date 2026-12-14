import type { User } from './user'

export interface Event {
  id: string
  title: string
  slug: string
  description: string
  short_description?: string
  cover_image?: string
  /** Square tile used on event listings; falls back to cover_image when absent. */
  listing_image?: string
  start_date: string
  end_date: string
  timezone: string
  venue: EventVenue
  status: EventStatus
  visibility: EventVisibility
  capacity: number
  registered_count: number
  organizer_id: string
  /** Some organizer detail payloads embed a display name directly */
  organizer_name?: string
  /** Optional counts returned by organizer/event detail APIs */
  sessions_count?: number
  checkpoints_count?: number
  lineup?: EventPublicSessionItem[]
  organizer?: User & { organization?: EventOrganizerOrganization | null; is_verified?: boolean }
  categories: string[]
  tags: string[]
  ticket_types: TicketType[]
  settlement_currency?: string
  /** Present on list/explore payloads (ticket types themselves are omitted there). */
  min_ticket_price?: number | null
  max_ticket_price?: number | null
  ticket_currency?: string | null
  settings: EventSettings
  created_at: string
  updated_at: string
  is_saved?: boolean
  is_featured?: boolean
  featured_order?: number
  /** Optional aggregates returned by some organizer/event detail endpoints */
  revenue_total?: number
  average_ticket_price?: number
  order_count?: number
  checkin_count?: number
}

export type EventStatus = 'draft' | 'published' | 'cancelled' | 'completed' | 'archived'

export type EventVisibility = 'public' | 'private' | 'unlisted'

/** Approved organization details nested on public/authenticated event organizer payloads. */
export interface EventOrganizerOrganization {
  name: string
  type?: string | null
  description?: string | null
  website?: string | null
  logo_url?: string | null
  contact_email?: string | null
  phone?: string | null
  country?: string | null
  region?: string | null
  district?: string | null
  verified?: boolean
}

export interface EventPublicSessionItem {
  id: string
  title: string
  description?: string | null
  start_time: string
  end_time: string
  room?: string | null
  session_type?: string | null
  track_name?: string | null
  status: string
}

export interface EventVenue {
  type: string
  name?: string
  address?: string
  /** Derived by the API from the selected region when drill-down ids are set. */
  city?: string
  country?: string
  /** Location drill-down ids (`locations.id`). */
  region_id?: number | null
  district_id?: number | null
  ward_id?: number | null
  /** Names resolved by the API from the ids above. */
  region?: string | null
  district?: string | null
  ward?: string | null
  coordinates?: {
    lat: number
    lng: number
  }
  virtual_url?: string
  virtual_platform?: string
}

export type TicketTypeStatus = 'available' | 'unavailable' | 'sold_out' | 'expired' | 'hidden' | string

export interface TicketType {
  id: string
  event_id?: string
  name: string
  description?: string | null
  price: number
  currency: string
  quantity: number
  sold_count?: number
  reserved_count?: number
  max_per_order: number
  sales_start?: string | null
  sales_end?: string | null
  status: TicketTypeStatus
  deleted_at?: string | null
  created_at?: string
  updated_at?: string
}

export interface EventSettings {
  require_approval: boolean
  allow_waitlist: boolean
  show_attendee_count: boolean
  enable_check_in: boolean
  enable_notifications: boolean
  /** Shown to attendees after they request a booking (mobile money number, bank details, ...). */
  payment_instructions?: string | null
  custom_fields?: EventCustomField[]
}

export interface EventCustomField {
  id: string
  label: string
  type: 'text' | 'number' | 'select' | 'checkbox' | 'date'
  required: boolean
  options?: string[]
}

/** Event taxonomy option from `GET /events/categories/`. */
export interface EventCategory {
  id: string
  name: string
  slug?: string
  description?: string
  is_active?: boolean
  sort_order?: number
}

export type EventExploreSortBy = 'relevancy' | 'date' | 'price_asc' | 'price_desc'

/** Row from anonymous `GET /events/public/featured` (admin-featured landing slider). */
export interface EventFeaturedHeroItem {
  id: string
  title: string
  slug: string
  short_description?: string | null
  cover_image?: string | null
  listing_image?: string | null
  start_date: string
  end_date: string
  timezone: string
  venue_name?: string | null
  venue_city?: string | null
  venue_label: string
  venue_type?: string | null
  registration_url: string
  featured_order: number
}

/** Row from anonymous `GET /events/public/browse` (published + public only). */
export interface EventPublicBrowseItem {
  id: string
  title: string
  slug: string
  cover_image?: string | null
  listing_image?: string | null
  start_date: string
  end_date: string
  timezone: string
  venue_city?: string | null
  venue_name?: string | null
  primary_category_name?: string | null
  min_ticket_price?: number | null
  currency?: string | null
}

export interface EventCreateInput {
  title: string
  description: string
  short_description?: string
  cover_image?: string
  listing_image?: string
  start_date: string
  end_date: string
  timezone: string
  venue: EventVenue
  visibility: EventVisibility
  capacity: number
  /** Category ids returned by the categories API. */
  categories?: string[]
  tags?: string[]
  settlement_currency?: string
}

export interface EventUpdateInput extends Partial<EventCreateInput> {
  status?: EventStatus
  settings?: Partial<EventSettings>
}

export interface EventFilters {
  status?: EventStatus
  visibility?: EventVisibility
  /** Legacy: category id or label used by older clients; prefer `category_id`. */
  category?: string
  /** Taxonomy category UUID from `GET /events/categories/`. */
  category_id?: string | null
  /** Multiple taxonomy UUIDs; API uses OR semantics (match any selected category). */
  category_ids?: string[]
  price_min?: number | null
  price_max?: number | null
  location?: string | null
  sort_by?: EventExploreSortBy
  search?: string
  start_date?: string
  end_date?: string
  organizer_id?: string
  /** Only events where now is between start_date and end_date (server-side). */
  live_only?: boolean
}

export interface EventStats {
  total_registrations: number
  checked_in: number
  tickets_sold: number
  revenue: number
  page_views: number
  conversion_rate: number
}

export function isEventLive(event: Event): boolean {
  const now = new Date()
  const start = new Date(event.start_date)
  const end = new Date(event.end_date)
  return now >= start && now <= end && event.status === 'published'
}

export function isEventUpcoming(event: Event): boolean {
  const now = new Date()
  const start = new Date(event.start_date)
  return now < start && event.status === 'published'
}

export function isEventPast(event: Event): boolean {
  const now = new Date()
  const end = new Date(event.end_date)
  return now > end
}

export function getEventCapacityPercentage(event: Event): number {
  if (event.capacity === 0) return 0
  return Math.round((event.registered_count / event.capacity) * 100)
}

export type AdminEventEditArea = 'details' | 'sessions' | 'ticket_types' | 'checkpoints' | 'attendees'

export type AdminEventEditRequestStatus = 'pending' | 'granted' | 'denied' | 'revoked' | 'cancelled'

export const ADMIN_EVENT_EDIT_AREA_OPTIONS: Array<{ id: AdminEventEditArea, label: string, hint: string }> = [
  { id: 'details', label: 'Event details', hint: 'Title, description, venue, schedule, cover, settings' },
  { id: 'sessions', label: 'Sessions', hint: 'Agenda, speakers, and session content' },
  { id: 'ticket_types', label: 'Ticket types', hint: 'Prices, quantities, and sales windows' },
  { id: 'checkpoints', label: 'Checkpoints', hint: 'Entry points and scan locations' },
  { id: 'attendees', label: 'Attendees', hint: 'Check-in and attendee list actions' }
]

export interface EventAdminEditRequest {
  id: string
  event_id: string
  event_title: string
  requested_by_id: string
  requester_name?: string | null
  requester_email?: string | null
  requested_areas: AdminEventEditArea[]
  granted_areas: AdminEventEditArea[]
  status: AdminEventEditRequestStatus
  message?: string | null
  organizer_note?: string | null
  reviewed_at?: string | null
  created_at: string
  updated_at: string
}

export interface EventAdminEditAccess {
  is_organizer: boolean
  granted_areas: AdminEventEditArea[]
  pending: EventAdminEditRequest | null
}
