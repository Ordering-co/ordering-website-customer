/**
 * Records a loading state that hit its deadline (`useLoadDeadline`) in Sentry, so a skeleton that never
 * ends shows up in the telemetry. Sentry only loads after cookie consent on an allowed domain
 * (SentryInitializer); until then `captureMessage` does nothing, so this never fails the screen.
 * Dynamic import: @sentry/react stays out of the entry chunk.
 */
export const reportLoadTimeout = (label, ms) => {
  import('@sentry/react')
    .then((Sentry) => Sentry.captureMessage(`Load timeout: ${label}`, {
      level: 'warning',
      tags: { load_timeout: label },
      extra: { deadline_ms: ms, path: window.location.pathname }
    }))
    .catch(() => {})
}
