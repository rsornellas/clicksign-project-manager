import type { ErrorTracker } from '~/types/error-tracker'

type Capture = { error: Error; properties?: Record<string, unknown> }

const captured: Capture[] = []

const client: ErrorTracker = {
  captureException(error, properties) {
    captured.push({ error: error as Error, properties })
  },
}

export function fakePostHog() {
  captured.length = 0
  const nuxtApp = useNuxtApp()
  if (!nuxtApp.$posthog) nuxtApp.provide('posthog', client)
  return { captured }
}
