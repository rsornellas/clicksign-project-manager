import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  ssr: false,
  modules: ['@pinia/nuxt', '@nuxt/fonts'],
  css: ['~/assets/css/main.css'],
  components: [
    { path: '~/components/icons', pathPrefix: false },
    '~/components',
  ],
  fonts: {
    families: [
      { name: 'Encode Sans Semi Expanded', provider: 'google', weights: [400, 500, 600, 700] },
      { name: 'Encode Sans Expanded', provider: 'google', weights: [600, 700] },
    ],
  },
  vite: {
    plugins: [tailwindcss()],
  },
  compatibilityDate: '2025-07-15',
  devtools: { enabled: false },
})
