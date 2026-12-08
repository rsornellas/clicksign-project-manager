import type { ErrorTracker } from './error-tracker'

declare module '#app' {
  interface NuxtApp {
    $posthog?: ErrorTracker
  }
}

export {}
