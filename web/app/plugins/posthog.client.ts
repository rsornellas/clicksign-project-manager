import type { ErrorTracker } from '~/types/error-tracker'

export default defineNuxtPlugin((nuxtApp) => {
  const key = useRuntimeConfig().public.posthogKey
  if (!key) return

  const client = import('posthog-js')
    .then(({ default: posthog }) => {
      posthog.init(key, {
        api_host: 'https://us.i.posthog.com',
        persistence: 'memory',
        capture_pageview: 'history_change',
        autocapture: true,
        capture_exceptions: true,
        disable_session_recording: true,
        disable_surveys: true,
        mask_all_text: true,
        mask_all_element_attributes: true,
      })
      return posthog
    })
    .catch(() => null)

  const tracker: ErrorTracker = {
    captureException(error, properties) {
      client.then((posthog) => posthog?.captureException(error, properties))
    },
  }

  nuxtApp.hook('vue:error', (error) => tracker.captureException(error))
  nuxtApp.provide('posthog', tracker)
})
