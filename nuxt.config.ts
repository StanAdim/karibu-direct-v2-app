// https://nuxt.com/docs/api/configuration/nuxt-config

const appName = process.env.NUXT_PUBLIC_APP_NAME || 'KariCon'
const appDescription = 'Enterprise Event Management Platform'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },

  future: {
    compatibilityVersion: 4
  },

  modules: [
    '@nuxt/eslint',
    '@nuxt/image',
    '@nuxt/ui',
    '@pinia/nuxt',
    '@vueuse/nuxt',
    '@artmizu/nuxt-prometheus',
    '@bubblesortt/nuxt-es-toolkit',
    '@morev/vue-transitions/nuxt',
    '@nuxtjs/device'
  ],

  build: {
    transpile: ['@fortawesome/vue-fontawesome']
  },

  runtimeConfig: {
    jwtSecret: process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-in-production',
    public: {
      apiBase: process.env.NUXT_PUBLIC_API_BASE || 'http://localhost:8000/api/v1',
      appBase: process.env.NUXT_PUBLIC_APP_BASE || 'http://localhost:3000',
      appName: process.env.NUXT_APP_NAME || 'KaribCon',
      appDescription,
      /** Backend role IDs for `POST /users/{id}/roles/{role_id}` */
      roleIdAdmin: process.env.NUXT_PUBLIC_ROLE_ID_ADMIN || '',
      roleIdOrganizer: process.env.NUXT_PUBLIC_ROLE_ID_ORGANIZER || '',
      roleIdAttendee: process.env.NUXT_PUBLIC_ROLE_ID_ATTENDEE || '',
      /** Default country string for organizer applications (API requires `country`). */
      organizerDefaultCountry: process.env.NUXT_PUBLIC_ORGANIZER_DEFAULT_COUNTRY || 'Tanzania'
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
        { name: 'theme-color', content: '#8743f4' }
      ],
      link: [
        { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap' }
      ]
    },
    pageTransition: { name: 'page', mode: 'out-in' },
    layoutTransition: { name: 'layout', mode: 'out-in' }
  },

  routeRules: {
    '/login': { redirect: '/auth/login' },
    '/register': { redirect: '/auth/create-account' },
    '/admin': { redirect: '/admin/dashboard' },
    '/admin/**': { ssr: false },
    '/organizer/**': { ssr: false },
    '/attendee/**': { ssr: false }
  },

  nitro: {
    compressPublicAssets: true,
    routeRules: {
      '/_nuxt/**': { headers: { 'cache-control': 'public, max-age=31536000, immutable' } }
    }
  },

  experimental: {
    viewTransition: true
  }
})