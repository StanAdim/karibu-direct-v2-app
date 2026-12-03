const PUBLIC_ROUTES = [
  '/',
  '/auth/login',
  '/auth/create-account',
  '/forgot-password',
  '/reset-password',
  '/events',
  '/terms',
  '/privacy',
  '/cookies',
  '/help',
  '/support',
  '/guides',
  '/pricing',
  '/marketing',
  '/management'
]

export default defineNuxtRouteMiddleware(async (to) => {
  if (import.meta.server) return

  const authStore = useAuthStore()

  const isPublicRoute = PUBLIC_ROUTES.some(route =>
    to.path === route || (route !== '/' && to.path.startsWith(`${route}/`))
  )

  if (isPublicRoute) {
    if (to.path === '/auth/login' || to.path === '/auth/create-account') {
      await authStore.initAuth()
      if (authStore.isAuthenticated) {
        return navigateTo(authStore.getDefaultRoute(), { replace: true })
      }
    }
    return
  }

  await authStore.initAuth()

  if (!authStore.isAuthenticated) {
    return navigateTo('/auth/login', { replace: true })
  }
})
