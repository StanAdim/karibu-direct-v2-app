import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import type { LoginCredentials, LoginResponse, RegisterCredentials, RegisterResponse, User, UserRole } from '~/types'
import { captureCsrfFromResponse, clearLegacyTokenCookies, clearRememberedCsrfToken } from '~/utils/jwt'
import { useApi } from '~/composables/useApi'
import { normalizeFetchError } from '~/utils/normalizeFetchError'

export const useAuthStore = defineStore('auth', () => {
  const user = ref<User | null>(null)
  const token = ref<string | null>(null)
  const loading = ref(false)
  const initialized = ref(false)
  const api = useApi()

  const isAuthenticated = computed<boolean>(() => Boolean(user.value))

  const currentUser = computed<User | null>(() => user.value)

  const resolvePrimaryUserRole = (): UserRole | null => {
    const roleName = user.value?.primary_role?.name
    if (roleName === 'Admin' || roleName === 'Organizer' || roleName === 'Attendee') {
      return roleName
    }
    return null
  }

  const userRole = computed<UserRole | null>(() => resolvePrimaryUserRole())

  const isAdmin = computed<boolean>(() => {
    if (user.value?.is_admin) return true
    return resolvePrimaryUserRole() === 'Admin'
  })

  const isOrganizer = computed<boolean>(() => resolvePrimaryUserRole() === 'Organizer')

  const isAttendee = computed<boolean>(() => resolvePrimaryUserRole() === 'Attendee')

  const hasRole = (roles: UserRole[]): boolean => {
    const role = resolvePrimaryUserRole()
    if (!role) return false
    return roles.includes(role)
  }

  const hasPermission = (permission: string): boolean => {
    if (user.value?.is_admin) return true
    return Boolean(user.value?.permissions?.includes(permission))
  }

  async function refreshSession(): Promise<boolean> {
    try {
      const response = await api.post<LoginResponse | { data: LoginResponse }>(
        '/auth/refresh',
        {},
        { suppressErrorToast: true, skipAuthLogout: true }
      )
      captureCsrfFromResponse(response)
      const data = (response as { data?: LoginResponse })?.data ?? (response as LoginResponse)
      if (data.user) {
        user.value = data.user
      }
      return true
    }
    catch {
      return false
    }
  }

  const login = async (credentials: LoginCredentials): Promise<LoginResponse & { redirectPath: string }> => {
    loading.value = true

    try {
      const response = await api.post<LoginResponse | { data: LoginResponse } | { success: boolean; error?: { message?: string } }>('/auth/login', {
        email: credentials.email,
        password: credentials.password,
        remember_me: Boolean(credentials.remember_me)
      }, {
        suppressErrorToast: true
      })
      const data = (response as { data?: LoginResponse })?.data ?? (response as LoginResponse | { success: boolean; error?: { message?: string } })

      if ((data as { success?: boolean }).success === false) {
        const message = (data as { error?: { message?: string } }).error?.message || 'Invalid email or password'
        throw new Error(message)
      }

      const loginData = data as LoginResponse
      captureCsrfFromResponse(response)
      clearLegacyTokenCookies()
      token.value = null

      if (loginData.user) {
        user.value = loginData.user
      }

      if (!user.value?.primary_role) {
        const fetchedUser = await api.get<User>('/auth/me')
        const userData = (fetchedUser as { data?: User })?.data ?? (fetchedUser as User)
        user.value = userData
      }

      const redirectPath = getDefaultRoute()
      return { ...(loginData as LoginResponse), redirectPath }
    }
    catch (error: unknown) {
      const fetchError = error as { statusCode?: number; message?: string }
      if (fetchError.statusCode === 429) {
        throw new Error('Too many login attempts. Please wait a moment before trying again.')
      }

      if (fetchError.statusCode === 401) {
        throw new Error('Invalid email or password')
      }

      throw new Error(normalizeFetchError(error).message)
    }
    finally {
      loading.value = false
    }
  }

  const register = async (credentials: RegisterCredentials): Promise<RegisterResponse> => {
    loading.value = true

    try {
      const response = await api.post<RegisterResponse>('/auth/register', {
        email: credentials.email,
        password: credentials.password,
        first_name: credentials.first_name,
        last_name: credentials.last_name,
        phone: credentials.phone,
      }, {
        suppressErrorToast: true
      })
      return response
    }
    finally {
      loading.value = false
    }
  }

  const clearAuth = (): void => {
    user.value = null
    token.value = null
    clearLegacyTokenCookies()
    clearRememberedCsrfToken()
  }

  const fetchUser = async (): Promise<User | null> => {
    loading.value = true

    try {
      const fetchedUser = await api.get<User | { data: User }>('/auth/me', {
        suppressErrorToast: true,
        skipAuthLogout: true
      })
      captureCsrfFromResponse(fetchedUser)
      const userData = (fetchedUser as { data?: User })?.data ?? (fetchedUser as User)
      user.value = userData
      token.value = null
      return userData
    }
    catch {
      clearAuth()
      return null
    }
    finally {
      loading.value = false
    }
  }

  const logout = (): void => {
    if (import.meta.client) {
      try {
        useOrganizerWorkspaceStore().reset()
      }
      catch {
        /* Pinia may not be ready in rare teardown paths */
      }
      void api.post('/auth/logout', {}, {
        suppressErrorToast: true,
        skipAuthLogout: true
      }).catch(() => undefined)
    }
    clearAuth()
    navigateTo('/auth/login')
  }

  const initAuth = async (): Promise<void> => {
    if (initialized.value) return
    clearLegacyTokenCookies()
    await fetchUser()
    initialized.value = true
  }

  const setToken = (_newToken: string): void => {
    token.value = null
  }

  const setUser = (newUser: User): void => {
    user.value = newUser
  }

  const getDefaultRoute = (): string => {
    if (user.value?.is_admin || resolvePrimaryUserRole() === 'Admin') {
      return '/admin/dashboard'
    }
    const role = resolvePrimaryUserRole()
    if (user.value?.organization?.organization_id) {
      return '/organizer/dashboard'
    }
    if (!role) return '/'
    switch (role) {
      case 'Admin':
        return '/admin/dashboard'
      case 'Organizer':
        return '/organizer/dashboard'
      case 'Attendee':
        return '/attendee/dashboard'
      default:
        return '/'
    }
  }

  return {
    user,
    token,
    loading,
    initialized,
    isAuthenticated,
    currentUser,
    userRole,
    isAdmin,
    isOrganizer,
    isAttendee,
    hasRole,
    hasPermission,
    login,
    register,
    fetchUser,
    refreshSession,
    logout,
    clearAuth,
    initAuth,
    setToken,
    setUser,
    getDefaultRoute
  }
})
