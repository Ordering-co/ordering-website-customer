import { expect, test } from '../lib/fixtures.js'

// after the computer slept, the store page stayed on "We couldn't load this store" until Retry was pressed
// (one GET then loaded it). Sleep takes the browser offline and back: the routes were unmounted while offline
// (`{onlineStatus && routes}`), so the store mounted again on `online` and asked for itself once; that GET died
// because the network was not ready yet, and nothing asked again. Now the routes stay mounted (hidden) while offline,
// and a store that failed at the transport asks again by itself, with a growing wait, while the tab is visible.
const STORE = '/store/synthetic-market?lat=30.2672&lng=-97.7431&order_type=2'
const CLOSED_STORE = '/store/fixture-bakery?lat=30.2672&lng=-97.7431&order_type=2'
const ERROR = "We couldn't load this store"

const menu = (page) => page.locator("[data-doc-section='business-menu'][data-doc-state]")

// The next `times` GETs of the store die at the transport, like the first request after waking.
const failStoreGets = async (page, slug, times) => {
  const failed = []
  await page.route(
    (url) => url.pathname.endsWith(`/business/${slug}`),
    async (route) => {
      if (route.request().method() !== 'GET' || failed.length >= times) return route.fallback()
      failed.push(route.request().url())
      await route.abort('internetdisconnected')
    }
  )
  return failed
}

const storeGets = (app, slug) => app.requestLog.matched.filter((request) => request.method === 'GET' && request.url.includes(`/business/${slug}`)).length

test.describe('1816 · the store recovers by itself after the network drops', () => {
  test('a store that is on screen survives going offline and back: it is not asked again', async ({ app, page }) => {
    await app.open('business-menu', STORE)
    await expect(menu(page)).toHaveAttribute('data-doc-state', 'results', { timeout: 30_000 })
    const before = storeGets(app, 'synthetic-market')
    // what the first GET after waking would do, were the page to ask
    await failStoreGets(page, 'synthetic-market', 1)

    await page.context().setOffline(true)
    await expect(page.locator("[data-doc-section='global-offline']")).toHaveAttribute('data-doc-state', 'offline')
    await page.context().setOffline(false)

    await expect(page.locator("[data-doc-section='global-offline']")).toHaveAttribute('data-doc-state', 'online')
    await expect(menu(page)).toHaveAttribute('data-doc-state', 'results')
    await expect(page.getByText(ERROR)).toHaveCount(0)
    expect(storeGets(app, 'synthetic-market'), 'the store was mounted (and asked for) again').toBe(before)
  })

  test('a store whose first GET dies at the transport loads by itself, without Retry', async ({ app, page }) => {
    let failed = []
    await app.open('business-menu', STORE, { beforeGoto: async () => { failed = await failStoreGets(page, 'synthetic-market', 2) } })
    // two failures: the first retry fails too (the network is still waking up), the next one gets the store
    await expect(menu(page)).toHaveAttribute('data-doc-state', 'results', { timeout: 30_000 })
    expect(failed.length).toBe(2)
    await expect(page.getByText(ERROR)).toHaveCount(0)
  })

  test('a closed store (ASAP) whose second GET dies loads by itself', async ({ app, page }) => {
    // a closed store is asked twice (the second with ignore_menu_schedule): the second is the one that fails
    const asked = []
    const failSecond = (page) => page.route(
      (url) => url.pathname.endsWith('/business/fixture-bakery'),
      async (route) => {
        if (route.request().method() !== 'GET') return route.fallback()
        asked.push(new URL(route.request().url()).searchParams.get('ignore_menu_schedule'))
        if (asked.length === 2) return route.abort('internetdisconnected')
        return route.fallback()
      }
    )
    await app.open('business-menu', CLOSED_STORE, { beforeGoto: failSecond })
    await expect(menu(page)).toHaveAttribute('data-doc-state', 'results', { timeout: 30_000 })
    expect(asked[1], 'the failed GET was not the closed store\'s second one').toBe('1')
    await expect(page.getByText(ERROR)).toHaveCount(0)
  })
})
