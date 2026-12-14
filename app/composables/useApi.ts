import type { ApiRequestOptions, HttpMethod, VerificationChannel } from '~/types'
import { cookieAuthHeaders } from '~/utils/jwt'
import { normalizeFetchError } from '~/utils/normalizeFetchError'

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

interface UseApiReturn {
  get: <T>(endpoint: string, options?: ApiRequestOptions) => Promise<T>
  post: <T>(endpoint: string, body?: unknown, options?: ApiRequestOptions) => Promise<T>
  put: <T>(endpoint: string, body?: unknown, options?: ApiRequestOptions) => Promise<T>
  patch: <T>(endpoint: string, body?: unknown, options?: ApiRequestOptions) => Promise<T>
  delete: <T>(endpoint: string, options?: ApiRequestOptions) => Promise<T>
  request: <T>(method: HttpMethod, endpoint: string, options?: ApiRequestOptions) => Promise<T>
}

type BareFetchInit = {
  baseURL: string
  method: string
  headers: Record<string, string>
  credentials: RequestCredentials
  body?: unknown
  params?: Record<string, string | number | boolean>
}

type BareFetch = (url: string, init: BareFetchInit) => Promise<unknown>

let refreshInflight: Promise<boolean> | null = null

function isAuthSessionEndpoint(endpoint: string): boolean {
  return (
    endpoint.includes('/auth/login')
    || endpoint.includes('/auth/register')
    || endpoint.includes('/auth/refresh')
    ||     endpoint.includes('/auth/logout')
    || endpoint.includes('/auth/forgot-password')
    || endpoint.includes('/auth/reset-password')
  )
}

export function useApi(): UseApiReturn {
  const config = useRuntimeConfig()
  const notifications = useNotifications()
  const bareFetch = $fetch as unknown as BareFetch

  async function request<T>(
    method: HttpMethod,
    endpoint: string,
    options: ApiRequestOptions = {}
  ): Promise<T> {
    const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData
    const headers: Record<string, string> = {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...cookieAuthHeaders(method),
      ...options.headers
    }

    const attempts = Math.max(1, options.retry?.attempts ?? 1)
    const retryDelay = options.retry?.delayMs ?? 400
    let lastError: unknown
    let didRefreshRetry = false

    const init: BareFetchInit = {
      baseURL: config.public.apiBase,
      method,
      headers,
      credentials: 'include'
    }
    if (method !== 'GET' && options.body !== undefined) {
      init.body = options.body
    }
    if (options.params) {
      init.params = options.params
    }

    for (let attempt = 1; ; attempt++) {
      try {
        return await bareFetch(endpoint, init) as T
      }
      catch (error: unknown) {
        lastError = error
        const fetchError = error as {
          statusCode?: number
          status?: number
        }
        const normalized = normalizeFetchError(error)
        const statusCode = fetchError.statusCode || fetchError.status || 0
        const message = normalized.message

        if (statusCode === 401 && !options.skipAuthLogout && !isAuthSessionEndpoint(endpoint) && !didRefreshRetry) {
          didRefreshRetry = true
          const authStore = useAuthStore()
          if (!refreshInflight) {
            refreshInflight = authStore.refreshSession().finally(() => {
              refreshInflight = null
            })
          }
          const refreshed = await refreshInflight
          if (refreshed) {
            init.headers = {
              ...init.headers,
              ...cookieAuthHeaders(method)
            }
            continue
          }
          authStore.logout()
        }

        let verificationRequired = false
        if (statusCode === 403 && import.meta.client) {
          const body = (error as {
            data?: { error_code?: string, details?: { missing?: VerificationChannel[], action?: string } }
          }).data
          if (body?.error_code === 'VERIFICATION_REQUIRED') {
            verificationRequired = true
            // The server refused the action: guide the user straight into verification.
            void useVerificationStore().handleRequired(body.details?.missing ?? [], body.details?.action)
          }
        }

        const retryable = statusCode >= 500 || statusCode === 408 || statusCode === 429
        if (retryable && attempt < attempts) {
          await delay(retryDelay * attempt)
          continue
        }

        // Modal already explains verification; skip the generic error toast.
        if (!options.suppressErrorToast && !verificationRequired) {
          if (statusCode === 409) {
            notifications.warning({
              title: 'Warning',
              description: message,
              origin: 'api'
            })
          }
          else {
            notifications.error({
              title: 'Error',
              description: message,
              origin: 'api'
            })
          }
        }

        throw error
      }
    }

    throw lastError
  }

  return {
    get: <T>(endpoint: string, options?: ApiRequestOptions) =>
      request<T>('GET', endpoint, options),

    post: <T>(endpoint: string, body?: unknown, options?: ApiRequestOptions) =>
      request<T>('POST', endpoint, { ...options, body }),

    put: <T>(endpoint: string, body?: unknown, options?: ApiRequestOptions) =>
      request<T>('PUT', endpoint, { ...options, body }),

    patch: <T>(endpoint: string, body?: unknown, options?: ApiRequestOptions) =>
      request<T>('PATCH', endpoint, { ...options, body }),

    delete: <T>(endpoint: string, options?: ApiRequestOptions) =>
      request<T>('DELETE', endpoint, options),

    request
  }
}
