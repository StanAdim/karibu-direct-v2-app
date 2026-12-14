import { useAppToast } from '~/composables/useAppToast'

type NotificationType = 'success' | 'error' | 'warning' | 'info'

interface NotificationOptions {
  title: string
  description?: string
  duration?: number
  /**
   * Set by the API client for toasts that already explain a failed request.
   * Generic error toasts raised right afterwards (e.g. "Failed to save X" in a
   * catch block) are suppressed so the same failure is only announced once.
   */
  origin?: 'api'
}

interface UseNotificationsReturn {
  success: (options: NotificationOptions | string) => void
  error: (options: NotificationOptions | string) => void
  warning: (options: NotificationOptions | string) => void
  info: (options: NotificationOptions | string) => void
  notify: (type: NotificationType, options: NotificationOptions | string) => void
}

/**
 * A catch block runs right after the failed request rejects, so any error toast
 * raised inside this window is considered a duplicate of the API toast.
 */
const API_ERROR_DEDUPE_MS = 1000

/** Client-only: toasts are a browser concern, never share this across SSR requests. */
let lastApiFailureToastAt = 0

function isDuplicateOfApiFailure(type: NotificationType, origin: NotificationOptions['origin']): boolean {
  if (!import.meta.client || origin === 'api' || type !== 'error') return false
  return Date.now() - lastApiFailureToastAt < API_ERROR_DEDUPE_MS
}

export function useNotifications(): UseNotificationsReturn {
  const toast = useAppToast()

  function normalizeOptions(options: NotificationOptions | string): NotificationOptions {
    if (typeof options === 'string') {
      return { title: options }
    }
    return options
  }

  function notify(type: NotificationType, options: NotificationOptions | string): void {
    const { title, description, duration = 5000, origin } = normalizeOptions(options)

    if (isDuplicateOfApiFailure(type, origin)) return

    if (import.meta.client && origin === 'api' && (type === 'error' || type === 'warning')) {
      lastApiFailureToastAt = Date.now()
    }

    console.log(`[${type}] ${title}${description ? ` - ${description}` : ''}`)
    toast.add({
      title,
      description,
      duration,
      type
    })
  }

  function success(options: NotificationOptions | string): void {
    notify('success', options)
  }

  function error(options: NotificationOptions | string): void {
    notify('error', options)
  }

  function warning(options: NotificationOptions | string): void {
    notify('warning', options)
  }

  function info(options: NotificationOptions | string): void {
    notify('info', options)
  }

  return {
    success,
    error,
    warning,
    info,
    notify
  }
}
