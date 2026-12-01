import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Ordering } from '~components/sdk/lib/index'

// the SDK's XHR never settled a request that got no answer, so every screen waiting on a GET
// stayed in its skeleton for good. A GET now fails after GET_TIMEOUT_MS (30 s), a write keeps no limit,
// and a call can set its own `timeout` (0: no limit).

let xhrs

class FakeXhr {
  constructor () {
    this.timeout = 0
    this.headers = {}
    xhrs.push(this)
  }

  open (method, url) { this.method = method; this.url = url }
  setRequestHeader (key, value) { this.headers[key] = value }
  send () {}
  abort () {}
}

const request = (method, options = {}) => {
  const ordering = new Ordering({ url: 'https://api.test', project: 'demo' })
  const promise = ordering.makeRequest(method, 'https://api.test/v400/en/demo/business/x', null, { params: {}, headers: {}, json: true, ...options })
  return { promise, xhr: xhrs[xhrs.length - 1] }
}

describe('SDK request timeout ', () => {
  const RealXhr = window.XMLHttpRequest

  beforeEach(() => {
    xhrs = []
    window.XMLHttpRequest = FakeXhr
  })
  afterEach(() => {
    window.XMLHttpRequest = RealXhr
    vi.restoreAllMocks()
  })

  it('a GET that gets no answer rejects instead of waiting forever', async () => {
    const { promise, xhr } = request('GET')
    expect(xhr.timeout).toBe(30000)
    xhr.ontimeout()
    await expect(promise).rejects.toThrow('Request timed out')
  })

  it('a write (POST) has no limit: it may have reached the server', () => {
    const { xhr } = request('POST')
    expect(xhr.timeout).toBe(0)
    expect(xhr.ontimeout).toBeUndefined()
  })

  it('a call can set its own limit, or none', () => {
    expect(request('GET', { timeout: 5000 }).xhr.timeout).toBe(5000)
    expect(request('GET', { timeout: 0 }).xhr.timeout).toBe(0)
    expect(request('PUT', { timeout: 8000 }).xhr.timeout).toBe(8000)
  })
})
