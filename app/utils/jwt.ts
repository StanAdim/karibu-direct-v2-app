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

const CSRF_STORAGE_KEY = 'kc_csrf_token'

function readCsrfCookie(): string | null {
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

/** Keep the API CSRF token on the app origin when the cookie is host-only on the API. */
export function rememberCsrfToken(token: string | null | undefined): void {
  if (!import.meta.client || !token) return
  try {
    localStorage.setItem(CSRF_STORAGE_KEY, token)
  }
  catch {
    /* private mode or blocked storage */
  }
}

export function clearRememberedCsrfToken(): void {
  if (!import.meta.client) return
  try {
    localStorage.removeItem(CSRF_STORAGE_KEY)
  }
  catch {
    /* private mode or blocked storage */
  }
}

export function captureCsrfFromResponse(body: unknown): void {
  if (!body || typeof body !== 'object') return
  const record = body as { data?: unknown; meta?: unknown; csrf_token?: unknown }
  const data = record.data && typeof record.data === 'object'
    ? record.data as { csrf_token?: unknown }
    : null
  const meta = record.meta && typeof record.meta === 'object'
    ? record.meta as { csrf_token?: unknown }
    : null
  const token = [data?.csrf_token, meta?.csrf_token, record.csrf_token].find(
    (value): value is string => typeof value === 'string' && value.length > 0
  )
  if (token) rememberCsrfToken(token)
}

export function getCsrfToken(): string | null {
  const fromCookie = readCsrfCookie()
  if (fromCookie) return fromCookie
  if (!import.meta.client) return null
  try {
    return localStorage.getItem(CSRF_STORAGE_KEY)
  }
  catch {
    return null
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
