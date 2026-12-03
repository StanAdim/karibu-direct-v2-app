import type { ApiRequestOptions, HttpMethod } from '~/types'
import { getEffectiveToken } from '~/utils/jwt'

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
  body?: unknown
  params?: Record<string, string | number | boolean>
}

type BareFetch = (url: string, init: BareFetchInit) => Promise<unknown>

export function useApi(): UseApiReturn {
  const config = useRuntimeConfig()
  const notifications = useNotifications()
  const bareFetch = $fetch as unknown as BareFetch

  async function request<T>(
    method: HttpMethod,
    endpoint: string,
    options: ApiRequestOptions = {}
  ): Promise<T> {
    const token = getEffectiveToken()

    const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData
    const headers: Record<string, string> = {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...options.headers
    }

    if (token) {
      headers.Authorization = `Bearer ${token}`
    }

    const attempts = Math.max(1, options.retry?.attempts ?? 1)
    const retryDelay = options.retry?.delayMs ?? 400
    let lastError: unknown

    const init: BareFetchInit = {
      baseURL: config.public.apiBase,
      method,
      headers
    }
    if (method !== 'GET' && options.body !== undefined) {
      init.body = options.body
    }
    if (options.params) {
      init.params = options.params
    }

    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        return await bareFetch(endpoint, init) as T
      }
      catch (error: unknown) {
        lastError = error
        const fetchError = error as {
          statusCode?: number
          status?: number
          message?: string
          data?: { message?: string; detail?: string }
        }

        const statusCode = fetchError.statusCode || fetchError.status || 500
        const message = fetchError.data?.message || fetchError.data?.detail || fetchError.message || 'An unexpected error occurred'

        const retryable = statusCode >= 500 || statusCode === 408 || statusCode === 429
        if (retryable && attempt < attempts) {
          await delay(retryDelay * attempt)
          continue
        }

        if (statusCode === 401) {
          const authStore = useAuthStore()
          authStore.logout()
        }

        if (!options.suppressErrorToast) {
          if (statusCode === 409) {
            notifications.warning({
              title: 'Warning',
              description: message
            })
          }
          else {
            notifications.error({
              title: 'Error',
              description: message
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
