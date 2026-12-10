<script setup lang="ts">
import ToastContainer from '~/components/common/ToastContainer.vue'

const config = useRuntimeConfig()

interface Props {
  heroTitle?: string
  heroSubtitle?: string
  heroImage?: string
  showHeroStats?: boolean
  stats?: Array<{ icon: string; title: string; subtitle: string }>
}

withDefaults(defineProps<Props>(), {
  heroTitle: 'Start your journey to unforgettable experiences.',
  heroSubtitle: 'Join over 50,000+ people discovering and hosting world-class events every single day.',
  showHeroStats: true,
  stats: () => [
    { icon: 'i-lucide-ticket', title: '1M+ Tickets', subtitle: 'Sold this year alone' },
    { icon: 'groups', title: '500+ Communities', subtitle: 'Active every weekend' }
  ]
})
const imageLogo = computed(() => `/images/logo.png`)

const heroEl = ref<HTMLElement | null>(null)
const reduceMotion = ref(false)

let frame = 0
const spot = { x: 28, y: 36 }
const spotTarget = { x: 28, y: 36 }

function paintSpot() {
  const el = heroEl.value
  if (!el) return
  el.style.setProperty('--spot-x', `${spot.x}%`)
  el.style.setProperty('--spot-y', `${spot.y}%`)
  el.style.setProperty('--shift-x', String((spot.x - 50) / 50))
  el.style.setProperty('--shift-y', String((spot.y - 50) / 50))
}

function trackSpot() {
  const dx = spotTarget.x - spot.x
  const dy = spotTarget.y - spot.y
  if (Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05) {
    frame = 0
    spot.x = spotTarget.x
    spot.y = spotTarget.y
    paintSpot()
    return
  }
  spot.x += dx * 0.08
  spot.y += dy * 0.08
  paintSpot()
  frame = requestAnimationFrame(trackSpot)
}

function onHeroPointer(event: PointerEvent) {
  const el = heroEl.value
  if (!el || reduceMotion.value) return
  const rect = el.getBoundingClientRect()
  spotTarget.x = ((event.clientX - rect.left) / rect.width) * 100
  spotTarget.y = ((event.clientY - rect.top) / rect.height) * 100
  if (!frame) frame = requestAnimationFrame(trackSpot)
}

onMounted(() => {
  reduceMotion.value = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  paintSpot()
})

onUnmounted(() => {
  if (frame) cancelAnimationFrame(frame)
})
</script>

<template>
  <div class="flex min-h-screen">
    <!-- Hero Panel (Left Side) -->
    <div
      ref="heroEl"
      class="auth-hero hidden lg:flex lg:w-1/2 relative flex-col justify-center p-10 bg-primary-500 overflow-hidden"
      @pointermove="onHeroPointer"
    >
      <div class="auth-hero__wash" aria-hidden="true" />
      <div class="auth-hero__dots" aria-hidden="true" />
      <div class="auth-hero__spot" aria-hidden="true" />
      <div class="auth-hero__sheen" aria-hidden="true" />

      <div class="auth-hero__shift auth-hero__shift--a" aria-hidden="true">
        <div class="auth-hero__orb auth-hero__orb--a" />
      </div>
      <div class="auth-hero__shift auth-hero__shift--b" aria-hidden="true">
        <div class="auth-hero__orb auth-hero__orb--b" />
      </div>
      <div class="auth-hero__shift auth-hero__shift--c" aria-hidden="true">
        <div class="auth-hero__orb auth-hero__orb--c" />
      </div>

      <!-- Optional Background Image -->
      <div
        v-if="heroImage"
        class="absolute inset-0 opacity-30 bg-cover bg-center"
        :style="`background-image: url('${heroImage}')`"
      />

      <!-- Content -->
      <div class="relative z-10 max-w-xl">
        <!-- Brand -->
        <div class="auth-hero__rise flex items-center gap-3 mb-8">
          <div class="auth-hero__mark bg-white/20 p-2 rounded-lg backdrop-blur-md">
            <NuxtLink to="/" class="flex items-center gap-2">
              <img
                :src="imageLogo"
                alt="logo"
                class="h-10 w-10 rounded-lg object-cover transition-transform duration-500 hover:scale-105"
              />
            </NuxtLink>
          </div>
          <h2 class="text-white text-2xl font-black tracking-tight">{{ config.public.appName }}</h2>
        </div>

        <!-- Hero Text -->
        <h1 class="auth-hero__rise auth-hero__rise--2 text-white text-5xl font-black leading-tight mb-4">
          {{ heroTitle }}
        </h1>

        <p class="auth-hero__rise auth-hero__rise--3 text-white/80 text-lg mb-6 leading-relaxed">
          {{ heroSubtitle }}
        </p>

        <!-- Stats -->
        <div v-if="showHeroStats && stats.length" class="grid grid-cols-2 gap-4">
          <div
            v-for="(stat, index) in stats"
            :key="stat.title"
            class="auth-hero__rise"
            :class="index === 0 ? 'auth-hero__rise--4' : 'auth-hero__rise--5'"
          >
            <div class="auth-hero__stat bg-white/10 backdrop-blur-md p-4 rounded-xl border border-white/10">
              <AppLucideIcon :name="stat.icon" class="auth-hero__stat-icon text-white mb-2" />
              <p class="text-white font-bold">{{ stat.title }}</p>
              <p class="text-white/60 text-sm">{{ stat.subtitle }}</p>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Form Panel (Right Side) -->
    <div class="w-full lg:w-1/2 flex flex-col items-center justify-center p-4 md:p-8 lg:p-10 bg-white dark:bg-background-dark">
      <div class="w-full max-w-[480px]">
        <!-- Mobile Brand (only visible on mobile) -->
        <div class="lg:hidden mb-6 text-center">
          <NuxtLink
            to="/"
            class="inline-flex items-center gap-2"
          >
            <div class="bg-primary-500 p-2 rounded-lg">
              <AppLucideIcon name="event_upcoming" class="text-white" />
            </div>
            <span class="text-xl font-bold text-slate-900 dark:text-white">
              {{ config.public.appName }}
            </span>
          </NuxtLink>
        </div>

        <slot />

        <!-- Footer -->
        <p class="mt-6 text-center text-xs text-slate-400">
          &copy; {{ new Date().getFullYear() }} {{ config.public.appName }}. All rights reserved.
        </p>
      </div>
    </div>
    <ToastContainer />
  </div>
</template>

<style scoped>
.auth-hero {
  --spot-x: 28%;
  --spot-y: 36%;
  --shift-x: 0;
  --shift-y: 0;
}

.auth-hero__wash {
  position: absolute;
  inset: -20%;
  background:
    radial-gradient(ellipse 55% 45% at 18% 18%, rgb(255 255 255 / 0.22), transparent 60%),
    radial-gradient(ellipse 50% 40% at 88% 78%, rgb(196 168 255 / 0.45), transparent 62%),
    linear-gradient(160deg, rgb(167 115 255 / 0.35), transparent 42%, rgb(75 28 133 / 0.28));
  background-size: 140% 140%;
  animation: authWash 16s ease-in-out infinite;
}

.auth-hero__dots {
  position: absolute;
  inset: -40px;
  opacity: 0.28;
  background-image: radial-gradient(circle at 2px 2px, white 1px, transparent 0);
  background-size: 40px 40px;
  animation: authDots 14s linear infinite;
}

.auth-hero__spot {
  position: absolute;
  inset: 0;
  background: radial-gradient(
    28rem circle at var(--spot-x) var(--spot-y),
    rgb(255 255 255 / 0.2),
    transparent 58%
  );
  mix-blend-mode: soft-light;
}

.auth-hero__sheen {
  position: absolute;
  top: -20%;
  bottom: -20%;
  left: 0;
  width: 28%;
  background: linear-gradient(90deg, transparent, rgb(255 255 255 / 0.16), transparent);
  transform: translateX(-140%) rotate(14deg);
  animation: authSheen 11s ease-in-out infinite;
}

.auth-hero__shift,
.auth-hero__orb {
  position: absolute;
  pointer-events: none;
}

.auth-hero__shift--a {
  top: -6%;
  left: -8%;
  transform: translate3d(calc(var(--shift-x) * -22px), calc(var(--shift-y) * -16px), 0);
}

.auth-hero__shift--b {
  right: -10%;
  bottom: 8%;
  transform: translate3d(calc(var(--shift-x) * 28px), calc(var(--shift-y) * 18px), 0);
}

.auth-hero__shift--c {
  left: 38%;
  bottom: -12%;
  transform: translate3d(calc(var(--shift-x) * 12px), calc(var(--shift-y) * -24px), 0);
}

.auth-hero__orb {
  border-radius: 9999px;
  filter: blur(48px);
}

.auth-hero__orb--a {
  width: 20rem;
  height: 20rem;
  background: rgb(255 255 255 / 0.2);
  animation: authDrift 15s ease-in-out infinite;
}

.auth-hero__orb--b {
  width: 22rem;
  height: 22rem;
  background: rgb(221 206 255 / 0.38);
  animation: authDrift 19s ease-in-out infinite reverse;
}

.auth-hero__orb--c {
  width: 16rem;
  height: 16rem;
  background: rgb(255 255 255 / 0.14);
  animation: authFloat 11s ease-in-out infinite;
}

.auth-hero__mark {
  animation: authFloat 7s ease-in-out infinite;
  box-shadow: 0 0 0 0 rgb(255 255 255 / 0.18);
}

.auth-hero__rise {
  animation: authRise 0.9s var(--motion-ease, cubic-bezier(0.22, 1, 0.36, 1)) both;
}

.auth-hero__rise--2 { animation-delay: 90ms; }
.auth-hero__rise--3 { animation-delay: 180ms; }
.auth-hero__rise--4 { animation-delay: 280ms; }
.auth-hero__rise--5 { animation-delay: 380ms; }

.auth-hero__stat {
  transition:
    transform 0.45s var(--motion-ease, cubic-bezier(0.22, 1, 0.36, 1)),
    background-color 0.3s ease,
    border-color 0.3s ease,
    box-shadow 0.45s ease;
}

.auth-hero__stat:hover {
  transform: translateY(-4px);
  background-color: rgb(255 255 255 / 0.16);
  border-color: rgb(255 255 255 / 0.28);
  box-shadow: 0 18px 40px -22px rgb(45 15 82 / 0.7);
}

.auth-hero__stat-icon {
  transition: transform 0.45s var(--motion-ease, cubic-bezier(0.22, 1, 0.36, 1));
}

.auth-hero__stat:hover .auth-hero__stat-icon {
  transform: translateY(-2px) scale(1.08);
}

@keyframes authWash {
  0%, 100% { background-position: 0% 40%; }
  50% { background-position: 100% 60%; }
}

@keyframes authDots {
  from { background-position: 0 0; }
  to { background-position: 40px 40px; }
}

@keyframes authSheen {
  0%, 58% { transform: translateX(-140%) rotate(14deg); }
  100% { transform: translateX(420%) rotate(14deg); }
}

@keyframes authDrift {
  0%, 100% { transform: translate3d(0, 0, 0) scale(1); }
  50% { transform: translate3d(18px, -14px, 0) scale(1.08); }
}

@keyframes authFloat {
  0%, 100% { transform: translate3d(0, 0, 0); }
  50% { transform: translate3d(0, -8px, 0); }
}

@keyframes authRise {
  from {
    opacity: 0;
    transform: translate3d(0, 16px, 0);
  }
  to {
    opacity: 1;
    transform: translate3d(0, 0, 0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .auth-hero__wash,
  .auth-hero__dots,
  .auth-hero__sheen,
  .auth-hero__orb,
  .auth-hero__mark,
  .auth-hero__rise {
    animation: none;
  }

  .auth-hero__rise {
    opacity: 1;
    transform: none;
  }

  .auth-hero__shift--a,
  .auth-hero__shift--b,
  .auth-hero__shift--c,
  .auth-hero__stat:hover,
  .auth-hero__stat:hover .auth-hero__stat-icon {
    transform: none;
  }
}
</style>
