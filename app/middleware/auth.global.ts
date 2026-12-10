import { loginUrlWithRedirect, safeInternalPath } from '~/utils/authRedirect'

const PUBLIC_ROUTES = [
  '/',
  '/auth/login',
  '/auth/create-account',
  '/forgot-password',
  '/reset-password',
  '/explore-events',
  '/events',
  '/terms',
  '/privacy',
  '/tenant-agreement',
  '/cookies',
  '/help',
  '/support',
  '/guides',
  '/pricing',
  '/invite',
  '/marketing',
  '/management'
]

export default defineNuxtRouteMiddleware(async (to) => {
  if (import.meta.server) return

  const authStore = useAuthStore()
  await authStore.initAuth()

  const isPublicRoute = PUBLIC_ROUTES.some(route =>
    to.path === route || (route !== '/' && to.path.startsWith(`${route}/`))
  ) || /^\/attendee\/events\/[^/]+\/?$/.test(to.path)

  if (isPublicRoute) {
    if (to.path === '/auth/login' || to.path === '/auth/create-account') {
      if (authStore.isAuthenticated) {
        const next = safeInternalPath(to.query.redirect) || authStore.getDefaultRoute()
        return navigateTo(next, { replace: true })
      }
    }
    return
  }

  if (!authStore.isAuthenticated) {
    return navigateTo(loginUrlWithRedirect(to.fullPath), { replace: true })
  }
})
