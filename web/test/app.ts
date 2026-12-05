import { afterEach } from 'vitest'
import { getActivePinia } from 'pinia'
import { enableAutoUnmount } from '@vue/test-utils'
import { MotionGlobalConfig } from 'motion-v'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import App from '~/app.vue'

enableAutoUnmount(afterEach)

export function mountApp(route: string) {
  MotionGlobalConfig.skipAnimations = true
  useProjectRemoval().cancel()
  return mountSuspended(App, {
    route,
    attachTo: document.body,
    global: {
      plugins: [getActivePinia()!],
      stubs: { transition: false, 'transition-group': false },
    },
  })
}
