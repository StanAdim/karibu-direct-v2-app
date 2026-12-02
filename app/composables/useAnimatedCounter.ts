export interface UseAnimatedCounterOptions {
  duration?: number
  once?: boolean
}

export function useAnimatedCounter(
  target: MaybeRefOrGetter<number>,
  options: UseAnimatedCounterOptions = {},
) {
  const duration = options.duration ?? 1100
  const once = options.once ?? true
  const prefersReducedMotion = usePreferredReducedMotion()
  const reduceMotion = computed(() => prefersReducedMotion.value === 'reduce')

  const root = ref<HTMLElement | null>(null)
  const display = ref(0)
  const started = ref(false)
  let raf = 0

  function setInstant(value: number) {
    display.value = value
  }

  function animateTo(end: number) {
    if (reduceMotion.value || duration <= 0) {
      setInstant(end)
      return
    }
    const start = performance.now()
    const from = display.value
    const delta = end - from
    const easeOut = (t: number) => 1 - (1 - t) ** 3

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration)
      display.value = from + delta * easeOut(t)
      if (t < 1) raf = requestAnimationFrame(tick)
      else display.value = end
    }
    cancelAnimationFrame(raf)
    raf = requestAnimationFrame(tick)
  }

  function start() {
    if (once && started.value) return
    started.value = true
    animateTo(Number(toValue(target)) || 0)
  }

  const { stop } = useIntersectionObserver(
    root,
    ([entry]) => {
      if (!entry) return
      const passed = entry.isIntersecting || entry.boundingClientRect.top < window.innerHeight * 0.85
      if (!passed) return
      start()
      if (once) stop()
    },
    { threshold: 0.15, rootMargin: '0px 0px -6% 0px' },
  )

  onMounted(() => {
    nextTick(() => {
      const node = root.value
      if (!node) return
      if (node.getBoundingClientRect().top < window.innerHeight * 0.85) {
        start()
        if (once) stop()
      }
    })
  })

  watch(
    () => toValue(target),
    (value) => {
      if (!started.value) return
      animateTo(Number(value) || 0)
    },
  )

  onUnmounted(() => cancelAnimationFrame(raf))

  return { root, display, started }
}
