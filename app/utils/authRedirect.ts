/** Same-origin app paths only — never send users to an external URL after login. */
export function safeInternalPath(value: unknown): string | null {
  const raw = Array.isArray(value) ? value[0] : value
  if (typeof raw !== 'string') return null
  const path = raw.trim()
  if (!path.startsWith('/')) return null
  if (path.startsWith('//')) return null
  if (path.includes('\\')) return null
  if (path.startsWith('/auth/')) return null
  return path
}

export function loginUrlWithRedirect(fullPath: string): string {
  const safe = safeInternalPath(fullPath) || '/'
  return `/auth/login?redirect=${encodeURIComponent(safe)}`
}
