<script setup lang="ts">
import { VerificationError } from '~/stores/verification'
import { isValidPhoneNumberInput, toE164Phone } from '~/utils/phone'

type Step = 'intro' | 'code' | 'change' | 'done'

const store = useVerificationStore()
const authStore = useAuthStore()
const notifications = useNotifications()

watch(
  () => authStore.isAuthenticated,
  (authenticated) => {
    if (!authenticated) store.closeModal()
  }
)

const step = ref<Step>('intro')
const code = ref('')
const busy = ref(false)
const error = ref('')
const attemptsRemaining = ref<number | null>(null)
const cooldown = ref(0)
const sentTo = ref('')

const newValue = ref('')
const password = ref('')
const changeError = ref('')

const otpInput = ref<{ focus: () => void } | null>(null)

const channel = computed(() => store.modalChannel)
const info = computed(() => store.status?.[channel.value] ?? null)
const isEmail = computed(() => channel.value === 'email')
const noun = computed(() => (isEmail.value ? 'email address' : 'phone number'))
const otpLength = computed(() => store.status?.otp_length ?? 6)
const expiryMinutes = computed(() => store.status?.otp_expiry_minutes ?? 10)

const title = computed(() => {
  if (step.value === 'done') return `${isEmail.value ? 'Email' : 'Phone number'} verified`
  if (step.value === 'change') return `Change your ${noun.value}`
  return `Verify your ${noun.value}`
})

let timer: ReturnType<typeof setInterval> | null = null
let closeTimer: ReturnType<typeof setTimeout> | null = null

function stopTimer() {
  if (timer) clearInterval(timer)
  timer = null
}

function startCooldown(seconds: number) {
  cooldown.value = Math.max(0, Math.ceil(seconds))
  stopTimer()
  if (cooldown.value <= 0) return
  timer = setInterval(() => {
    cooldown.value = Math.max(0, cooldown.value - 1)
    if (cooldown.value === 0) stopTimer()
  }, 1000)
}

function resetState() {
  code.value = ''
  error.value = ''
  attemptsRemaining.value = null
  newValue.value = ''
  password.value = ''
  changeError.value = ''
  busy.value = false
  sentTo.value = ''
  stopTimer()
  cooldown.value = 0
  if (closeTimer) clearTimeout(closeTimer)
  closeTimer = null
}

function focusOtp() {
  nextTick(() => otpInput.value?.focus())
}

watch(
  () => store.modalOpen,
  (open) => {
    if (!open) return
    resetState()
    if (store.modalMode === 'change') {
      step.value = 'change'
      return
    }
    const current = info.value
    if (current && (current.pending_value || current.resend_available_in > 0)) {
      // A code is already on its way: go straight to entering it.
      sentTo.value = current.pending_value ?? current.masked_value ?? ''
      step.value = 'code'
      startCooldown(current.resend_available_in)
      focusOtp()
    }
    else {
      step.value = 'intro'
    }
  },
  { immediate: true }
)

function applyFailure(err: unknown, fallback: string) {
  const failure = err instanceof VerificationError ? err : null
  error.value = failure?.message || fallback
  attemptsRemaining.value = failure?.attemptsRemaining ?? null
  return failure
}

async function syncCooldown() {
  const latest = await store.refresh()
  const wait = latest?.[channel.value]?.resend_available_in ?? 0
  if (wait > 0) startCooldown(wait)
}

async function send(resend = false) {
  if (busy.value || (resend && cooldown.value > 0)) return
  busy.value = true
  error.value = ''
  attemptsRemaining.value = null
  try {
    const result = await store.sendCode(channel.value, resend)
    sentTo.value = result.masked_target
    code.value = ''
    startCooldown(result.resend_available_in)
    step.value = 'code'
    if (resend) notifications.success({ title: 'Code sent', description: result.message })
    focusOtp()
  }
  catch (err) {
    const failure = applyFailure(err, 'We could not send a code. Please try again.')
    if (failure?.retryAfter) startCooldown(failure.retryAfter)
    else await syncCooldown()
  }
  finally {
    busy.value = false
  }
}

async function submitCode(value = code.value) {
  if (busy.value || step.value !== 'code') return
  if (!new RegExp(`^\\d{${otpLength.value}}$`).test(value)) {
    error.value = `Enter the ${otpLength.value}-digit code.`
    return
  }
  busy.value = true
  error.value = ''
  try {
    await store.verifyCode(channel.value, value)
    step.value = 'done'
    stopTimer()
    notifications.success({
      title: 'Verified',
      description: `Your ${noun.value} has been verified.`
    })
    closeTimer = setTimeout(() => store.closeModal(), 1600)
  }
  catch (err) {
    applyFailure(err, 'That code is invalid or has expired.')
    code.value = ''
    focusOtp()
  }
  finally {
    busy.value = false
  }
}

function validateChange(): boolean {
  changeError.value = ''
  const value = newValue.value.trim()
  if (isEmail.value) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      changeError.value = 'Enter a valid email address.'
      return false
    }
    if (!password.value) {
      changeError.value = 'Enter your current password to confirm this change.'
      return false
    }
    return true
  }
  if (!isValidPhoneNumberInput(value)) {
    changeError.value = 'Enter a valid phone number, e.g. +255712345678.'
    return false
  }
  return true
}

async function submitChange() {
  if (busy.value || !validateChange()) return
  busy.value = true
  error.value = ''
  try {
    const value = newValue.value.trim()
    const result = isEmail.value
      ? await store.changeEmail(value, password.value)
      : await store.changePhone(toE164Phone(value) ?? value)
    password.value = ''
    sentTo.value = result.masked_target
    code.value = ''
    startCooldown(result.resend_available_in)
    step.value = 'code'
    focusOtp()
  }
  catch (err) {
    const failure = err instanceof VerificationError ? err : null
    changeError.value = failure?.message || 'We could not start this change. Please try again.'
  }
  finally {
    busy.value = false
  }
}

function close() {
  store.closeModal()
}

function onModelUpdate(open: boolean) {
  if (!open) close()
}

onBeforeUnmount(() => {
  stopTimer()
  if (closeTimer) clearTimeout(closeTimer)
})
</script>

<template>
  <AppModal
    :model-value="store.modalOpen"
    max-width="sm"
    @update:model-value="onModelUpdate"
  >
    <div
      class="space-y-5"
      data-testid="verification-modal"
    >
      <div class="flex items-start gap-3 pr-8">
        <span
          :class="[
            'flex size-11 shrink-0 items-center justify-center rounded-2xl',
            step === 'done'
              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
              : 'bg-primary-100 text-primary-700 dark:bg-primary-950/50 dark:text-primary-300'
          ]"
        >
          <AppLucideIcon
            :name="step === 'done' ? 'i-lucide-check-circle' : isEmail ? 'i-lucide-mail' : 'i-lucide-phone'"
            class="text-xl"
          />
        </span>
        <div class="min-w-0">
          <h2 class="text-lg font-bold text-slate-900 dark:text-white">
            {{ title }}
          </h2>
          <p
            v-if="store.blockedAction && step !== 'done'"
            class="mt-0.5 text-sm text-red-600 dark:text-red-400"
          >
            Verification is required to continue with that action.
          </p>
        </div>
      </div>

      <!-- Step: ready to send -->
      <div
        v-if="step === 'intro'"
        class="space-y-4"
      >
        <p class="text-sm text-slate-600 dark:text-slate-300">
          We will send a {{ otpLength }}-digit code to
          <span class="font-semibold text-slate-900 dark:text-white">{{ info?.masked_value }}</span>.
          It expires in {{ expiryMinutes }} minutes.
        </p>
        <p
          v-if="error"
          class="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300"
          role="alert"
        >
          {{ error }}
        </p>
        <AppButton
          block
          :loading="busy"
          @click="send(false)"
        >
          Send code
        </AppButton>
        <button
          type="button"
          class="block w-full text-center text-sm font-medium text-slate-500 underline-offset-2 hover:underline dark:text-slate-400"
          @click="step = 'change'"
        >
          Use a different {{ noun }}
        </button>
      </div>

      <!-- Step: enter code -->
      <form
        v-else-if="step === 'code'"
        class="space-y-4"
        @submit.prevent="submitCode()"
      >
        <p class="text-sm text-slate-600 dark:text-slate-300">
          Enter the {{ otpLength }}-digit code we sent to
          <span class="font-semibold text-slate-900 dark:text-white">{{ sentTo }}</span>.
        </p>

        <OtpCodeInput
          ref="otpInput"
          v-model="code"
          :length="otpLength"
          :disabled="busy"
          :invalid="Boolean(error)"
          @complete="submitCode"
        />

        <p
          v-if="error"
          class="rounded-xl bg-red-50 px-3 py-2 text-center text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300"
          role="alert"
        >
          {{ error }}
          <span v-if="attemptsRemaining !== null">
            {{ attemptsRemaining }} {{ attemptsRemaining === 1 ? 'attempt' : 'attempts' }} left.
          </span>
        </p>

        <AppButton
          type="submit"
          block
          :loading="busy"
          :disabled="code.length !== otpLength"
        >
          Verify
        </AppButton>

        <div class="flex items-center justify-between text-sm">
          <button
            type="button"
            class="font-semibold text-primary-600 disabled:cursor-not-allowed disabled:text-slate-400 dark:text-primary-400 dark:disabled:text-slate-500"
            :disabled="cooldown > 0 || busy"
            @click="send(true)"
          >
            {{ cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code' }}
          </button>
          <button
            type="button"
            class="font-medium text-slate-500 underline-offset-2 hover:underline dark:text-slate-400"
            @click="step = 'change'"
          >
            Wrong {{ isEmail ? 'email' : 'number' }}?
          </button>
        </div>
      </form>

      <!-- Step: change contact -->
      <form
        v-else-if="step === 'change'"
        class="space-y-4"
        @submit.prevent="submitChange"
      >
        <p class="text-sm text-slate-600 dark:text-slate-300">
          Enter your new {{ noun }}. We will send a code to it, and it only replaces the current one after you confirm the code.
        </p>
        <AppInput
          v-model="newValue"
          :label="isEmail ? 'New email address' : 'New phone number'"
          :type="isEmail ? 'email' : 'tel'"
          :icon="isEmail ? 'i-lucide-mail' : 'i-lucide-phone'"
          :placeholder="isEmail ? 'you@example.com' : '+255712345678'"
          :autocomplete="isEmail ? 'email' : 'tel'"
          :disabled="busy"
          required
        />
        <AppInput
          v-if="isEmail"
          v-model="password"
          label="Current password"
          type="password"
          icon="i-lucide-lock"
          autocomplete="current-password"
          :disabled="busy"
          required
        />
        <p
          v-if="changeError"
          class="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300"
          role="alert"
        >
          {{ changeError }}
        </p>
        <div class="flex gap-2">
          <AppButton
            color="neutral"
            class="flex-1"
            :disabled="busy"
            @click="close"
          >
            Cancel
          </AppButton>
          <AppButton
            type="submit"
            class="flex-1"
            :loading="busy"
          >
            Send code
          </AppButton>
        </div>
      </form>

      <!-- Step: success -->
      <div
        v-else
        class="space-y-4 text-center"
      >
        <p class="text-sm text-slate-600 dark:text-slate-300">
          Thanks, your {{ noun }} is now verified.
        </p>
        <AppButton
          block
          @click="close"
        >
          Done
        </AppButton>
      </div>
    </div>
  </AppModal>
</template>
