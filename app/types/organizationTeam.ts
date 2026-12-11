export type OrgRole =
  | 'owner'
  | 'admin'
  | 'event_manager'
  | 'event_coordinator'
  | 'finance_officer'
  | 'registration_manager'
  | 'checkin_officer'
  | 'auditor'

export type OrgPermission =
  | 'org.team.manage'
  | 'org.profile.view'
  | 'org.profile.manage'
  | 'org.billing.view'
  | 'org.billing.manage'
  | 'org.event.view'
  | 'org.event.create'
  | 'org.event.update'
  | 'org.event.delete'
  | 'org.ticket.manage'
  | 'org.session.manage'
  | 'org.checkpoint.manage'
  | 'org.registration.view'
  | 'org.registration.manage'
  | 'org.checkin.perform'
  | 'org.finance.view'
  | 'org.finance.manage'
  | 'org.analytics.view'
  | 'org.badge.view'
  | 'org.badge.configure'
  | 'org.badge.generate'
  | 'org.badge.issue'
  | 'org.badge.print'
  | 'org.badge.revoke'
  | 'org.badge.verify'
  | 'org.communications.manage'
  | 'org.export.view'
  | 'org.export.create'
  | 'org.export.download'
  | 'org.export.delete'
  | 'org.export.manage'

export interface AuthOrganization {
  organization_id: string
  organization_name: string
  owner_user_id: string
  role: OrgRole | string
  role_label: string
  permissions: string[]
  event_ids: string[] | null
  is_owner: boolean
  multiple_event_teams: boolean
}

export interface TeamMember {
  id: string
  user_id: string
  email: string
  first_name: string
  last_name: string
  role: string
  role_label: string
  status: string
  event_ids: string[]
  invited_by_id: string | null
  created_at: string
  updated_at: string
}

export interface TeamInvitation {
  id: string
  email: string
  role: string
  role_label: string
  status: string
  event_ids: string[]
  expires_at: string
  invited_by_id: string
  created_at: string
  updated_at: string
}

export interface IssuedTeamInvitation extends TeamInvitation {
  accept_url: string
  emailed: boolean
}

export interface OrgRoleOption {
  value: string
  label: string
  description: string
  abilities: string[]
}

export interface TeamOverview {
  organization: AuthOrganization
  members: TeamMember[]
  invitations: TeamInvitation[]
  seat_limit: number | null
  seats_used: number
  multiple_event_teams: boolean
  roles: OrgRoleOption[]
}

export interface InvitationPreview {
  organization_name: string
  role: string
  role_label: string
  email: string
  expires_at: string
  event_count: number
}
