<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import AppModal from '~/components/common/AppModal.vue'
import AppButton from '~/components/ui/AppButton.vue'
import type { TicketScanConfirmation, TicketVerifyResult } from '~/types'
import { normalizeFetchError } from '~/utils/normalizeFetchError'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    eventId?: string
    mode?: 'entry' | 'session' | 'checkpoint'
    subtitle?: string
    loading?: boolean
    submitError?: string
    resetToken?: number
  }>(),
  {
    eventId: undefined,
    mode: 'entry',
    subtitle: '',
    loading: false,
    submitError: '',
    resetToken: 0,
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  confirm: [payload: TicketScanConfirmation]
}>()

interface DetectedBarcode {
  rawValue?: string
}

type BarcodeDetectorInstance = {
  detect: (source: HTMLVideoElement) => Promise<DetectedBarcode[]>
}

const isOpen = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value),
})

const registrationStore = useRegistrationStore()
const videoRef = ref<HTMLVideoElement | null>(null)
const manualCode = ref('')
const result = ref<TicketVerifyResult | null>(null)
const scannedCode = ref('')
const verifying = ref(false)
const cameraOn = ref(false)
const cameraError = ref('')

let stream: MediaStream | null = null
let scanTimer: ReturnType<typeof setTimeout> | null = null
let detector: BarcodeDetectorInstance | null = null

const canConfirm = computed(() => {
  const ticket = result.value
  if (!ticket || verifying.value || props.loading) return false
  if (props.mode === 'session' || props.mode === 'checkpoint') {
    return ticket.can_check_in || (ticket.valid && ticket.checked_in)
  }
  return ticket.can_check_in
})

const confirmLabel = computed(() => {
  if (props.mode === 'checkpoint') return 'Record scan'
  if (props.mode === 'session' && result.value?.checked_in) return 'Check in to session'
  return 'Check in'
})

const heading = computed(() => {
  if (props.mode === 'checkpoint') return 'Scan at this checkpoint'
  if (props.mode === 'session') return 'Scan a pass'
  return 'Scan a pass'
})

const eyebrow = computed(() => {
  if (props.mode === 'checkpoint') return 'Checkpoint scan'
  if (props.mode === 'session') return 'Session check-in'
  return 'Ticket check-in'
})

const feedback = computed(() => {
  const ticket = result.value
  if (!ticket) return null
  const reason = ticket.reason || ''
  const lower = reason.toLowerCase()
  let tone: 'success' | 'warning' | 'danger' = 'danger'
  let title = 'Cannot check in'
  let detail = reason

  if (ticket.can_check_in) {
    tone = 'success'
    title = 'Valid ticket'
    detail = reason || 'Ready to check in. Confirm to record this scan.'
  }
  else if (props.mode !== 'entry' && ticket.valid && ticket.checked_in) {
    tone = 'warning'
    title = 'Already checked in'
    detail = props.mode === 'checkpoint'
      ? 'This pass is already checked in to the event. Confirm to record it at this checkpoint.'
      : (reason || 'Already checked in to the event.')
  }
  else if (lower.includes('not permitted')) {
    title = 'Access denied'
  }
  else if (lower.includes('not been issued') || lower.includes('not issued')) {
    title = 'Badge not issued'
  }
  else if (lower.includes('replaced')) {
    title = 'Replaced badge'
  }
  else if (lower.includes('cancel')) {
    title = 'Cancelled registration'
  }
  else if (lower.includes('revok')) {
    title = 'Invalid ticket'
    detail = reason || 'This ticket was revoked.'
  }
  else if (lower.includes('different event') || lower.includes('not part of this event') || lower.includes('not for this event')) {
    title = 'Wrong event'
  }
  else if (lower.includes('payment')) {
    title = 'Payment required'
  }
  else if (lower.includes('not confirmed')) {
    title = 'Not confirmed'
  }
  else if (lower.includes('ended')) {
    title = 'Event ended'
  }
  else if (lower.includes('already') || (props.mode === 'entry' && ticket.checked_in)) {
    tone = 'warning'
    title = 'Duplicate check-in'
  }
  else if (!ticket.valid || lower.includes('invalid') || lower.includes('not found') || lower.includes('does not match')) {
    title = 'Invalid ticket'
  }

  return { tone, title, detail }
})

const feedbackClass = computed(() => {
  if (feedback.value?.tone === 'success') {
    return 'border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-100'
  }
  if (feedback.value?.tone === 'warning') {
    return 'border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-100'
  }
  return 'border-rose-200 bg-rose-50 text-rose-950 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-100'
})

function emptyResult(reason: string): TicketVerifyResult {
  return {
    valid: false,
    verified: false,
    can_check_in: false,
    reason,
    registration_id: null,
    ticket_number: null,
    confirmation_code: null,
    attendee_name: null,
    attendee_email: null,
    ticket_type_name: null,
    event_id: null,
    event_title: null,
    status: null,
    checked_in: false,
    checked_in_at: null,
    payment_ok: false,
  }
}

function resetScan(): void {
  manualCode.value = ''
  result.value = null
  scannedCode.value = ''
  verifying.value = false
}

function stopCamera(): void {
  if (scanTimer) {
    clearTimeout(scanTimer)
    scanTimer = null
  }
  detector = null
  if (stream) {
    for (const track of stream.getTracks()) track.stop()
    stream = null
  }
  if (videoRef.value) videoRef.value.srcObject = null
  cameraOn.value = false
}

function createDetector(): BarcodeDetectorInstance | null {
  const ctor = (globalThis as {
    BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorInstance
  }).BarcodeDetector
  if (!ctor) return null
  try {
    return new ctor({ formats: ['qr_code'] })
  }
  catch {
    return null
  }
}

async function startCamera(): Promise<void> {
  stopCamera()
  cameraError.value = ''
  detector = createDetector()
  if (!detector) {
    cameraError.value = 'This browser cannot scan QR codes. Paste the code from the pass.'
    return
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    cameraError.value = 'Camera access is not available. Paste the code from the pass.'
    return
  }
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment' },
      audio: false,
    })
  }
  catch {
    cameraError.value = 'Camera permission was blocked. Paste the code instead.'
    return
  }
  cameraOn.value = true
  await nextTick()
  const video = videoRef.value
  if (!video) return
  video.srcObject = stream
  try {
    await video.play()
  }
  catch {
    cameraError.value = 'Could not start the camera. Paste the code instead.'
    stopCamera()
    return
  }
  const tick = async () => {
    if (!detector || !videoRef.value || result.value) return
    if (videoRef.value.readyState >= 2) {
      try {
        const codes = await detector.detect(videoRef.value)
        const raw = codes[0]?.rawValue?.trim()
        if (raw) {
          stopCamera()
          await verify(raw)
          return
        }
      }
      catch {
        /* frame not ready */
      }
    }
    scanTimer = setTimeout(() => {
      void tick()
    }, 250)
  }
  void tick()
}

async function verify(raw: string): Promise<void> {
  const code = raw.trim()
  if (!code || verifying.value) return
  verifying.value = true
  scannedCode.value = code
  result.value = null
  try {
    if (code.startsWith('KB1.')) {
      result.value = await verifyBadge(code)
    }
    else {
      result.value = await registrationStore.verifyTicketCode(code, props.eventId)
    }
  }
  catch (error: unknown) {
    result.value = emptyResult(normalizeFetchError(error).message || 'Could not verify this code')
  }
  finally {
    verifying.value = false
  }
}

async function verifyBadge(code: string): Promise<TicketVerifyResult> {
  const badgeStore = useBadgeStore()
  const offline = typeof navigator !== 'undefined' && !navigator.onLine
  if (offline && props.eventId) {
    const local = badgeStore.previewOffline(code, props.eventId)
    if (local) {
      badgeStore.queueScan({
        client_scan_id: crypto.randomUUID(),
        code,
        event_id: props.eventId,
        scanned_at: new Date().toISOString()
      })
      return badgeAsTicket(local)
    }
  }
  const outcome = await badgeStore.verify({
    code,
    event_id: props.eventId,
    record: false
  })
  return badgeAsTicket(outcome)
}

function badgeAsTicket(outcome: {
  allowed: boolean
  message: string
  attendee_name: string | null
  attendee_email: string | null
  category_name: string | null
  event_id: string | null
  event_title: string | null
  badge_status: string | null
  registration_id: string | null
  result: string
}): TicketVerifyResult {
  return {
    valid: outcome.result !== 'invalid',
    verified: outcome.result !== 'invalid',
    can_check_in: outcome.allowed,
    reason: outcome.message,
    registration_id: outcome.registration_id,
    ticket_number: null,
    confirmation_code: null,
    attendee_name: outcome.attendee_name,
    attendee_email: outcome.attendee_email,
    ticket_type_name: outcome.category_name,
    event_id: outcome.event_id,
    event_title: outcome.event_title,
    status: outcome.badge_status,
    checked_in: outcome.result === 'duplicate',
    checked_in_at: null,
    payment_ok: outcome.result !== 'payment_required'
  }
}

function submitManual(): void {
  void verify(manualCode.value)
}

function scanAgain(): void {
  resetScan()
  void startCamera()
}

function handleConfirm(): void {
  const ticket = result.value
  if (!ticket || !canConfirm.value || !scannedCode.value) return
  emit('confirm', {
    code: scannedCode.value,
    attendeeName: ticket.attendee_name,
    ticketNumber: ticket.ticket_number,
    eventTitle: ticket.event_title,
  })
}

watch(
  () => props.resetToken,
  (token, previous) => {
    if (!props.modelValue || token === previous || !token) return
    resetScan()
    void startCamera()
  },
)

watch(
  () => props.modelValue,
  (open) => {
    if (!open) {
      stopCamera()
      resetScan()
      cameraError.value = ''
      return
    }
    resetScan()
    void nextTick(() => startCamera())
  },
)

onBeforeUnmount(() => {
  stopCamera()
})
</script>

<template>
  <AppModal
    v-model="isOpen"
    max-width="md"
    align="top"
  >
    <div class="flex flex-col gap-5">
      <header class="space-y-1">
        <p class="text-sm font-medium uppercase tracking-wide text-primary-600">
          {{ eyebrow }}
        </p>
        <h2 class="text-xl font-semibold text-gray-900 dark:text-white">
          {{ heading }}
        </h2>
        <p
          v-if="subtitle"
          class="text-sm text-gray-600 dark:text-gray-400"
        >
          {{ subtitle }}
        </p>
        <p class="text-xs text-gray-500 dark:text-gray-400">
          Ticket codes and badge QR codes are checked before anyone is admitted. Offline badge scans sync when the connection returns.
        </p>
      </header>

      <div class="overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 dark:border-slate-700">
        <video
          v-show="cameraOn"
          ref="videoRef"
          class="aspect-video w-full object-cover"
          playsinline
          muted
        />
        <div
          v-if="!cameraOn"
          class="flex aspect-video flex-col items-center justify-center gap-2 px-6 text-center text-sm text-slate-300"
        >
          <AppLucideIcon name="qr_code_scanner" class="text-3xl text-slate-400" />
          <p>{{ cameraError || 'Point the camera at the ticket QR code.' }}</p>
        </div>
      </div>

      <form
        class="flex flex-col gap-2 sm:flex-row"
        @submit.prevent="submitManual"
      >
        <input
          v-model="manualCode"
          type="text"
          autocomplete="off"
          placeholder="Or paste the QR payload, ticket number, or confirmation code"
          class="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none ring-primary-500/30 placeholder:text-slate-400 focus:ring-2 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
        >
        <AppButton
          type="submit"
          color="neutral"
          :disabled="!manualCode.trim()"
          :loading="verifying"
        >
          Verify
        </AppButton>
      </form>

      <div
        v-if="verifying"
        class="rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-600 dark:border-slate-700 dark:text-slate-300"
      >
        Checking this pass…
      </div>

      <div
        v-else-if="result && feedback"
        class="space-y-2 rounded-xl border px-4 py-3 text-sm"
        :class="feedbackClass"
      >
        <p class="text-xs font-bold uppercase tracking-wide">
          {{ feedback.title }}
        </p>
        <p class="font-semibold">
          {{ result.attendee_name || 'Ticket holder' }}
        </p>
        <p v-if="result.attendee_email">
          {{ result.attendee_email }}
        </p>
        <p v-if="result.ticket_number || result.ticket_type_name">
          {{ result.ticket_type_name || 'Ticket' }}
          <span v-if="result.ticket_number" class="font-mono"> · {{ result.ticket_number }}</span>
        </p>
        <p v-if="result.event_title">
          {{ result.event_title }}
        </p>
        <p v-if="result.status">
          Registration status: {{ result.status.replace(/_/g, ' ') }}
        </p>
        <p class="text-xs font-medium uppercase tracking-wide opacity-80">
          {{ result.verified ? 'Signature verified' : 'Not a signed code' }}
        </p>
        <p v-if="feedback.detail">
          {{ feedback.detail }}
        </p>
      </div>

      <div
        v-if="submitError"
        class="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-950 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-100"
      >
        {{ submitError }}
      </div>

      <div class="flex flex-wrap justify-end gap-3">
        <button
          type="button"
          class="text-sm font-medium text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
          @click="isOpen = false"
        >
          Cancel
        </button>
        <AppButton
          v-if="result"
          type="button"
          color="neutral"
          @click="scanAgain"
        >
          Scan again
        </AppButton>
        <AppButton
          type="button"
          :loading="loading"
          :disabled="!canConfirm"
          @click="handleConfirm"
        >
          {{ confirmLabel }}
        </AppButton>
      </div>
    </div>
  </AppModal>
</template>
