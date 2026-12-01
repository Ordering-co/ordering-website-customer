import { describe, expect, it } from 'vitest'
import { appDownloadResponse } from '../../../worker/seo.js'

const run = (agent, ids = { apple_id: '123456789', android_id: 'com.example.app' }, config = {}, method = 'GET') => appDownloadResponse({
  request: new Request('https://shop.example.com/app?campaign=table', { method, headers: { 'user-agent': agent } }),
  site: { smart_banner: ids, name: 'Orders & Co' },
  config
})

describe('Worker app download', () => {
  it.each([
    ['iPhone', 'https://apps.apple.com/app/id123456789'],
    ['iPad', 'https://apps.apple.com/app/id123456789'],
    ['Android', 'https://play.google.com/store/apps/details?id=com.example.app']
  ])('redirects %s without caching the device response', async (agent, location) => {
    const result = await run(agent)
    expect(result.status).toBe(302)
    expect(result.headers.get('location')).toBe(location)
    expect(result.headers.get('cache-control')).toBe('no-store')
  })

  it('renders the available badge and QR when the device has no matching store', async () => {
    const result = await run('Android', { apple_id: '123456789' })
    const html = await result.text()
    expect(result.status).toBe(200)
    expect(html).toContain('https://apps.apple.com/app/id123456789')
    expect(html).not.toContain('play.google.com')
    expect(html).toContain('<svg')
    expect(html).toContain('Orders &amp; Co')
    expect(html).toContain('<style>')
    expect(html).toContain('https://shop.example.com/app')
    expect(html).not.toContain('campaign')
  })

  it('uses the project IDs and declines the route without a valid ID', async () => {
    expect((await run('Android', {}, { store_android_id: 'com.project.app' })).headers.get('location')).toContain('com.project.app')
    expect(await run('Desktop', { apple_id: '0', android_id: 'invalid' })).toBeNull()
    expect(await (await run('Desktop', undefined, {}, 'HEAD')).text()).toBe('')
  })
})
