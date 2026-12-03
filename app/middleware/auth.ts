import { getEffectiveToken, isTokenExpired } from '~/utils/jwt'

export default defineNuxtRouteMiddleware(async () => {
  if (import.meta.server) return

  const authStore = useAuthStore()
  const token = getEffectiveToken()

  if (!token || isTokenExpired(token)) {
    return navigateTo('/auth/login', { replace: true })
  }

  if (!authStore.user && token) {
    await authStore.fetchUser()
  }

  if (!authStore.isAuthenticated) {
    return navigateTo('/auth/login', { replace: true })
  }
})
