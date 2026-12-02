import type { PaginatedResponse, PlatformRole } from '~/types'

function parseRoleRow(row: unknown): PlatformRole | null {
  if (!row || typeof row !== 'object') return null
  const o = row as Record<string, unknown>
  const id = o.id != null ? String(o.id) : ''
  const rawName = o.name ?? o.title
  const name = rawName != null ? String(rawName) : ''
  if (!id || !name) return null
  return { id, name }
}

export function normalizeRolesResponse(res: unknown): PlatformRole[] {
  if (Array.isArray(res)) {
    return res.map(parseRoleRow).filter((r): r is PlatformRole => r != null)
  }
  if (res && typeof res === 'object' && 'data' in res) {
    const data = (res as { data: unknown }).data
    if (Array.isArray(data)) {
      return data.map(parseRoleRow).filter((r): r is PlatformRole => r != null)
    }
  }
  return []
}

export function usePlatformRoles() {
  const api = useApi()
  const notifications = useNotifications()
  const roles = ref<PlatformRole[]>([])
  const loading = ref(false)

  async function load(opts?: { silent?: boolean }): Promise<PlatformRole[]> {
    loading.value = true
    try {
      const res = await api.get<PaginatedResponse<PlatformRole> | PlatformRole[]>(
        '/roles/',
        { suppressErrorToast: true }
      )
      roles.value = normalizeRolesResponse(res)
      return roles.value
    }
    catch {
      roles.value = []
      if (!opts?.silent) {
        notifications.error({
          title: 'Could not load roles',
          description: 'Roles list is unavailable. Try refreshing the page.'
        })
      }
      return []
    }
    finally {
      loading.value = false
    }
  }

  return { roles, loading, load }
}
