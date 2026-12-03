<script setup lang="ts">
const props = withDefaults(defineProps<{
  value: string
  masked: string
  label: string
}>(), {})

const revealed = ref(false)
const display = ref(props.masked)
const animating = ref(false)

let raf = 0
let generation = 0

const prefersReducedMotion = () =>
  typeof window !== 'undefined'
  && window.matchMedia('(prefers-reduced-motion: reduce)').matches

const hint = computed(() =>
  revealed.value ? `Hide ${props.label}` : `Show ${props.label}`
)

watch(
  () => [props.value, props.masked] as const,
  () => {
    display.value = revealed.value ? props.value : props.masked
  }
)

onBeforeUnmount(() => {
  if (raf) cancelAnimationFrame(raf)
})

function scrambleGlyph(index: number, now: number): string {
  const glyphs = '••••●○*✦'
  return glyphs[(index + Math.floor(now / 32)) % glyphs.length] ?? '*'
}

function animateTo(target: string, direction: 'reveal' | 'hide') {
  if (raf) cancelAnimationFrame(raf)
  const tick = ++generation
  const from = display.value
  if (prefersReducedMotion() || from === target) {
    display.value = target
    animating.value = false
    return
  }

  animating.value = true
  const duration = 520
  const start = performance.now()
  const maxLen = Math.max(from.length, target.length, 1)

  const frame = (now: number) => {
    if (tick !== generation) return
    const t = Math.min(1, (now - start) / duration)
    const eased = 1 - (1 - t) ** 3
    let out = ''
    for (let i = 0; i < maxLen; i++) {
      const lockAt = direction === 'reveal'
        ? (i + 0.65) / maxLen
        : (maxLen - i + 0.65) / maxLen
      if (eased >= lockAt) {
        out += target[i] ?? ''
      }
      else if (i < target.length || i < from.length) {
        const current = from[i]
        const next = target[i]
        if (current && current === next) out += next
        else out += scrambleGlyph(i, now)
      }
    }
    display.value = out.replace(/\s+$/g, '')
    if (t < 1) {
      raf = requestAnimationFrame(frame)
      return
    }
    display.value = target
    animating.value = false
  }

  raf = requestAnimationFrame(frame)
}

function toggle() {
  revealed.value = !revealed.value
  animateTo(revealed.value ? props.value : props.masked, revealed.value ? 'reveal' : 'hide')
}
</script>

<template>
  <button
    type="button"
    class="revealable-masked group inline-flex max-w-full cursor-pointer items-center gap-1 rounded-md text-left text-inherit focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-400/60"
    :class="animating ? 'is-animating' : ''"
    :aria-label="hint"
    :title="hint"
    @click.stop="toggle"
  >
    <span class="revealable-masked__text min-w-0 break-all">{{ display }}</span>
    <span
      class="revealable-masked__icon shrink-0 opacity-0 transition-opacity duration-200 group-hover:opacity-70 group-focus-visible:opacity-70"
      aria-hidden="true"
    >
      <svg
        v-if="revealed"
        xmlns="http://www.w3.org/2000/svg"
        class="h-3.5 w-3.5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
      >
        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-5 0-9.27-3.11-11-8 1.02-2.89 2.9-5.17 5.19-6.53" />
        <path d="M1 1l22 22" />
        <path d="M9.88 9.88A3 3 0 0 0 12 15a3 3 0 0 0 2.12-.88" />
        <path d="M10.73 5.08A10.94 10.94 0 0 1 12 5c5 0 9.27 3.11 11 8a11.6 11.6 0 0 1-2.16 3.19" />
      </svg>
      <svg
        v-else
        xmlns="http://www.w3.org/2000/svg"
        class="h-3.5 w-3.5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
      >
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
        <circle
          cx="12"
          cy="12"
          r="3"
        />
      </svg>
    </span>
  </button>
</template>

<style scoped>
.revealable-masked__text {
  display: inline-block;
  transform-origin: left center;
  transition: filter 160ms ease, transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
}

.revealable-masked.is-animating .revealable-masked__text {
  animation: masked-live 520ms cubic-bezier(0.22, 1, 0.36, 1);
}

@keyframes masked-live {
  0% {
    filter: blur(5px);
    transform: scaleX(0.96) translateY(2px);
    letter-spacing: 0.08em;
  }
  45% {
    filter: blur(1.4px);
    transform: scaleX(1.03) translateY(-1px);
    letter-spacing: 0.04em;
  }
  100% {
    filter: blur(0);
    transform: none;
    letter-spacing: inherit;
  }
}

@media (prefers-reduced-motion: reduce) {
  .revealable-masked.is-animating .revealable-masked__text {
    animation: none;
  }
}
</style>
