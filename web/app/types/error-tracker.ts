export type ErrorTracker = {
  captureException(error: unknown, properties?: Record<string, unknown>): void
}
