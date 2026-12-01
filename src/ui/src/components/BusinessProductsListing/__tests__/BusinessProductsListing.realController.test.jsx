import React from 'react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, waitFor } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { ENTRY_WRITE_TIMEOUT_MS } from '../../../../../utils/singleStore'

// implementation notes (regression): the pickup gate added to BusinessProductsListing
// must actually gate the REAL controller's business request (not just hide
// it behind a mocked controller). These tests keep the real OrderProvider
// (submodule) and the real BusinessAndProductList controller, and mock only
// the network (the ordering SDK) and the surrounding leaf UI.

vi.mock('~components/hooks/useFreeDeliveryProgress', () => ({
  useFreeDeliveryProgress: () => ({ status: 'none' })
}))
vi.mock('~ui/src/components/ProductForm', () => ({ ProductForm: () => null }))
vi.mock('~ui/src/components/Cart', () => ({ Cart: () => null }))
vi.mock('~ui/src/components/Overlay/overlays', () => ({
  DialogOverlay: ({ open, children }) => (open ? <div data-testid='modal'>{children}</div> : null)
}))
vi.mock('~ui/src/components/RenderProductsLayout', () => ({
  RenderProductsLayout: () => <div data-testid='render-products-layout' />
}))

// the real OrderContext (submodule), never mocked in this file
vi.unmock('~components/contexts/OrderContext')

const mocks = vi.hoisted(() => ({ businessGet: vi.fn(), productGet: vi.fn() }))

// The first renderListing transforms the whole module graph (OrderContext, the listing and its UI): under a loaded CI runner that
// outlasted the 5 s of the first test, whose still-running render then called the spy of the NEXT test ("called 2 times").
// Warming the transform cache here, with its own limit, keeps the cost out of any test.
beforeAll(async () => {
  await import('~components/contexts/OrderContext')
  await import('../index')
}, 60000)

const business = (overrides = {}) => ({ id: 1, slug: 'example_restaurant', categories: [], ...overrides })

const buildOrdering = ({ orderOptionsSave } = {}) => ({
  project: 'demo',
  businesses: (slug) => ({
    categories: () => ({
      products: () => ({
        parameters: () => ({ get: mocks.productGet })
      })
    }),
    select: () => ({
      parameters: (parameters) => ({
        get: () => mocks.businessGet(slug, parameters)
      })
    })
  }),
  setAccessToken: () => ({
    orderOptions: () => ({
      get: vi.fn().mockResolvedValue({ content: { error: false, result: { carts: [] } } }),
      save: orderOptionsSave || vi.fn().mockResolvedValue({ content: { error: false, result: {} }, status: 200 })
    })
  })
})

/**
 * Renders a fresh BusinessProductsListing with the REAL OrderProvider and
 * controller: `isEntryStore` and the pickup-start latch (singleStore.js) are
 * module-level state captured at import, so each scenario needs its own
 * module graph (a fresh "page load").
 */
const renderListing = async ({
  pathname = '/',
  theme,
  slug = 'example_restaurant',
  configs = { order_types_allowed: { value: '1|2|3' }, default_order_type: { value: 'delivery' } },
  businessResult = business(),
  strategyOverrides = {},
  session,
  orderOptionsSave,
  beforeRender,
  listingProps,
  orderProviderProps
} = {}) => {
  window.history.pushState({}, '', pathname)
  vi.resetModules()
  mocks.businessGet.mockReset().mockResolvedValue({ content: { error: false, result: businessResult } })
  mocks.productGet.mockReset().mockResolvedValue({ content: { error: false, result: { id: 2, name: 'Test item' } } })

  // a STABLE tuple: the real OrderProvider's boot effect depends on the whole
  // configState object, so a fresh array/object on every call (as a naive
  // inline mock would return) never lets its dependency array settle and
  // loops setOptionFromLocalStorage forever, clobbering changeType's update
  const configTuple = [{ configs, loading: false }]
  vi.doMock('~components/contexts/ConfigContext', () => ({
    useConfig: () => configTuple
  }))
  const toastTuple = [[], { showToast: vi.fn() }]
  const toastActions = { showToast: vi.fn() }
  vi.doMock('~components/contexts/ToastContext', () => ({
    ToastType: { Error: 'error', Success: 'success', Info: 'info' },
    useToast: () => toastTuple,
    useToastActions: () => toastActions
  }))
  if (session) {
    const sessionTuple = [session, { login: vi.fn(), logout: vi.fn() }]
    vi.doMock('~components/contexts/SessionContext', () => ({ useSession: () => sessionTuple }))
  }

  const ordering = buildOrdering({ orderOptionsSave })
  const apiTuple = [ordering, { setOrdering: vi.fn(), setLanguage: vi.fn() }]
  vi.doMock('~components/contexts/ApiContext', () => ({
    useApi: () => apiTuple
  }))

  const { OrderProvider, useOrder } = await import('~components/contexts/OrderContext')
  const { BusinessProductsListing } = await import('../index')
  const singleStoreModule = await import('../../../../../utils/singleStore')

  await beforeRender?.(singleStoreModule)

  let orderActions
  let orderState
  const OrderProbe = () => {
    ;[orderState, orderActions] = useOrder()
    return null
  }

  const strategy = {
    getItem: vi.fn().mockResolvedValue(null),
    setItem: vi.fn().mockResolvedValue(undefined),
    removeItem: vi.fn(),
    ...strategyOverrides
  }

  const view = renderWithProviders(
    <OrderProvider strategy={strategy} {...orderProviderProps}>
      <OrderProbe />
      <BusinessProductsListing
        slug={slug}
        ordering={ordering}
        businessProps={['id', 'slug', 'categories', 'pickup']}
        notLoadProducts
        {...listingProps}
      />
    </OrderProvider>,
    { theme, initialEntries: [pathname] }
  )

  return {
    ...view,
    getOrderState: () => orderState,
    getOrderActions: () => orderActions,
    singleStoreModule
  }
}

it('makes recovery available when a deep-linked shop is removed during a menu reload', async () => {
  const view = await renderListing({
    pathname: '/store/example_restaurant?category=1&product=2',
    listingProps: { categoryId: 1, productId: 2 }
  })
  await waitFor(() => expect(mocks.productGet).toHaveBeenCalled())
  await view.findByRole('dialog')
  const productRequests = mocks.productGet.mock.calls.length

  mocks.businessGet.mockResolvedValue({ content: { error: false, result: null } })
  await act(async () => view.getOrderActions().changeMoment(new Date('2026-11-20T14:30:00Z')))
  const exit = await view.findByRole('link', { name: 'Choose an address' })
  expect(view.queryByRole('dialog')).not.toBeInTheDocument()
  expect(mocks.productGet).toHaveBeenCalledTimes(productRequests)
  fireEvent.click(exit)
  expect(view.queryByRole('dialog')).not.toBeInTheDocument()
})

describe('BusinessProductsListing with the real controller ', () => {
  it('a single-store site: exactly one business request, with type 2 — not called at all while the gate is pending', async () => {
    const theme = themeWithValues((values) => { values.site = { ...values.site, mode: 'single_store', business_slug: 'example_restaurant' }; return values })
    const { getOrderState, getOrderActions } = await renderListing({ pathname: '/store/example_restaurant', theme })

    // isExternalLoading actually prevents the request: nothing fired yet
    expect(mocks.businessGet).not.toHaveBeenCalled()

    await waitFor(() => expect(mocks.businessGet).toHaveBeenCalledTimes(1))
    expect(mocks.businessGet).toHaveBeenCalledWith('example_restaurant', expect.objectContaining({ type: 2 }))
    await waitFor(() => expect(getOrderState()?.options?.type).toBe(2))

    // the real provider exposes the functions the gate and the UI need
    expect(typeof getOrderActions()?.changeType).toBe('function')
    expect(typeof getOrderActions()?.setPickupWithoutAddress).toBe('function')
  })

  it('a non-entry marketplace store: one request with the initial type, no forced pickup', async () => {
    const { getOrderState } = await renderListing({
      pathname: '/',
      slug: 'example_restaurant',
      theme: themeWithValues()
    })

    await waitFor(() => expect(mocks.businessGet).toHaveBeenCalledTimes(1))
    expect(mocks.businessGet).toHaveBeenCalledWith('example_restaurant', expect.objectContaining({ type: 1 }))
    expect(getOrderState()?.options?.type).toBe(1)
  })

  it('latch already taken this page load: no gate, no extra request, type untouched', async () => {
    const theme = themeWithValues((values) => { values.site = { ...values.site, mode: 'single_store', business_slug: 'example_restaurant' }; return values })
    const { getOrderState } = await renderListing({
      pathname: '/store/example_restaurant',
      theme,
      beforeRender: async ({ takeStorePickupStart }) => { takeStorePickupStart() }
    })

    await waitFor(() => expect(mocks.businessGet).toHaveBeenCalledTimes(1))
    expect(mocks.businessGet).toHaveBeenCalledWith('example_restaurant', expect.objectContaining({ type: 1 }))
    // never forced: stays at the initial (delivery) type
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(getOrderState()?.options?.type).toBe(1)
  })

  it('another decider (e.g. App.js\'s boot gate) already took the latch and recorded a forced-from type: waits for it to land, no extra fetch meanwhile, exactly one request once it does', async () => {
    const theme = themeWithValues((values) => { values.site = { ...values.site, mode: 'single_store', business_slug: 'example_restaurant' }; return values })
    const { getOrderActions } = await renderListing({
      pathname: '/store/example_restaurant',
      theme,
      beforeRender: async ({ takeStorePickupStart, setStorePickupForcedFrom }) => {
        takeStorePickupStart()
        setStorePickupForcedFrom(1, undefined, 2)
      }
    })

    // the other decider's own changeType(2) hasn't landed yet: held, same as pending
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(mocks.businessGet).not.toHaveBeenCalled()

    await act(async () => { await getOrderActions().changeType(2) })

    await waitFor(() => expect(mocks.businessGet).toHaveBeenCalledTimes(1))
    expect(mocks.businessGet).toHaveBeenCalledWith('example_restaurant', expect.objectContaining({ type: 2 }))
  })

  it('business.pickup === false: forces pickup optimistically, then restores the previous type once known (one extra request)', async () => {
    const theme = themeWithValues((values) => { values.site = { ...values.site, mode: 'single_store', business_slug: 'example_restaurant' }; return values })
    const { getOrderState } = await renderListing({
      pathname: '/store/example_restaurant',
      theme,
      businessResult: business({ pickup: false })
    })

    await waitFor(() => expect(mocks.businessGet).toHaveBeenCalledTimes(2))
    expect(mocks.businessGet.mock.calls[0][1]).toEqual(expect.objectContaining({ type: 2 }))
    expect(mocks.businessGet.mock.calls[1][1]).toEqual(expect.objectContaining({ type: 1 }))
    await waitFor(() => expect(getOrderState()?.options?.type).toBe(1))
  })

  it('business.pickup === false: the order moves to the type the business gives, not back to the one the page had ', async () => {
    const theme = themeWithValues((values) => { values.site = { ...values.site, mode: 'single_store', business_slug: 'example_restaurant' }; return values })
    const { getOrderState } = await renderListing({
      pathname: '/store/example_restaurant',
      theme,
      // the project starts in eat in (3); pickup is the entry type and the store does not offer it: delivery is the next allowed one
      configs: { order_types_allowed: { value: '1|2|3' }, default_order_type: { value: 'eatin' } },
      businessResult: business({ pickup: false })
    })

    await waitFor(() => expect(mocks.businessGet).toHaveBeenCalledTimes(2))
    expect(mocks.businessGet.mock.calls[0][1]).toEqual(expect.objectContaining({ type: 2 }))
    expect(mocks.businessGet.mock.calls[1][1]).toEqual(expect.objectContaining({ type: 1 }))
    await waitFor(() => expect(getOrderState()?.options?.type).toBe(1))
  })

  it('business.pickup === false and no other type to give: back to the type the page had', async () => {
    const theme = themeWithValues((values) => { values.site = { ...values.site, mode: 'single_store', business_slug: 'example_restaurant' }; return values })
    const { getOrderState } = await renderListing({
      pathname: '/store/example_restaurant',
      theme,
      configs: { order_types_allowed: { value: '2' }, default_order_type: { value: 'pickup' } },
      businessResult: business({ pickup: false })
    })

    // the page already was in pickup: nothing was forced, nothing to move
    await waitFor(() => expect(mocks.businessGet).toHaveBeenCalledTimes(1))
    expect(mocks.businessGet).toHaveBeenCalledWith('example_restaurant', expect.objectContaining({ type: 2 }))
    expect(getOrderState()?.options?.type).toBe(2)
  })

  it('a forced-from record left by a different store (a fast client nav before it loaded) never restores this store\'s type', async () => {
    // not single-store/entry for 'other-business': only the plain UI revert
    // effect is exercised, with a record some earlier, different store left
    const { getOrderState, singleStoreModule } = await renderListing({
      pathname: '/',
      slug: 'other-business',
      theme: themeWithValues(),
      businessResult: business({ slug: 'other-business', pickup: false }),
      beforeRender: async ({ setStorePickupForcedFrom }) => { setStorePickupForcedFrom(1, 'example_restaurant', 2) }
    })

    await waitFor(() => expect(mocks.businessGet).toHaveBeenCalledTimes(1))
    // never touched: the record wasn't for this store, so no revert ran
    expect(getOrderState()?.options?.type).toBe(1)
    // left in place for whoever it actually belongs to
    expect(singleStoreModule.storePickupForcedFromRecorded()).toBe(true)
    expect(singleStoreModule.takeStorePickupForcedFrom()).toEqual({ type: 1, slug: 'example_restaurant', target: 2 })
  })

  it('project config resolves without order_types_allowed: opens immediately, one request, never hangs', async () => {
    const theme = themeWithValues((values) => { values.site = { ...values.site, mode: 'single_store', business_slug: 'example_restaurant' }; return values })
    await renderListing({
      pathname: '/store/example_restaurant',
      theme,
      configs: { default_order_type: { value: 'delivery' } }
    })

    await waitFor(() => expect(mocks.businessGet).toHaveBeenCalledTimes(1))
    expect(mocks.businessGet).toHaveBeenCalledWith('example_restaurant', expect.objectContaining({ type: 1 }))
  })

  it('changeType rejecting never hangs the gate: one request still fires', async () => {
    const theme = themeWithValues((values) => { values.site = { ...values.site, mode: 'single_store', business_slug: 'example_restaurant' }; return values })
    await renderListing({
      pathname: '/store/example_restaurant',
      theme,
      strategyOverrides: { setItem: vi.fn().mockRejectedValue(new Error('storage full')) }
    })

    await waitFor(() => expect(mocks.businessGet).toHaveBeenCalledTimes(1))
    // changeType rejected before the type changed: the held request still
    // releases, with whatever type the order already had
    expect(mocks.businessGet).toHaveBeenCalledWith('example_restaurant', expect.objectContaining({ type: 1 }))
  })

  it('changeType(2) resolves but the type never actually lands (e.g. the API silently reverts it for a logged-in guest): settles, gives up, exactly one request fires (not stuck)', async () => {
    const theme = themeWithValues((values) => { values.site = { ...values.site, mode: 'single_store', business_slug: 'example_restaurant' }; return values })
    // the server answers OK but keeps the order at type 1: changeType(2)
    // still resolves, yet orderState.options.type never reaches 2
    const orderOptionsSave = vi.fn().mockResolvedValue({ content: { error: false, result: { type: 1 } }, status: 200 })
    const { getOrderState } = await renderListing({
      pathname: '/store/example_restaurant',
      theme,
      session: { auth: true, loading: false, user: { id: 1 }, token: 'test-token' },
      orderOptionsSave
    })

    await waitFor(() => expect(orderOptionsSave).toHaveBeenCalled())
    await waitFor(() => expect(mocks.businessGet).toHaveBeenCalledTimes(1))
    expect(mocks.businessGet).toHaveBeenCalledWith('example_restaurant', expect.objectContaining({ type: 1 }))
    expect(getOrderState()?.options?.type).toBe(1)
  })

  it('a changeType(2) that never settles at all is released by the 4s fallback timeout: exactly one request still fires', async () => {
    vi.useFakeTimers()
    try {
      const theme = themeWithValues((values) => { values.site = { ...values.site, mode: 'single_store', business_slug: 'example_restaurant' }; return values })
      await renderListing({
        pathname: '/store/example_restaurant',
        theme,
        strategyOverrides: { setItem: () => new Promise(() => {}) } // never resolves nor rejects
      })

      // flushes the boot chain (real promise microtasks) up to the point
      // where the gate calls changeType(2) and registers its own fallback
      // timer, before fake-advancing virtual time past it
      await act(async () => {})
      await act(async () => { await vi.advanceTimersByTimeAsync(4000) })

      expect(mocks.businessGet).toHaveBeenCalledTimes(1)
      expect(mocks.businessGet).toHaveBeenCalledWith('example_restaurant', expect.objectContaining({ type: 1 }))
    } finally {
      vi.useRealTimers()
    }
  })
})

// an authenticated session saves the entry type, and that write
// holds the order's `loading` (and with it the business request). One that never
// answers is released by the entry timeout.
describe('a write of the entry type that never answers ', () => {
  const session = { auth: true, loading: false, user: { id: 1 }, token: 'test-token' }
  const oneStore = () => themeWithValues((values) => { values.site = { ...values.site, mode: 'single_store', business_slug: 'example_restaurant' }; return values })

  afterEach(() => { vi.useRealTimers() })

  const run = async (orderProviderProps) => {
    vi.useFakeTimers()
    const orderOptionsSave = vi.fn(() => new Promise(() => {}))
    const view = await renderListing({
      pathname: '/store/example_restaurant',
      theme: oneStore(),
      session,
      orderOptionsSave,
      orderProviderProps
    })
    await act(async () => {})
    expect(orderOptionsSave).toHaveBeenCalledTimes(1)
    expect(mocks.businessGet).not.toHaveBeenCalled()
    await act(async () => { await vi.advanceTimersByTimeAsync(ENTRY_WRITE_TIMEOUT_MS - 1) })
    expect(mocks.businessGet).not.toHaveBeenCalled()
    await act(async () => { await vi.advanceTimersByTimeAsync(1) })
    return view
  }

  it('with the provider\'s write timeout the menu loads once the timeout runs out, in the entry type', async () => {
    const view = await run({ orderOptionsWriteTimeout: ENTRY_WRITE_TIMEOUT_MS, ignoreStaleTypeResponses: true })
    await act(async () => {})
    expect(mocks.businessGet).toHaveBeenCalledTimes(1)
    expect(mocks.businessGet).toHaveBeenCalledWith('example_restaurant', expect.objectContaining({ type: 2 }))
    expect(view.getOrderState().loading).toBe(false)
    expect(view.getOrderState().options.type).toBe(2)
  })

  it('without it the order keeps loading, and the menu waits for it, as before', async () => {
    const view = await run()
    await act(async () => { await vi.advanceTimersByTimeAsync(ENTRY_WRITE_TIMEOUT_MS * 5) })
    expect(view.getOrderState().loading).toBe(true)
    expect(mocks.businessGet).not.toHaveBeenCalled()
  })
})

// the page the worker serves (`window.__FIRST_LOAD__` and
// `window.__CONFIG__`) used to fix pickup on every page. With
// `disableWorkerPickup` (what ConsentOrderingProvider passes) the home starts
// in the project's `default_order_type`, and a store opened directly in
// `store_entry_order_type` (pickup when the project has no setting yet).
describe('the type a page starts in, with the real OrderProvider and the worker\'s globals ', () => {
  const oneStore = () => themeWithValues((values) => { values.site = { ...values.site, mode: 'single_store', business_slug: 'example_restaurant' }; return values })
  const configsWith = (extra = {}) => ({
    order_types_allowed: { value: '1|2|3' },
    default_order_type: { value: 'delivery' },
    ...extra
  })
  const workerPage = () => {
    window.__FIRST_LOAD__ = {}
    window.__CONFIG__ = { project: 'demo' }
  }
  afterEach(() => {
    delete window.__FIRST_LOAD__
    delete window.__CONFIG__
    window.history.pushState({}, '', '/')
  })

  it('the worker\'s page without the flag: fixes pickup on the home (the old behavior, what the flag turns off)', async () => {
    workerPage()
    const { getOrderState } = await renderListing({ pathname: '/', theme: themeWithValues(), configs: configsWith() })
    await waitFor(() => expect(mocks.businessGet).toHaveBeenCalledTimes(1))
    expect(getOrderState()?.options?.type).toBe(2)
  })

  it('home and normal navigation: default_order_type, nothing forced', async () => {
    workerPage()
    const { getOrderState } = await renderListing({
      pathname: '/',
      theme: themeWithValues(),
      configs: configsWith(),
      orderProviderProps: { disableWorkerPickup: true }
    })
    await waitFor(() => expect(mocks.businessGet).toHaveBeenCalledTimes(1))
    expect(mocks.businessGet).toHaveBeenCalledWith('example_restaurant', expect.objectContaining({ type: 1 }))
    expect(getOrderState()?.options?.type).toBe(1)
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(getOrderState()?.options?.type).toBe(1)
  })

  it('home with another default_order_type: that one', async () => {
    workerPage()
    const { getOrderState } = await renderListing({
      pathname: '/',
      theme: themeWithValues(),
      configs: configsWith({ default_order_type: { value: 'eatin' } }),
      orderProviderProps: { disableWorkerPickup: true }
    })
    await waitFor(() => expect(mocks.businessGet).toHaveBeenCalledTimes(1))
    expect(getOrderState()?.options?.type).toBe(3)
  })

  it.each([
    ['a store opened directly', '/store/example_restaurant', () => themeWithValues()],
    ['a One store site', '/store/example_restaurant', oneStore]
  ])('%s, project without the setting: pickup, as before the setting existed', async (label, pathname, makeTheme) => {
    workerPage()
    const { getOrderState } = await renderListing({
      pathname,
      theme: makeTheme(),
      configs: configsWith(),
      orderProviderProps: { disableWorkerPickup: true }
    })
    await waitFor(() => expect(mocks.businessGet).toHaveBeenCalledTimes(1))
    expect(mocks.businessGet).toHaveBeenCalledWith('example_restaurant', expect.objectContaining({ type: 2 }))
    await waitFor(() => expect(getOrderState()?.options?.type).toBe(2))
  })

  it.each([
    ['a store opened directly', '/store/example_restaurant', () => themeWithValues()],
    ['a One store site', '/store/example_restaurant', oneStore]
  ])('%s, store_entry_order_type in delivery: delivery, one request, no pickup in between', async (label, pathname, makeTheme) => {
    workerPage()
    const { getOrderState } = await renderListing({
      pathname,
      theme: makeTheme(),
      configs: configsWith({ store_entry_order_type: { key: 'store_entry_order_type', value: 'delivery' } }),
      orderProviderProps: { disableWorkerPickup: true }
    })
    await waitFor(() => expect(mocks.businessGet).toHaveBeenCalledTimes(1))
    expect(mocks.businessGet).toHaveBeenCalledWith('example_restaurant', expect.objectContaining({ type: 1 }))
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(getOrderState()?.options?.type).toBe(1)
    expect(mocks.businessGet).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['a store opened directly', '/store/example_restaurant', () => themeWithValues()],
    ['a One store site', '/store/example_restaurant', oneStore]
  ])('%s, already in pickup (default_order_type) when App.js decides, store without pickup: ends in delivery and no gate hangs', async (label, pathname, makeTheme) => {
    workerPage()
    const { getOrderState } = await renderListing({
      pathname,
      theme: makeTheme(),
      configs: configsWith({ order_types_allowed: { value: '1|2' }, default_order_type: { value: 'pickup' } }),
      businessResult: business({ pickup: false }),
      orderProviderProps: { disableWorkerPickup: true },
      // App.js's boot gate: the order is already in the entry type (pickup), the business is
      // not known yet: it takes the latch and records type == target
      beforeRender: async ({ bootStoreEntryStart }) => {
        expect(bootStoreEntryStart({
          singleStore: true,
          entry: false,
          configs: configsWith({ order_types_allowed: { value: '1|2' }, default_order_type: { value: 'pickup' } }),
          configTypes: [1, 2],
          options: { type: 2 },
          carts: {},
          slug: 'example_restaurant'
        })).toEqual({ action: 'already' })
      }
    })
    // the gate released (nothing is landing), the business loaded with pickup, then moved off it
    await waitFor(() => expect(mocks.businessGet).toHaveBeenCalled())
    expect(mocks.businessGet.mock.calls[0][1]).toEqual(expect.objectContaining({ type: 2 }))
    await waitFor(() => expect(getOrderState()?.options?.type).toBe(1))
  })

  it('a store_entry_order_type the project does not allow: the next allowed type, never the disallowed one', async () => {
    workerPage()
    const { getOrderState } = await renderListing({
      pathname: '/store/example_restaurant',
      theme: themeWithValues(),
      configs: configsWith({
        order_types_allowed: { value: '3|1' },
        store_entry_order_type: { key: 'store_entry_order_type', value: 'curbside' }
      }),
      orderProviderProps: { disableWorkerPickup: true }
    })
    await waitFor(() => expect(mocks.businessGet).toHaveBeenCalledTimes(1))
    expect(mocks.businessGet).toHaveBeenCalledWith('example_restaurant', expect.objectContaining({ type: 3 }))
    await waitFor(() => expect(getOrderState()?.options?.type).toBe(3))
  })
})
