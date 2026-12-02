export interface AnalyticsCoverage {
  key: string
  captured: boolean
  note: string
}

export interface AnalyticsKpi {
  key: string
  label: string
  value: number
  display: string
  previous: number | null
  change_percent: number | null
  hint: string | null
  href: string | null
}

export interface AnalyticsSlice {
  key: string
  label: string
  value: number
  percent: number
}

export interface AnalyticsSeriesPoint {
  date: string
  values: Record<string, number>
}

export interface AnalyticsRankingRow {
  id: string
  name: string
  href?: string | null
  metrics: Record<string, string | number | null>
}

export interface AnalyticsTable {
  rows: AnalyticsRankingRow[]
  total: number
  page: number
  size: number
}

export interface AnalyticsSnapshot {
  generated_at: string
  currency: string
  scope: {
    organizer_id: string | null
    event_id: string | null
    date_from: string | null
    date_to: string | null
    ticket_type_id: string | null
    registration_status: string | null
    participation_type: string | null
    group_by: string
  }
  comparison: {
    previous_from: string | null
    previous_to: string | null
  }
  coverage: AnalyticsCoverage[]
  kpis: AnalyticsKpi[]
  series: Record<string, AnalyticsSeriesPoint[]>
  breakdowns: Record<string, AnalyticsSlice[]>
  rankings: Record<string, AnalyticsRankingRow[]>
  events: AnalyticsRankingRow[]
  unsupported: AnalyticsCoverage[]
}

export interface AnalyticsQuery {
  days?: number
  event_id?: string
  organizer_id?: string
  registration_status?: string
  participation_type?: string
  group_by?: 'day' | 'week' | 'month'
  ticket_type_id?: string
}

export type AnalyticsAudience = 'admin' | 'organizer'
