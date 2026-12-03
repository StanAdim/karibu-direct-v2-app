import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import type {
  ActivityLog,
  User,
  UserAdminCreateInput,
  UserDirectoryStats,
  UserRole,
  UserStatus,
  UserUpdateInput
} from '~/types'
import { useApi } from '~/composables/useApi'
import { cookieAuthHeaders } from '~/utils/jwt'
import { unwrapList, unwrapResource } from '~/utils/unwrapApiResource'
import { extractPaginatedRows, normalizePagedMeta, toFiniteNumber } from '~/utils/pagination'

interface UsersState {
  users: User[]
  currentUser: User | null
  loading: boolean
  pagination: {
    total: number
    page: number
    per_page: number
    last_page: number
  }
  filters: {
    role?: UserRole
    status?: UserStatus
    search?: string
  }
}

export type UserActivityLogsPagination = {
  total: number
  page: number
  size: number
  total_pages: number
  has_next: boolean
  has_prev: boolean
}

export const useUsersStore = defineStore('users', () => {
  // States
  const users = ref<User[]>([])
  const currentUser = ref<User | null>(null)
  const loading = ref(false)
  const activityLogs = ref<ActivityLog[]>([])
  const loadingActivityLogs = ref(false)
  const pagination = ref<UsersState['pagination']>({
    total: 0,
    page: 1,
    per_page: 10,
    last_page: 1
  })
  const filters = ref<UsersState['filters']>({})
  const api = useApi()

  // Getters
  const admins = computed<User[]>(() => {
    return users.value.filter(user => user.primary_role?.name === 'Admin')
  })

  const organizers = computed<User[]>(() => {
    return users.value.filter(user => user.primary_role?.name === 'Organizer')
  })

  const attendees = computed<User[]>(() => {
    return users.value.filter(user => user.primary_role?.name === 'Attendee')
  })

  const activeUsers = computed<User[]>(() => {
    return users.value.filter(user => user.status === 'active')
  })

  const hasMorePages = computed<boolean>(() => {
    return pagination.value.page < pagination.value.last_page
  })

  // Actions
  const fetchUsers = async (userFilters?: { role?: UserRole; status?: UserStatus; search?: string }): Promise<void> => {
    loading.value = true
    filters.value = userFilters || {}

    try {
      const safePage = toFiniteNumber(pagination.value.page, 1)
      const safePerPage = toFiniteNumber(pagination.value.per_page, 10)

      const params = new URLSearchParams()

      params.append('page', String(safePage))
      params.append('size', String(safePerPage))
      params.append('per_page', String(safePerPage))

      if (userFilters?.role) params.append('role', userFilters.role)
      if (userFilters?.status) params.append('status', userFilters.status)
      if (userFilters?.search) params.append('search', userFilters.search)

      const raw = await api.get<unknown>(`/users/?${params.toString()}`)
      const { rows, meta } = extractPaginatedRows<User>(raw)
      users.value = rows
      pagination.value = normalizePagedMeta(meta, {
        total: pagination.value.total,
        page: safePage,
        per_page: safePerPage,
        last_page: pagination.value.last_page
      })
    }
    finally {
      loading.value = false
    }
  }

  const fetchUser = async (id: string): Promise<User | null> => {
    loading.value = true

    try {
      const user = unwrapResource<User>(await api.get<User | { data: User }>(`/users/${id}`))

      currentUser.value = user
      return user
    }
    catch {
      currentUser.value = null
      return null
    }
    finally {
      loading.value = false
    }
  }

  /**
   * GET `/activity-logs/user/{user_id}?page=&size=` — paginated stream (server meta in `meta.pagination`).
   */
  const fetchUserActivityLogsPaginated = async (
    userId: string,
    opts: {
      page: number
      size: number
      action?: string
      status?: string
      created_from?: string
      created_to?: string
      exclude_http?: boolean
    }
  ): Promise<{ items: ActivityLog[]; pagination: UserActivityLogsPagination }> => {
    if (!userId) {
      return {
        items: [],
        pagination: {
          total: 0,
          page: 1,
          size: opts.size,
          total_pages: 1,
          has_next: false,
          has_prev: false
        }
      }
    }

    type Envelope = {
      data?: ActivityLog[]
      meta?: {
        pagination?: {
          total?: number
          page?: number
          size?: number
          total_pages?: number
          has_next?: boolean
          has_prev?: boolean
        }
      }
    }

    const raw = await api.get<Envelope>(`/activity-logs/user/${encodeURIComponent(userId)}`, {
      params: {
        page: opts.page,
        size: opts.size,
        ...(opts.action ? { action: opts.action } : {}),
        ...(opts.status ? { status: opts.status } : {}),
        ...(opts.created_from ? { created_from: opts.created_from } : {}),
        ...(opts.created_to ? { created_to: opts.created_to } : {}),
        ...(typeof opts.exclude_http === 'boolean' ? { exclude_http: opts.exclude_http } : {})
      },
      suppressErrorToast: true
    })

    const items = Array.isArray(raw?.data) ? raw.data : []
    const p = raw?.meta?.pagination
    const total = Number(p?.total ?? 0)
    const size = Number(p?.size ?? opts.size)
    const pageNum = Number(p?.page ?? opts.page)
    const totalPages = Math.max(
      1,
      Number(p?.total_pages ?? (size > 0 ? Math.ceil(total / size) || 1 : 1))
    )

    return {
      items,
      pagination: {
        total,
        page: pageNum,
        size,
        total_pages: totalPages,
        has_next: p?.has_next ?? pageNum < totalPages,
        has_prev: p?.has_prev ?? pageNum > 1
      }
    }
  }

  /**
   * GET /api/v1/activity-logs/user/{user_id}
   * Backend response shape may vary (plain array, `{ data: [] }`, etc.).
   */
  const fetchUserActivityLogs = async (userId: string): Promise<ActivityLog[]> => {
    if (!userId) {
      activityLogs.value = []
      return []
    }

    loadingActivityLogs.value = true
    try {
      const raw = await api.get<unknown>(`/activity-logs/user/${encodeURIComponent(userId)}`)

      // Most common shapes supported by unwrapList; we also check a few common alternatives.
      const unwrapped = unwrapList<ActivityLog>(raw)
      if (unwrapped.data.length) {
        activityLogs.value = unwrapped.data
        return unwrapped.data
      }

      const obj = raw as Record<string, unknown>
      const maybeList =
        (Array.isArray(obj.logs) ? obj.logs : undefined)
        ?? (Array.isArray(obj.activity_logs) ? obj.activity_logs : undefined)
        ?? (Array.isArray(obj.items) ? obj.items : undefined)

      const list = maybeList ?? []
      activityLogs.value = list
      return list
    }
    finally {
      loadingActivityLogs.value = false
    }
  }

  const fetchDirectoryStats = async (days = 30): Promise<UserDirectoryStats> => {
    const raw = await api.get<UserDirectoryStats | { data: UserDirectoryStats }>(
      `/users/stats?days=${days}`,
      { suppressErrorToast: true }
    )
    return unwrapResource<UserDirectoryStats>(raw)
  }

  const createUser = async (input: UserAdminCreateInput): Promise<User> => {
    loading.value = true

    try {
      const user = unwrapResource<User>(await api.post<User | { data: User }>('/users/', {
        email: input.email,
        password: input.password,
        first_name: input.first_name,
        last_name: input.last_name,
        phone: input.phone,
        role_id: input.role_id,
        is_verified: input.is_verified,
        is_admin: input.is_admin,
        status: input.status
      }))

      users.value.unshift(user)
      return user
    }
    finally {
      loading.value = false
    }
  }

  const applyUser = (user: User): User => {
    const index = users.value.findIndex(u => u.id === user.id)
    if (index !== -1) {
      users.value[index] = user
    }
    if (currentUser.value?.id === user.id) {
      currentUser.value = user
    }
    return user
  }

  const updateUser = async (id: string, input: UserUpdateInput): Promise<User> => {
    loading.value = true

    try {
      const user = unwrapResource<User>(
        await api.put<User | { data: User }>(`/users/${id}/admin`, {
          first_name: input.first_name,
          last_name: input.last_name,
          phone: input.phone,
          status: input.status,
          is_active: input.is_active,
          is_admin: input.is_admin,
          is_verified: input.is_verified
        })
      )
      return applyUser(user)
    }
    finally {
      loading.value = false
    }
  }

  const deleteUser = async (id: string): Promise<void> => {
    loading.value = true

    try {
      await api.delete(`/users/${id}`)

      users.value = users.value.filter(u => u.id !== id)

      if (currentUser.value?.id === id) {
        currentUser.value = null
      }
    }
    finally {
      loading.value = false
    }
  }

  const suspendUser = async (id: string): Promise<User> => {
    return updateUser(id, { status: 'suspended', is_active: false })
  }

  const activateUser = async (id: string): Promise<User> => {
    const user = unwrapResource<User>(
      await api.post<User | { data: User }>(`/users/${id}/activate`)
    )
    return applyUser(user)
  }

  const deactivateUser = async (id: string): Promise<User> => {
    const user = unwrapResource<User>(
      await api.post<User | { data: User }>(`/users/${id}/deactivate`)
    )
    return applyUser(user)
  }

  const verifyUser = async (id: string): Promise<User> => {
    const user = unwrapResource<User>(
      await api.put<User | { data: User }>(`/users/${id}/admin`, {
        is_verified: true
      })
    )
    return applyUser(user)
  }

  const setPage = (page: number): void => {
    pagination.value.page = page
  }

  const setPerPage = (per_page: number): void => {
    pagination.value.per_page = per_page
    pagination.value.page = 1
  }

  const clearCurrentUser = (): void => {
    currentUser.value = null
  }

  const clearFilters = (): void => {
    filters.value = {}
    pagination.value.page = 1
  }

  /**
   * Assigns a role via `POST /api/v1/users/{user_id}/roles/{role_id}`.
   * Refetches the user to update the local list (response shape may vary).
   */
  const assignUserRole = async (userId: string, roleId: string): Promise<User> => {
    await api.post(`/users/${userId}/roles/${roleId}`, undefined, { suppressErrorToast: true })
    const user = unwrapResource<User>(
      await api.get<User | { data: User }>(`/users/${userId}`, { suppressErrorToast: true })
    )
    return applyUser(user)
  }

  /**
   * Sets a user's primary role via `PUT /api/v1/users/{user_id}/primary-role`.
   * Refetches the user to update the local list (response shape may vary).
   */
  const setUserPrimaryRole = async (userId: string, roleId: string): Promise<User> => {
    await api.put(`/users/${userId}/primary-role`, { role_id: roleId }, { suppressErrorToast: true })
    const user = unwrapResource<User>(
      await api.get<User | { data: User }>(`/users/${userId}`, { suppressErrorToast: true })
    )
    return applyUser(user)
  }

  return {
    // State
    users,
    currentUser,
    loading,
    activityLogs,
    loadingActivityLogs,
    pagination,
    filters,

    // Getters
    admins,
    organizers,
    attendees,
    activeUsers,
    hasMorePages,

    // Actions
    fetchUsers,
    fetchUser,
    fetchDirectoryStats,
    fetchUserActivityLogs,
    fetchUserActivityLogsPaginated,
    createUser,
    updateUser,
    deleteUser,
    suspendUser,
    activateUser,
    deactivateUser,
    verifyUser,
    setPage,
    setPerPage,
    clearCurrentUser,
    clearFilters,
    assignUserRole,
    setUserPrimaryRole
  }
})

function getAuthHeaders(): Record<string, string> {
  return cookieAuthHeaders('GET')
}
