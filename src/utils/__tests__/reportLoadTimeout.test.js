import { describe, expect, it, vi } from 'vitest'
import { reportLoadTimeout } from '../reportLoadTimeout'

const captureMessage = vi.hoisted(() => vi.fn())
vi.mock('@sentry/react', () => ({ captureMessage }))

// a loading state that hit its deadline is recorded in Sentry (a no-op until it is initialized).
describe('reportLoadTimeout', () => {
  it('captures a warning tagged with the screen and the deadline', async () => {
    reportLoadTimeout('store', 20000)
    await vi.waitFor(() => expect(captureMessage).toHaveBeenCalledTimes(1))
    expect(captureMessage).toHaveBeenCalledWith('Load timeout: store', {
      level: 'warning',
      tags: { load_timeout: 'store' },
      extra: { deadline_ms: 20000, path: window.location.pathname }
    })
  })

  it('never throws when Sentry fails', async () => {
    captureMessage.mockImplementationOnce(() => { throw new Error('no client') })
    expect(() => reportLoadTimeout('boot', 20000)).not.toThrow()
    await vi.waitFor(() => expect(captureMessage).toHaveBeenCalled())
  })
})
