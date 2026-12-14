// https://nuxt.com/docs/api/configuration/nuxt-config

const appName = process.env.NUXT_PUBLIC_APP_NAME || 'KariCon'
const appDescription = 'Enterprise Event Management Platform'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: process.env.NODE_ENV !== 'production' },

  future: {
    compatibilityVersion: 4
  },

  modules: [
    '@nuxt/eslint',
    '@nuxt/image',
    '@nuxt/ui',
    '@pinia/nuxt',
    '@vueuse/nuxt',
    '@bubblesortt/nuxt-es-toolkit',
    '@morev/vue-transitions/nuxt',
    '@nuxtjs/device'
  ],

  build: {
    transpile: ['@fortawesome/vue-fontawesome']
  },

  runtimeConfig: {
    public: {
      apiBase: process.env.NUXT_PUBLIC_API_BASE || 'http://localhost:8000/api/v1',
      appBase: process.env.NUXT_PUBLIC_APP_BASE || 'http://localhost:3000',
      appName: process.env.NUXT_APP_NAME || 'KaribCon',
      appDescription,
      /** Default country string for organizer applications (API requires `country`). */
      organizerDefaultCountry: process.env.NUXT_PUBLIC_ORGANIZER_DEFAULT_COUNTRY || 'Tanzania',
      /** `manual`: attendees send booking requests and pay the organiser directly. Must match the API `PAYMENT_MODE`. */
      paymentMode: process.env.NUXT_PUBLIC_PAYMENT_MODE || 'manual'
    }
  },

  pinia: {
    storesDirs: ['./stores/**']
  },

  imports: {
    dirs: ['composables/**', 'utils/**', 'stores/**']
  },

  components: [
    { path: '~/components/ui', prefix: 'App' },
    { path: '~/components/common', prefix: '' },
    { path: '~/components/dashboard', prefix: '' },
    { path: '~/components/events', prefix: '' },
    { path: '~/components/sessions', prefix: '' },
    { path: '~/components/public', prefix: '' },
    { path: '~/components/auth', prefix: '' },
    { path: '~/components/organizer', pathPrefix: false },
    { path: '~/components', pathPrefix: false }
  ],

  typescript: {
    strict: true,
    typeCheck: false
  },

  css: ['~/assets/css/main.css'],

  app: {
    head: {
      title: `${appName} - ${appDescription}`,
      meta: [
        { name: 'description', content: 'Enterprise-grade event management platform for organizers and attendees' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'theme-color', content: '#8743f4' },
        { 'http-equiv': 'X-Content-Type-Options', content: 'nosniff' }
      ],
      link: [
        { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' }
      ]
    },
    pageTransition: { name: 'page', mode: 'out-in' },
    // Layout out-in + Teleport overlays (modals, menus) crashes Vue with
    // null parentNode/nextSibling during unmount. Page transitions are enough.
    layoutTransition: false
  },

  routeRules: {
    '/login': { redirect: '/auth/login' },
    '/register': { redirect: '/auth/create-account' },
    '/events': { redirect: '/explore-events' },
    '/events/**': { redirect: '/explore-events/**' },
    '/admin': { redirect: '/admin/dashboard' },
    '/admin/**': { ssr: false },
    '/platform/**': { ssr: false },
    '/organizer/**': { ssr: false },
    '/attendee/**': { ssr: false }
  },

  nitro: {
    compressPublicAssets: true,
    routeRules: {
      '/_nuxt/**': { headers: { 'cache-control': 'public, max-age=31536000, immutable' } },
      '/**': {
        headers: {
          'x-content-type-options': 'nosniff',
          'x-frame-options': 'DENY',
          'referrer-policy': 'strict-origin-when-cross-origin',
          'permissions-policy': 'camera=(), microphone=(), geolocation=()'
        }
      }
    }
  },

  // Native View Transitions fight Vue page/layout transitions (nextSibling crashes).
  experimental: {
    viewTransition: false
  }
})