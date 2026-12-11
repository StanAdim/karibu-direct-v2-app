import type { LoginCredentials, RegisterCredentials, User, UserRole } from '~/types'
import { normalizeFetchError } from '~/utils/normalizeFetchError'

interface UseAuthReturn {
  user: ComputedRef<User | null>
  isAuthenticated: ComputedRef<boolean>
  loading: ComputedRef<boolean>
  isAdmin: ComputedRef<boolean>
  isOrganizer: ComputedRef<boolean>
  isAttendee: ComputedRef<boolean>
  hasRole: (roles: UserRole[]) => boolean
  login: (credentials: LoginCredentials) => Promise<void>
  register: (credentials: RegisterCredentials) => Promise<void>
  logout: () => void
  fetchUser: () => Promise<User | null>
}

export function useAuth(): UseAuthReturn {
  const authStore = useAuthStore()
  const notifications = useNotifications()

  const user = computed(() => authStore.currentUser)
  const isAuthenticated = computed(() => authStore.isAuthenticated)
  const loading = computed(() => authStore.loading)
  const isAdmin = computed(() => authStore.isAdmin)
  const isOrganizer = computed(() => authStore.isOrganizer)
  const isAttendee = computed(() => authStore.isAttendee)

  function hasRole(roles: UserRole[]): boolean {
    return authStore.hasRole(roles)
  }

  async function login(credentials: LoginCredentials): Promise<void> {
    try {
      const result = await authStore.login(credentials)
      const router = useRouter()
      const route = useRoute()
      const next = safeInternalPath(route.query.redirect) || result.redirectPath
      await router.replace(next)
    }
    catch (error: unknown) {
      notifications.error({
        title: 'Login Failed',
        description: normalizeFetchError(error).message
      })
      throw error
    }
  }

  async function register(credentials: RegisterCredentials): Promise<void> {
    try {
      const result = await authStore.register(credentials)

      const sent = result?.meta?.verification_codes_sent ?? []
      const verifyHint = sent.length
        ? ` We sent a verification code to your ${sent.map(c => (c === 'email' ? 'email' : 'phone')).join(' and ')}; enter it after you log in.`
        : ''
      notifications.success({
        title: 'Account created',
        description: `Your account has been created successfully. Please log in to continue.${verifyHint}`
      })

      const route = useRoute()
      const redirect = safeInternalPath(route.query.redirect)
      await navigateTo({
        path: '/auth/login',
        query: redirect ? { redirect } : {},
      })
    }
    catch (error: unknown) {
      notifications.error({
        title: 'Registration Failed',
        description: normalizeFetchError(error).message
      })
      throw error
    }
  }

  function logout(): void {
    authStore.logout()
  }

  async function fetchUser(): Promise<User | null> {
    return authStore.fetchUser()
  }

  return {
    user,
    isAuthenticated,
    loading,
    isAdmin,
    isOrganizer,
    isAttendee,
    hasRole,
    login,
    register,
    logout,
    fetchUser
  }
}
