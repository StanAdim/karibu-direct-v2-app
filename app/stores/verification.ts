import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import type {
  User,
  VerificationChannel,
  VerificationSendResult,
  VerificationStats,
  VerificationStatus
} from '~/types'
import { useApi } from '~/composables/useApi'
import { unwrapResource } from '~/utils/unwrapApiResource'
import { normalizeFetchError } from '~/utils/normalizeFetchError'

export type VerificationModalMode = 'verify' | 'change'

/** Failure from a verification call, with the details the UI needs. */
export class VerificationError extends Error {
  statusCode?: number
  errorCode?: string
  attemptsRemaining?: number
  retryAfter?: number

  constructor(message: string, init: Partial<Pick<VerificationError, 'statusCode' | 'errorCode' | 'attemptsRemaining' | 'retryAfter'>> = {}) {
    super(message)
    Object.assign(this, init)
  }
}

function toVerificationError(error: unknown): VerificationError {
  const err = error as {
    statusCode?: number
    status?: number
    data?: { message?: string, error_code?: string, details?: { attempts_remaining?: number, retry_after?: number } }
  }
  const message = normalizeFetchError(error).message
  return new VerificationError(message, {
    statusCode: err.statusCode ?? err.status,
    errorCode: err.data?.error_code,
    attemptsRemaining: err.data?.details?.attempts_remaining,
    retryAfter: err.data?.details?.retry_after
  })
}

export const useVerificationStore = defineStore('verification', () => {
  const api = useApi()
  const authStore = useAuthStore()

  const modalOpen = ref(false)
  const modalChannel = ref<VerificationChannel>('email')
  const modalMode = ref<VerificationModalMode>('verify')
  /** Set when the API refused an action because verification is missing. */
  const blockedAction = ref<string | null>(null)

  const adminStats = ref<VerificationStats | null>(null)
  const adminStatsLoading = ref(false)

  const status = computed<VerificationStatus | null>(() => authStore.user?.verification ?? null)
  const pendingChannels = computed<VerificationChannel[]>(() => status.value?.pending_channels ?? [])
  const hasPending = computed(() => pendingChannels.value.length > 0)
  const anyEnabled = computed(() => Boolean(status.value?.email.enabled || status.value?.phone.enabled))

  function setStatus(next: VerificationStatus): void {
    const user = authStore.user
    if (!user) return
    authStore.setUser({ ...user, verification: next })
  }

  /** Reload the signed-in user (email/phone may have changed) without ever clearing the session. */
  async function refreshUser(): Promise<void> {
    try {
      const raw = await api.get<User | { data: User }>('/auth/me', {
        suppressErrorToast: true,
        skipAuthLogout: true
      })
      authStore.setUser(unwrapResource<User>(raw))
    }
    catch {
      /* keep the last known state */
    }
  }

  async function refresh(): Promise<VerificationStatus | null> {
    try {
      const raw = await api.get<unknown>('/verification/status', { suppressErrorToast: true })
      const data = unwrapResource<VerificationStatus>(raw)
      setStatus(data)
      return data
    }
    catch {
      return null
    }
  }

  function openModal(channel: VerificationChannel, mode: VerificationModalMode = 'verify'): void {
    modalChannel.value = channel
    modalMode.value = mode
    modalOpen.value = true
  }

  function closeModal(): void {
    modalOpen.value = false
    blockedAction.value = null
  }

  /** Called by `useApi` when the server answers 403 `VERIFICATION_REQUIRED`. */
  async function handleRequired(missing: VerificationChannel[], action?: string): Promise<void> {
    blockedAction.value = action ?? null
    await refresh()
    const first = missing[0] ?? pendingChannels.value[0]
    if (first && authStore.isAuthenticated) {
      openModal(first, 'verify')
    }
  }

  async function sendCode(channel: VerificationChannel, resend = false): Promise<VerificationSendResult> {
    try {
      const raw = await api.post<unknown>(
        `/verification/${channel}/${resend ? 'resend' : 'send'}`,
        {},
        { suppressErrorToast: true }
      )
      const result = unwrapResource<VerificationSendResult>(raw)
      await refresh()
      return result
    }
    catch (error) {
      throw toVerificationError(error)
    }
  }

  async function verifyCode(channel: VerificationChannel, code: string): Promise<VerificationStatus> {
    try {
      const raw = await api.post<unknown>(
        `/verification/${channel}/verify`,
        { code },
        { suppressErrorToast: true }
      )
      const data = unwrapResource<{ status: VerificationStatus }>(raw)
      setStatus(data.status)
      // A confirmed change replaced the email/phone on the account.
      await refreshUser()
      return data.status
    }
    catch (error) {
      throw toVerificationError(error)
    }
  }

  async function changeEmail(newEmail: string, currentPassword: string): Promise<VerificationSendResult> {
    try {
      const raw = await api.post<unknown>(
        '/verification/email/change',
        { new_value: newEmail, current_password: currentPassword },
        { suppressErrorToast: true }
      )
      const result = unwrapResource<VerificationSendResult>(raw)
      await refresh()
      return result
    }
    catch (error) {
      throw toVerificationError(error)
    }
  }

  async function changePhone(newPhone: string): Promise<VerificationSendResult> {
    try {
      const raw = await api.post<unknown>(
        '/verification/phone/change',
        { new_value: newPhone },
        { suppressErrorToast: true }
      )
      const result = unwrapResource<VerificationSendResult>(raw)
      await refresh()
      return result
    }
    catch (error) {
      throw toVerificationError(error)
    }
  }

  async function fetchAdminStats(days = 30): Promise<VerificationStats | null> {
    adminStatsLoading.value = true
    try {
      const raw = await api.get<unknown>('/admin/verification/stats', {
        params: { days },
        suppressErrorToast: true
      })
      adminStats.value = unwrapResource<VerificationStats>(raw)
      return adminStats.value
    }
    catch {
      adminStats.value = null
      return null
    }
    finally {
      adminStatsLoading.value = false
    }
  }

  return {
    modalOpen,
    modalChannel,
    modalMode,
    blockedAction,
    status,
    pendingChannels,
    hasPending,
    anyEnabled,
    adminStats,
    adminStatsLoading,
    refresh,
    refreshUser,
    openModal,
    closeModal,
    handleRequired,
    sendCode,
    verifyCode,
    changeEmail,
    changePhone,
    fetchAdminStats
  }
})
