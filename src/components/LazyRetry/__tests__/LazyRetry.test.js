import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { waitFor } from '@testing-library/react'

// each test, and each simulated page after a reload, gets a fresh module: the "reload pending" state lives in it
const loadPage = async () => {
  vi.resetModules()
  return (await import('../index')).lazyRetry
}

describe('lazyRetry', () => {
  let lazyRetry

  beforeEach(async () => {
    vi.restoreAllMocks()
    window.sessionStorage.clear()
    lazyRetry = await loadPage()
  })
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('resolves when dynamic import succeeds', async () => {
    const module = { default: () => null }
    const componentImport = () => Promise.resolve(module)
    await expect(lazyRetry(componentImport)).resolves.toBe(module)
    expect(window.sessionStorage.getItem(`retry-lazy-refreshed:${componentImport.toString()}`)).toBe('false')
  })

  it('triggers reload on first import failure', async () => {
    const reload = vi.fn()
    vi.stubGlobal('location', { reload })
    const failingImport = () => Promise.reject(new Error('chunk failed'))

    lazyRetry(failingImport)
    await waitFor(() => {
      expect(window.sessionStorage.getItem(`retry-lazy-refreshed:${failingImport.toString()}`)).toBe('true')
    })
    expect(reload).toHaveBeenCalledTimes(1)
    vi.unstubAllGlobals()
  })

  it('rejects when import fails after refresh flag is set', async () => {
    const failingImport = () => Promise.reject(new Error('chunk failed'))
    window.sessionStorage.setItem(`retry-lazy-refreshed:${failingImport.toString()}`, 'true')
    await expect(lazyRetry(failingImport)).rejects.toThrow('chunk failed')
  })

  it('reloads once and rejects on the second failure of the same chunk (no loop)', async () => {
    const reload = vi.fn()
    vi.stubGlobal('location', { reload })
    const failingImport = () => Promise.reject(new Error('chunk failed'))

    lazyRetry(failingImport)
    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1))

    // the reloaded page: same chunk, flag already true
    const lazyRetryAfterReload = await loadPage()
    await expect(lazyRetryAfterReload(failingImport)).rejects.toThrow('chunk failed')
    expect(reload).toHaveBeenCalledTimes(1)
    vi.unstubAllGlobals()
  })

  // an error thrown while the page is already reloading reached Sentry before the unload
  it('does not reject a failure of another chunk while a reload is pending', async () => {
    const reload = vi.fn()
    vi.stubGlobal('location', { reload })
    const chunkA = () => Promise.reject(new Error('chunk A failed'))
    const chunkB = () => Promise.reject(new Error('chunk B failed'))
    window.sessionStorage.setItem(`retry-lazy-refreshed:${chunkB.toString()}`, 'true')

    lazyRetry(chunkA)
    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1))

    const settled = vi.fn()
    lazyRetry(chunkB).then(settled, settled)
    lazyRetry(chunkA).then(settled, settled)
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(settled).not.toHaveBeenCalled()
    expect(reload).toHaveBeenCalledTimes(1)
    vi.unstubAllGlobals()
  })

  // implementation notes review: offline, a reload only lands on the browser's offline page and drops the page's state
  it('rejects without reloading or flagging when the browser is offline', async () => {
    const reload = vi.fn()
    vi.stubGlobal('location', { reload })
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false)
    const failingImport = () => Promise.reject(new Error('chunk failed'))

    await expect(lazyRetry(failingImport)).rejects.toThrow('chunk failed')
    expect(reload).not.toHaveBeenCalled()
    expect(window.sessionStorage.getItem(`retry-lazy-refreshed:${failingImport.toString()}`)).toBeNull()
  })

  it('still resolves a chunk that loads while a reload is pending', async () => {
    const reload = vi.fn()
    vi.stubGlobal('location', { reload })
    const module = { default: () => null }

    lazyRetry(() => Promise.reject(new Error('chunk failed')))
    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1))

    await expect(lazyRetry(() => Promise.resolve(module))).resolves.toBe(module)
    vi.unstubAllGlobals()
  })

  // an opaque origin (page.setContent) throws a SecurityError on the sessionStorage getter itself
  const blockSessionStorage = () => {
    vi.spyOn(window, 'sessionStorage', 'get').mockImplementation(() => {
      throw new DOMException('The operation is insecure.', 'SecurityError')
    })
  }

  it('resolves without sessionStorage (a SecurityError reading it)', async () => {
    blockSessionStorage()
    const module = { default: () => null }
    await expect(lazyRetry(() => Promise.resolve(module))).resolves.toBe(module)
  })

  it('rejects the error, without reloading, when sessionStorage is not available', async () => {
    blockSessionStorage()
    const reload = vi.fn()
    vi.stubGlobal('location', { reload })
    await expect(lazyRetry(() => Promise.reject(new Error('chunk failed')))).rejects.toThrow('chunk failed')
    expect(reload).not.toHaveBeenCalled()
  })

  it('rejects the error, without reloading, when the flag cannot be stored', async () => {
    vi.spyOn(window, 'sessionStorage', 'get').mockImplementation(() => ({
      getItem: () => null,
      setItem: () => {
        throw new DOMException('quota', 'QuotaExceededError')
      }
    }))
    const reload = vi.fn()
    vi.stubGlobal('location', { reload })
    await expect(lazyRetry(() => Promise.reject(new Error('chunk failed')))).rejects.toThrow('chunk failed')
    expect(reload).not.toHaveBeenCalled()
  })

  it('does not share the refresh flag across different chunks', async () => {
    const reload = vi.fn()
    vi.stubGlobal('location', { reload })
    const chunkA = () => Promise.reject(new Error('chunk A failed'))
    const chunkB = () => Promise.resolve({ default: () => null })

    lazyRetry(chunkA)
    await waitFor(() => {
      expect(window.sessionStorage.getItem(`retry-lazy-refreshed:${chunkA.toString()}`)).toBe('true')
    })
    expect(reload).toHaveBeenCalledTimes(1)

    await expect(lazyRetry(chunkB)).resolves.toEqual({ default: expect.any(Function) })
    expect(window.sessionStorage.getItem(`retry-lazy-refreshed:${chunkA.toString()}`)).toBe('true')
    expect(window.sessionStorage.getItem(`retry-lazy-refreshed:${chunkB.toString()}`)).toBe('false')
    vi.unstubAllGlobals()
  })
})
