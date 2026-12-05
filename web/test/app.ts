import { getActivePinia } from 'pinia'
import { MotionGlobalConfig } from 'motion-v'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import App from '~/app.vue'

export function mountApp(route: string) {
  MotionGlobalConfig.skipAnimations = true
  return mountSuspended(App, {
    route,
    global: {
      plugins: [getActivePinia()!],
      stubs: { transition: false, 'transition-group': false },
    },
  })
}
