export function useParallaxShift(
  target: Ref<HTMLElement | null>,
  intensity = 18,
) {
  const prefersReducedMotion = usePreferredReducedMotion()
  const reduceMotion = computed(() => prefersReducedMotion.value === 'reduce')

  onMounted(() => {
    const node = target.value
    if (!node || reduceMotion.value) return

    let raf = 0
    const apply = () => {
      raf = 0
      const rect = node.getBoundingClientRect()
      const vh = window.innerHeight || 1
      const progress = (rect.top + rect.height / 2 - vh / 2) / vh
      const y = Math.max(-intensity, Math.min(intensity, progress * intensity))
      node.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`
    }

    const onScroll = () => {
      if (raf) return
      raf = requestAnimationFrame(apply)
    }

    apply()
    window.addEventListener('scroll', onScroll, { passive: true })
    onUnmounted(() => {
      window.removeEventListener('scroll', onScroll)
      if (raf) cancelAnimationFrame(raf)
    })
  })
}
