import { defineStore } from 'pinia'
import { unwrapResource } from '~/utils/unwrapApiResource'

export interface TenantGovernanceStatus {
  organization_id: string | null
  organization_name: string | null
  role: string | null
  agreement_version: string
  agreement_required: boolean
  accepted: boolean
  accepted_at: string | null
  can_accept: boolean
  provider_responsibilities: string[]
  tenant_responsibilities: string[]
  separation: string[]
  access_grants: Array<{
    id: string
    grantee_user_id: string
    purpose: string
    scopes: string[]
    expires_at: string
    revoked_at: string | null
  }>
}

export interface TenantDirectoryRow {
  organization_id: string
  organization_name: string
  owner_user_id: string
  status: string
  agreement_accepted: boolean
  accepted_at: string | null
  active_grants: number
}

export interface TenantAccessGrantRow {
  id: string
  organization_id: string
  grantee_user_id: string
  granted_by_user_id: string
  purpose: string
  scopes: string[]
  expires_at: string
  revoked_at: string | null
}

export const useGovernanceStore = defineStore('governance', () => {
  const api = useApi()
  const status = ref<TenantGovernanceStatus | null>(null)
  const loading = ref(false)

  async function fetchStatus(): Promise<TenantGovernanceStatus | null> {
    loading.value = true
    try {
      const raw = await api.get<TenantGovernanceStatus | { data: TenantGovernanceStatus }>(
        '/organizer/governance'
      )
      status.value = unwrapResource(raw)
      return status.value
    }
    finally {
      loading.value = false
    }
  }

  async function acceptAgreement(): Promise<void> {
    const raw = await api.post<TenantGovernanceStatus | { data: TenantGovernanceStatus }>(
      '/organizer/governance'
    )
    status.value = unwrapResource(raw)
  }

  return { status, loading, fetchStatus, acceptAgreement }
})
