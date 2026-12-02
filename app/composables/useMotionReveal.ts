export type MotionRevealVariant = 'fade-up' | 'fade-in' | 'slide-left' | 'slide-right' | 'scale-in'

export interface UseMotionRevealOptions {
  once?: boolean
  rootMargin?: string
  threshold?: number
}

/**
 * Arms scroll-triggered reveal after mount. Above-the-fold content stays visible
 * (no flash). Below-the-fold nodes hide then animate in once.
 */
export function useMotionReveal(
  target: Ref<HTMLElement | null>,
  options: UseMotionRevealOptions = {},
) {
  const once = options.once ?? true
  const rootMargin = options.rootMargin ?? '0px 0px -10% 0px'
  const threshold = options.threshold ?? 0.01

  const prefersReducedMotion = usePreferredReducedMotion()
  const reduceMotion = computed(() => prefersReducedMotion.value === 'reduce')
  const visible = ref(true)
  const armed = ref(false)
  let observer: IntersectionObserver | null = null

  onMounted(() => {
    const node = target.value
    if (!node || reduceMotion.value || typeof IntersectionObserver === 'undefined') {
      visible.value = true
      return
    }

    const alreadyEntered = () => {
      const rect = node.getBoundingClientRect()
      return rect.top < window.innerHeight * 0.92
    }

    if (!alreadyEntered()) {
      visible.value = false
    }
    armed.value = true

    observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        if (!entry) return
        const passed = entry.isIntersecting || entry.boundingClientRect.top < window.innerHeight * 0.92
        if (passed) {
          visible.value = true
          if (once) observer?.disconnect()
        }
        else if (!once) {
          visible.value = false
        }
      },
      { rootMargin, threshold },
    )
    observer.observe(node)
  })

  onUnmounted(() => observer?.disconnect())

  return { visible, armed, reduceMotion }
}
