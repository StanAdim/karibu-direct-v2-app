import { getEffectiveToken, isTokenExpired } from '~/utils/jwt'

const PUBLIC_ROUTES = ['/', '/auth/login', '/auth/create-account', '/forgot-password', '/reset-password', '/events']

export default defineNuxtRouteMiddleware(async (to) => {
  if (import.meta.server) return

  const authStore = useAuthStore()
  const token = getEffectiveToken()

  const isPublicRoute = PUBLIC_ROUTES.some(route =>
    to.path === route || (route !== '/' && to.path.startsWith(`${route}/`))
  )

  if (isPublicRoute) {
    if (token && !isTokenExpired(token) && !authStore.user) {
      await authStore.fetchUser()
    }

    if (authStore.isAuthenticated && (to.path === '/auth/login' || to.path === '/auth/create-account')) {
      const redirectPath = authStore.getDefaultRoute()
      return navigateTo(redirectPath, { replace: true })
    }

    return
  }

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
