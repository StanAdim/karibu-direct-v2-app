const LEGACY_TOKEN_COOKIE = 'auth_token'
const LEGACY_REFRESH_COOKIE = 'auth_refresh_token'
export const CSRF_COOKIE_NAME = 'kc_csrf'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS', 'TRACE'])

function shouldUseSecureCookie(): boolean {
  if (import.meta.client && typeof window !== 'undefined') {
    return window.location.protocol === 'https:'
  }
  if (import.meta.server) {
    try {
      return useRequestURL().protocol === 'https:'
    }
    catch {
      return import.meta.env.PROD
    }
  }
  return import.meta.env.PROD
}

function clearCookie(name: string): void {
  const cookie = useCookie<string | null>(name, {
    maxAge: 0,
    secure: shouldUseSecureCookie(),
    sameSite: 'lax',
    path: '/'
  })
  cookie.value = null
}

/** Drop pre-httpOnly JWT cookies so they cannot be stolen via XSS. */
export function clearLegacyTokenCookies(): void {
  clearCookie(LEGACY_TOKEN_COOKIE)
  clearCookie(LEGACY_REFRESH_COOKIE)
}

export function getCsrfToken(): string | null {
  if (!import.meta.client || typeof document === 'undefined') return null
  const prefix = `${CSRF_COOKIE_NAME}=`
  const raw = document.cookie.split('; ').find(part => part.startsWith(prefix))
  if (!raw) return null
  try {
    return decodeURIComponent(raw.slice(prefix.length))
  }
  catch {
    return raw.slice(prefix.length)
  }
}

export function cookieAuthHeaders(method: string): Record<string, string> {
  if (SAFE_METHODS.has(method.toUpperCase())) return {}
  const csrf = getCsrfToken()
  return csrf ? { 'X-CSRF-Token': csrf } : {}
}

export function getEffectiveToken(): string | null {
  return null
}
