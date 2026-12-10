<script setup lang="ts">
import { computed, ref } from 'vue'

interface FooterLink {
  label: string
  href: string
}

interface FooterSection {
  title: string
  links: FooterLink[]
}

interface Props {
  sections?: FooterSection[]
}

const props = withDefaults(defineProps<Props>(), {
  sections: undefined,
})

const config = useRuntimeConfig()

const defaultSections: FooterSection[] = [
  {
    title: 'Organize',
    links: [
      { label: 'Host an event', href: '/organizer/dashboard' },
      { label: 'Pricing', href: '/pricing' },
      { label: 'Marketing tools', href: '/marketing' },
      { label: 'Management', href: '/management' },
    ],
  },
  {
    title: 'Discover',
    links: [
      { label: 'Browse events', href: '/explore-events' },
      { label: 'Virtual events', href: '/explore-events?type=virtual' },
      { label: 'Music', href: '/explore-events?category=music' },
      { label: 'Local guides', href: '/guides' },
    ],
  },
  {
    title: 'Support',
    links: [
      { label: 'Help center', href: '/help' },
      { label: 'Contact', href: '/support' },
      { label: 'Community', href: '/help#community' },
    ],
  },
]

const footerSections = computed(() => props.sections ?? defaultSections)

const socialLinks = [
  { label: 'Twitter / X', href: 'https://twitter.com', icon: 'chat' as const },
  { label: 'Instagram', href: 'https://instagram.com', icon: 'photo_camera' as const },
  { label: 'Facebook', href: 'https://facebook.com', icon: 'groups' as const },
]

const newsletterEmail = ref('')
const legalDialogKind = ref<'terms' | 'privacy' | null>(null)

function onNewsletterSubmit(e: Event): void {
  e.preventDefault()
  newsletterEmail.value = ''
}

function openLegalDialog(kind: 'terms' | 'privacy') {
  legalDialogKind.value = kind
}

function linkIsExternal(href: string): boolean {
  return /^https?:\/\//i.test(href)
}

const imageLogo = computed(() => `/images/logo.png`)

const columnTitleClass = 'text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-900 dark:text-slate-100'
const footerLinkClass = 'public-focus-ring -mx-1 inline-flex rounded-md px-1 py-0.5 text-sm leading-5 text-slate-600 transition-colors hover:text-primary-600 dark:text-slate-400 dark:hover:text-primary-400'
const legalLinkClass = 'public-focus-ring rounded-sm py-0.5 text-xs text-slate-500 transition-colors hover:text-primary-600 dark:text-slate-400 dark:hover:text-primary-400'
</script>

<template>
  <footer
    class="relative mt-auto border-t border-slate-200/80 bg-white/80 dark:border-slate-800/80 dark:bg-slate-950/80"
  >
    <div
      class="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary-500/30 to-transparent"
      aria-hidden="true"
    />

    <div class="public-container py-8 lg:py-9">
      <PublicMotionReveal variant="fade-up">
        <div class="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start lg:gap-x-10 lg:gap-y-0">
          <div class="min-w-0 lg:col-span-4">
            <NuxtLink
              to="/"
              class="public-focus-ring inline-flex max-w-full items-center gap-2.5 rounded-lg"
              :aria-label="`Home — ${config.public.appName}`"
            >
              <span class="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-primary-500 shadow-sm shadow-primary-500/20">
                <img :src="imageLogo" alt="" width="32" height="32" class="size-8 object-cover">
              </span>
              <span class="truncate text-base font-semibold tracking-tight text-slate-900 dark:text-white">
                {{ config.public.appName }}
              </span>
            </NuxtLink>
            <p class="mt-2.5 max-w-xs text-[13px] leading-5 text-slate-500 dark:text-slate-400">
              Connecting people through shared experiences. Discover, host, and manage memorable events—from intimate workshops to city-wide festivals.
            </p>
            <div class="mt-3.5 flex flex-wrap gap-1.5">
              <a
                v-for="s in socialLinks"
                :key="s.label"
                :href="s.href"
                target="_blank"
                rel="noopener noreferrer"
                class="public-focus-ring flex size-8 items-center justify-center rounded-full border border-slate-200/90 bg-white text-slate-500 transition-colors hover:border-primary-300 hover:text-primary-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:border-primary-500/40 dark:hover:text-primary-300"
                :aria-label="s.label"
              >
                <AppLucideIcon :name="s.icon" :size="14" />
              </a>
            </div>
          </div>

          <nav
            class="grid min-w-0 grid-cols-2 gap-x-6 gap-y-7 sm:grid-cols-3 lg:col-span-5 lg:gap-x-6 lg:gap-y-0 lg:pt-1.5"
            aria-label="Footer"
          >
            <div
              v-for="section in footerSections"
              :key="section.title"
              class="min-w-0"
            >
              <h3 :class="columnTitleClass">
                {{ section.title }}
              </h3>
              <ul class="mt-3 space-y-1.5">
                <li v-for="link in section.links" :key="link.href + link.label">
                  <a
                    v-if="linkIsExternal(link.href)"
                    :href="link.href"
                    target="_blank"
                    rel="noopener noreferrer"
                    :class="footerLinkClass"
                  >
                    {{ link.label }}
                  </a>
                  <NuxtLink
                    v-else
                    :to="link.href"
                    :class="footerLinkClass"
                  >
                    {{ link.label }}
                  </NuxtLink>
                </li>
              </ul>
            </div>
          </nav>

          <div class="min-w-0 border-t border-slate-200/80 pt-6 lg:col-span-3 lg:border-t-0 lg:border-l lg:pl-8 lg:pt-1.5 dark:border-slate-800">
            <h3 :class="columnTitleClass">
              Stay in the loop
            </h3>
            <p class="mt-3 text-sm leading-5 text-slate-500 dark:text-slate-400">
              Occasional updates on new features and events near you. No spam.
            </p>
            <form
              class="mt-3 flex max-w-sm flex-col gap-2 sm:max-w-md sm:flex-row lg:max-w-none lg:flex-col"
              @submit="onNewsletterSubmit"
            >
              <label class="sr-only" for="footer-newsletter-email">Email</label>
              <input
                id="footer-newsletter-email"
                v-model="newsletterEmail"
                type="email"
                name="email"
                autocomplete="email"
                placeholder="you@example.com"
                class="public-focus-ring h-9 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
              <button
                type="submit"
                class="public-focus-ring inline-flex h-9 shrink-0 items-center justify-center rounded-lg bg-primary-500 px-3.5 text-sm font-semibold text-white transition-colors hover:bg-primary-600"
              >
                Subscribe
              </button>
            </form>
          </div>
        </div>

        <div class="mt-8 flex flex-col items-start gap-3 border-t border-slate-200/80 pt-5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
          <p class="text-xs leading-5 text-slate-500">
            &copy; {{ new Date().getFullYear() }} {{ config.public.appName }}. All rights reserved.
          </p>
          <nav class="flex flex-wrap items-center gap-x-4 gap-y-1.5 sm:justify-end" aria-label="Legal">
            <button
              type="button"
              :class="legalLinkClass"
              @click="openLegalDialog('terms')"
            >
              Terms
            </button>
            <button
              type="button"
              :class="legalLinkClass"
              @click="openLegalDialog('privacy')"
            >
              Privacy
            </button>
            <NuxtLink to="/tenant-agreement" :class="legalLinkClass">
              Tenant agreement
            </NuxtLink>
            <NuxtLink to="/cookies" :class="legalLinkClass">
              Cookies
            </NuxtLink>
          </nav>
        </div>
      </PublicMotionReveal>
    </div>

    <LegalDocumentDialog
      :model-value="legalDialogKind !== null"
      :kind="legalDialogKind ?? 'terms'"
      @update:model-value="(open) => { if (!open) legalDialogKind = null }"
    />
  </footer>
</template>
