export default defineEventHandler((event) => {
  const path = getRequestURL(event).pathname
  if (path === '/metrics' || path.startsWith('/metrics/')) {
    throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  }
})
