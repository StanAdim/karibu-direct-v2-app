import type { NormalizedAppError } from '~/types'

const OFETCH_PREFIX = /^\[[A-Z]+]\s+"/

const NETWORK_HINTS = [
  'failed to fetch',
  'fetch failed',
  'networkerror',
  'network request failed',
  'load failed',
  'err_network',
  'err_connection',
  'err_name_not_resolved',
  'err_internet_disconnected',
  'err_ssl',
  'err_cert',
  'econnrefused',
  'econnreset',
  'enotfound',
  'etimedout',
  '<no response>',
  'the operation was aborted',
  'timeout'
]

const NETWORK_MESSAGE = 'Unable to reach the server. Check your connection and try again.'
const DEFAULT_MESSAGE = 'Something went wrong. Please try again.'

type FetchLikeError = {
  statusCode?: number
  status?: number
  message?: string
  statusMessage?: string
  cause?: unknown
  data?: unknown
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>
  }
  return null
}

function firstNonEmpty(...values: unknown[]): string | undefined {
  for (const value of values) {
    if (typeof value === 'string') {
      const trimmed = value.trim()
      if (trimmed) return trimmed
    }
  }
  return undefined
}

function extractDetail(detail: unknown): string | undefined {
  if (typeof detail === 'string') return firstNonEmpty(detail)
  if (!Array.isArray(detail) || detail.length === 0) return undefined

  const first = detail[0]
  const rec = asRecord(first)
  if (rec) return firstNonEmpty(rec.msg, rec.message)
  if (typeof first === 'string') return firstNonEmpty(first)
  return undefined
}

function extractApiMessage(data: unknown): string | undefined {
  if (typeof data === 'string') return firstNonEmpty(data)

  const rec = asRecord(data)
  if (!rec) return undefined

  const nestedError = asRecord(rec.error)
  const nestedData = rec.data

  return firstNonEmpty(
    rec.message,
    extractDetail(rec.detail),
    nestedError?.message,
    typeof nestedData === 'string' ? nestedData : undefined,
    asRecord(nestedData)?.message
  )
}

function isTechnicalMessage(message: string): boolean {
  const lower = message.toLowerCase()
  if (OFETCH_PREFIX.test(message)) return true
  return NETWORK_HINTS.some(hint => lower.includes(hint))
}

function collectRawText(error: FetchLikeError): string {
  const causeMessage = error.cause instanceof Error ? error.cause.message : ''
  return [error.message, error.statusMessage, causeMessage].filter(Boolean).join(' ')
}

function messageForStatus(code: number): string | undefined {
  switch (code) {
    case 400:
      return 'The request could not be processed. Check your details and try again.'
    case 401:
      return 'You are not authorized. Please sign in again.'
    case 403:
      return 'You do not have permission to do that.'
    case 404:
      return 'The requested resource was not found.'
    case 408:
      return 'The request timed out. Please try again.'
    case 409:
      return 'This action could not be completed because of a conflict.'
    case 422:
      return 'Please check the form and try again.'
    case 429:
      return 'Too many attempts. Please wait a moment and try again.'
    default:
      if (code >= 500) {
        return 'The server is temporarily unavailable. Please try again shortly.'
      }
      return undefined
  }
}

/**
 * Maps $fetch / ofetch errors into a stable shape for stores and UI copy.
 * Technical ofetch dumps (method, URL, "Failed to fetch") are never shown.
 */
export function normalizeFetchError(error: unknown): NormalizedAppError {
  if (typeof error === 'string') {
    const message = isTechnicalMessage(error) ? NETWORK_MESSAGE : error
    return { message }
  }

  if (error instanceof Error && !('data' in error) && !('statusCode' in error) && !('status' in error)) {
    if (isTechnicalMessage(error.message)) {
      return { message: NETWORK_MESSAGE }
    }
    return { message: error.message.trim() || DEFAULT_MESSAGE }
  }

  const err = (error ?? {}) as FetchLikeError
  const code = err.statusCode ?? err.status
  const apiMessage = extractApiMessage(err.data)
  const rawText = collectRawText(err)

  if (apiMessage && !isTechnicalMessage(apiMessage)) {
    return { message: apiMessage, code }
  }

  const hasHttpStatus = typeof code === 'number' && code > 0
  if (!hasHttpStatus && (isTechnicalMessage(rawText) || !rawText)) {
    return { message: NETWORK_MESSAGE, code }
  }

  if (rawText && !isTechnicalMessage(rawText)) {
    return { message: rawText, code }
  }

  if (hasHttpStatus) {
    return { message: messageForStatus(code) || DEFAULT_MESSAGE, code }
  }

  return { message: DEFAULT_MESSAGE, code }
}
