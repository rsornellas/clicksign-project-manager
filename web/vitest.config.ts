import { defineVitestConfig } from '@nuxt/test-utils/config'

export default defineVitestConfig({
  test: {
    environment: 'node',
    environmentOptions: {
      nuxt: {
        overrides: {
          runtimeConfig: { public: { apiUrl: '/' } },
        },
      },
    },
  },
})
