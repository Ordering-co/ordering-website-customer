import React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { ENTRY_WRITE_TIMEOUT_MS } from '../../../../../utils/singleStore'

// Pickup without an address : a "One store" site, or landing
// directly on a store page, starts the order in pickup without forcing an
// address. Other stores of a marketplace keep the settings rule. The type it
// starts in is the project's `store_entry_order_type` , pickup
// when the project has no setting yet.

vi.mock('~components/hooks/useFreeDeliveryProgress', () => ({
  useFreeDeliveryProgress: () => ({ status: 'none' })
}))
vi.mock('~ui/src/components/ProductForm', () => ({
  ProductForm: () => <div data-testid='product-form' />
}))
vi.mock('~ui/src/components/Cart', () => ({
  Cart: () => <div data-testid='cart' />
}))
vi.mock('~ui/src/components/Overlay/overlays', () => ({
  DialogOverlay: ({ open, children }) => (open ? <div data-testid='modal'>{children}</div> : null)
}))

// open by default: these tests aren't about the closed-store schedule flow
const business = (overrides = {}) => ({ id: 1, name: 'Demo Store', slug: 'demo-store', open: true, ...overrides })

/**
 * Renders a fresh BusinessProductsListing with the given entry pathname,
 * business and project config: `isEntryStore` and the pickup-start latch
 * (singleStore.js) are module-level state captured at import, so each
 * scenario needs its own module graph (a fresh "page load").
 */
const renderListing = async ({
  pathname = '/',
  businessOverrides = {},
  configs = { order_types_allowed: { value: '1|2|3' } },
  orderOptions = { type: 1 },
  carts = {},
  pickupWithoutAddress = false,
  orderLoading = false,
  auth = false,
  quickAddProduct = null,
  changeTypeImpl,
  beforeRender,
  theme
} = {}) => {
  window.history.pushState({}, '', pathname)
  vi.resetModules()

  // what the real controller was last given (its `isExternalLoading` is the gate's)
  const controllerProps = {}
  const spies = {
    changeType: vi.fn(changeTypeImpl),
    setPickupWithoutAddress: vi.fn(),
    addProduct: vi.fn().mockResolvedValue(true),
    updateProduct: vi.fn().mockResolvedValue(true),
    setAlert: vi.fn()
  }
  const events = { emit: vi.fn(), on: vi.fn(), off: vi.fn() }

  vi.doMock('~components/contexts/ConfigContext', () => ({
    useConfig: () => [{ configs }]
  }))
  vi.doMock('~components/contexts/OrderContext', () => ({
    useOrder: () => [{ carts, options: orderOptions, pickupWithoutAddress, loading: typeof orderLoading === 'function' ? orderLoading() : orderLoading }, spies]
  }))
  vi.doMock('~components/contexts/SessionContext', () => ({
    useSession: () => [{ auth, user: {} }, { login: vi.fn() }]
  }))
  vi.doMock('~components/contexts/EventContext', () => ({
    useEvent: () => [events]
  }))
  vi.doMock('~ui/src/components/RenderProductsLayout', () => ({
    RenderProductsLayout: ({ onProductClick }) => (
      <div data-testid='render-products-layout'>
        {quickAddProduct && (
          <button type='button' data-testid='quick-add' onClick={() => onProductClick(quickAddProduct)}>
            Quick add
          </button>
        )}
      </div>
    )
  }))
  vi.doMock('~components/components/BusinessAndProductList', () => ({
    BusinessAndProductList: ({ UIComponent, ...rest }) => Object.assign(controllerProps, rest) && (
      <UIComponent
        businessState={{ business: business(businessOverrides), loading: false, error: null }}
        categoryState={{ products: [], loading: false }}
        categorySelected={{ id: 1, name: 'Menu' }}
        productModal={{ open: false }}
        updateProductModal={vi.fn()}
        onProductRedirect={vi.fn()}
        handleChangeSearch={vi.fn()}
        errors={[]}
        notFound={false}
        {...rest}
      />
    )
  }))

  const { BusinessProductsListing } = await import('../index')
  await beforeRender?.(await import('../../../../../utils/singleStore'))
  renderWithProviders(<BusinessProductsListing />, { theme })
  return { ...spies, events, controllerProps }
}

describe('BusinessProductsListing: pickup without an address ', () => {
  afterEach(() => { window.history.pushState({}, '', '/') })

  it('a One store site starts in pickup without an address', async () => {
    const theme = themeWithValues((values) => { values.site = { ...values.site, mode: 'single_store', business_slug: 'demo-store' }; return values })
    const { setPickupWithoutAddress, changeType } = await renderListing({ pathname: '/', theme })

    expect(setPickupWithoutAddress).toHaveBeenCalledWith(true)
    expect(changeType).toHaveBeenCalledWith(2)
  })

  it('waits for the order options and the project config before deciding', async () => {
    const loading = await renderListing({ pathname: '/store/demo-store', orderLoading: true, theme: themeWithValues() })
    expect(loading.setPickupWithoutAddress).not.toHaveBeenCalled()
    expect(loading.changeType).not.toHaveBeenCalled()

    const noConfig = await renderListing({ pathname: '/store/demo-store', configs: {}, theme: themeWithValues() })
    expect(noConfig.setPickupWithoutAddress).not.toHaveBeenCalled()
    expect(noConfig.changeType).not.toHaveBeenCalled()
  })

  it('landing directly on the store page starts it in pickup too', async () => {
    const { setPickupWithoutAddress, changeType } = await renderListing({
      pathname: '/store/demo-store',
      theme: themeWithValues()
    })

    expect(setPickupWithoutAddress).toHaveBeenCalledWith(true)
    expect(changeType).toHaveBeenCalledWith(2)
  })

  it('navigating from the marketplace home to a store keeps the settings rule', async () => {
    const { setPickupWithoutAddress, changeType } = await renderListing({
      pathname: '/',
      theme: themeWithValues()
    })

    expect(setPickupWithoutAddress).toHaveBeenCalledWith(false)
    expect(changeType).not.toHaveBeenCalled()
  })

  it('entering by a different store, then visiting this one, keeps the settings rule', async () => {
    const { setPickupWithoutAddress, changeType } = await renderListing({
      pathname: '/store/other-store',
      businessOverrides: { slug: 'demo-store' },
      theme: themeWithValues()
    })

    expect(setPickupWithoutAddress).toHaveBeenCalledWith(false)
    expect(changeType).not.toHaveBeenCalled()
  })

  it('a project without pickup allowed never forces it, even on a One store site', async () => {
    const theme = themeWithValues((values) => { values.site = { ...values.site, mode: 'single_store', business_slug: 'demo-store' }; return values })
    const { setPickupWithoutAddress, changeType } = await renderListing({
      pathname: '/',
      theme,
      configs: { order_types_allowed: { value: '1|3' } }
    })

    expect(setPickupWithoutAddress).toHaveBeenCalledWith(false)
    expect(changeType).not.toHaveBeenCalled()
  })

  it('already in pickup: setPickupWithoutAddress still runs, changeType does not', async () => {
    const theme = themeWithValues((values) => { values.site = { ...values.site, mode: 'single_store', business_slug: 'demo-store' }; return values })
    const { setPickupWithoutAddress, changeType } = await renderListing({
      pathname: '/',
      theme,
      orderOptions: { type: 2 }
    })

    expect(setPickupWithoutAddress).toHaveBeenCalledWith(true)
    expect(changeType).not.toHaveBeenCalled()
  })

  it('an explicit business.pickup === false disables it even for a One store site', async () => {
    const theme = themeWithValues((values) => { values.site = { ...values.site, mode: 'single_store', business_slug: 'demo-store' }; return values })
    const { setPickupWithoutAddress, changeType } = await renderListing({
      pathname: '/',
      theme,
      businessOverrides: { pickup: false }
    })

    expect(setPickupWithoutAddress).toHaveBeenCalledWith(false)
    // this mock renders the business already loaded from the very first
    // commit, so the entry type is decided knowing it : pickup is
    // not offered, so the next allowed type (delivery, where the order already
    // is) rules and pickup is never forced, not even optimistically as the
    // gate does when it decides before the business loads
    // (BusinessProductsListing.realController.test.jsx covers that one)
    expect(changeType).not.toHaveBeenCalled()
  })

  it('quick-adds a pickup product without requiring an order address', async () => {
    const theme = themeWithValues((values) => { values.site = { ...values.site, mode: 'single_store', business_slug: 'demo-store' }; return values })
    const { events, addProduct } = await renderListing({
      pathname: '/',
      theme,
      auth: true,
      orderOptions: { type: 2 },
      pickupWithoutAddress: true,
      configs: {
        order_types_allowed: { value: '1|2|3' },
        add_product_with_one_click: { value: '1' },
        unaddressed_order_types_allowed: { value: '' }
      },
      quickAddProduct: { id: 99, extras: [], inventoried: false, minimum_per_order: 1 }
    })

    await act(async () => { fireEvent.click(screen.getByTestId('quick-add')) })

    expect(events.emit).not.toHaveBeenCalledWith('require_order_address', expect.anything())
    expect(addProduct).toHaveBeenCalled()
  })
})

// the entry type is the project's store_entry_order_type; the home
// and the normal navigation keep default_order_type (nothing forced here).
describe('BusinessProductsListing: the type a store is entered in ', () => {
  afterEach(() => { window.history.pushState({}, '', '/') })

  const oneStore = () => themeWithValues((values) => { values.site = { ...values.site, mode: 'single_store', business_slug: 'demo-store' }; return values })
  const setting = (value, types = '1|2|3') => ({
    order_types_allowed: { value: types },
    store_entry_order_type: { key: 'store_entry_order_type', value }
  })
  const where = [
    ['a One store site', () => ({ pathname: '/', theme: oneStore() })],
    ['a store opened directly', () => ({ pathname: '/store/demo-store', theme: themeWithValues() })]
  ]

  it.each(where)('%s, setting in delivery, order in pickup: moves to delivery, which needs the address', async (label, entry) => {
    const { setPickupWithoutAddress, changeType } = await renderListing({ ...entry(), configs: setting('delivery'), orderOptions: { type: 2 } })
    expect(changeType).toHaveBeenCalledWith(1)
    // pickup stays addressless here : the customer may switch back to it
    expect(setPickupWithoutAddress).toHaveBeenCalledWith(true)
  })

  it.each(where)('%s, setting in delivery, order already in delivery: nothing to change', async (label, entry) => {
    const { setPickupWithoutAddress, changeType } = await renderListing({ ...entry(), configs: setting('delivery'), orderOptions: { type: 1 } })
    expect(changeType).not.toHaveBeenCalled()
    // entered in delivery, but pickup is allowed and offered: switching to it asks for no address
    expect(setPickupWithoutAddress).toHaveBeenCalledWith(true)
    expect(setPickupWithoutAddress).not.toHaveBeenCalledWith(false)
  })

  it.each(where)('%s, setting in delivery, pickup not allowed by the project or not offered by the store: pickup needs the address', async (label, entry) => {
    const notAllowed = await renderListing({ ...entry(), configs: setting('delivery', '1|3'), orderOptions: { type: 1 } })
    expect(notAllowed.setPickupWithoutAddress).toHaveBeenCalledWith(false)
    expect(notAllowed.setPickupWithoutAddress).not.toHaveBeenCalledWith(true)
    const notOffered = await renderListing({ ...entry(), configs: setting('delivery'), businessOverrides: { pickup: false }, orderOptions: { type: 1 } })
    expect(notOffered.setPickupWithoutAddress).toHaveBeenCalledWith(false)
    expect(notOffered.setPickupWithoutAddress).not.toHaveBeenCalledWith(true)
  })

  // App.js's boot gate, before the business loads: the order is already in pickup, the entry
  // type ('already'); it takes the latch and must leave the record the business undoes from
  const appDecides = async ({ bootStoreEntryStart }) => {
    expect(bootStoreEntryStart({
      singleStore: true,
      entry: false,
      configs: setting('pickup', '1|2'),
      configTypes: [1, 2],
      options: { type: 2 },
      carts: {},
      slug: 'demo-store'
    })).toEqual({ action: 'already' })
  }

  it.each(where)('%s, order already in pickup (the entry type), store without pickup: moves to delivery, the entry decided before the business loaded', async (label, entry) => {
    // App.js's boot gate found the order already in the entry type (2) without the
    // business: it took the latch and recorded type == target
    const { changeType, setPickupWithoutAddress } = await renderListing({
      ...entry(),
      configs: setting('pickup', '1|2'),
      businessOverrides: { pickup: false },
      orderOptions: { type: 2 },
      beforeRender: appDecides
    })
    expect(changeType).toHaveBeenCalledTimes(1)
    expect(changeType).toHaveBeenCalledWith(1)
    expect(setPickupWithoutAddress).toHaveBeenCalledWith(false)
  })

  it.each(where)('%s, order already in pickup, store with pickup: the recorded entry stays, nothing changes', async (label, entry) => {
    const { changeType } = await renderListing({
      ...entry(),
      configs: setting('pickup', '1|2'),
      orderOptions: { type: 2 },
      beforeRender: appDecides
    })
    expect(changeType).not.toHaveBeenCalled()
  })

  it.each(where)('%s, setting in pickup: pickup without an address', async (label, entry) => {
    const { setPickupWithoutAddress, changeType } = await renderListing({ ...entry(), configs: setting('pickup'), orderOptions: { type: 1 } })
    expect(changeType).toHaveBeenCalledWith(2)
    expect(setPickupWithoutAddress).toHaveBeenCalledWith(true)
  })

  it.each(where)('%s, setting in eat in: eat in', async (label, entry) => {
    const { setPickupWithoutAddress, changeType } = await renderListing({ ...entry(), configs: setting('eatin'), orderOptions: { type: 1 } })
    expect(changeType).toHaveBeenCalledWith(3)
    // pickup is allowed and offered: it stays addressless if the customer switches to it
    expect(setPickupWithoutAddress).toHaveBeenCalledWith(true)
  })

  it.each(where)('%s, a type the project does not allow: the first allowed one, never the disallowed', async (label, entry) => {
    const { changeType } = await renderListing({ ...entry(), configs: setting('curbside', '3|1'), orderOptions: { type: 1 } })
    expect(changeType).toHaveBeenCalledTimes(1)
    expect(changeType).toHaveBeenCalledWith(3)
  })

  it.each(where)('%s, pickup the store does not offer: not pickup without an address, and never a type the project does not allow', async (label, entry) => {
    const { setPickupWithoutAddress, changeType } = await renderListing({
      ...entry(),
      configs: setting('pickup', '3|1'),
      businessOverrides: { pickup: false },
      orderOptions: { type: 1 }
    })
    expect(setPickupWithoutAddress).toHaveBeenCalledWith(false)
    expect(changeType).not.toHaveBeenCalledWith(2)
  })

  it.each([
    ['a saved address', { type: 1, address_id: 42 }, {}],
    ['an address typed in as a guest', { type: 1, address: { location: { lat: 43, lng: -79 } } }, {}],
    ['a cart', { type: 1 }, { 'businessId:1': { products: [{ quantity: 1 }] } }]
  ])('%s: the order keeps its type, whatever the setting ', async (label, orderOptions, carts) => {
    for (const configs of [setting('pickup'), setting('delivery'), { order_types_allowed: { value: '1|2|3' } }]) {
      const { changeType } = await renderListing({ pathname: '/store/demo-store', theme: themeWithValues(), configs, orderOptions, carts })
      expect(changeType).not.toHaveBeenCalled()
    }
  })

  it('the home and the normal navigation: nothing forced, whatever the setting', async () => {
    for (const value of ['delivery', 'pickup', 'eatin']) {
      const { setPickupWithoutAddress, changeType } = await renderListing({ pathname: '/', theme: themeWithValues(), configs: setting(value), orderOptions: { type: 1 } })
      expect(changeType).not.toHaveBeenCalled()
      expect(setPickupWithoutAddress).toHaveBeenCalledWith(false)
    }
  })

  it('the entry type is decided once for the page load: a second store of the same visit forces nothing', async () => {
    // the latch is module state: the first listing takes it, the one after (same module graph) finds it taken
    window.history.pushState({}, '', '/store/demo-store')
    vi.resetModules()
    const { takeStorePickupStart } = await import('../../../../../utils/singleStore')
    takeStorePickupStart()
    const changeType = vi.fn()
    vi.doMock('~components/contexts/ConfigContext', () => ({ useConfig: () => [{ configs: setting('delivery') }] }))
    vi.doMock('~components/contexts/OrderContext', () => ({
      useOrder: () => [{ carts: {}, options: { type: 2 }, pickupWithoutAddress: false, loading: false }, { changeType, setPickupWithoutAddress: vi.fn() }]
    }))
    vi.doMock('~components/components/BusinessAndProductList', () => ({
      BusinessAndProductList: ({ UIComponent, ...rest }) => (
        <UIComponent
          businessState={{ business: business(), loading: false, error: null }}
          categoryState={{ products: [], loading: false }}
          categorySelected={{ id: 1, name: 'Menu' }}
          productModal={{ open: false }}
          updateProductModal={vi.fn()}
          onProductRedirect={vi.fn()}
          handleChangeSearch={vi.fn()}
          errors={[]}
          notFound={false}
          {...rest}
        />
      )
    }))
    const { BusinessProductsListing } = await import('../index')
    renderWithProviders(<BusinessProductsListing />, { theme: themeWithValues() })
    expect(changeType).not.toHaveBeenCalled()
  })
})

// the write the entry fires holds the order's `loading` (an
// authenticated session saves the type), but not the gate for good: the entry
// timeout releases it, and a gate that waits for the order's own initial load
// keeps waiting for it.
describe('BusinessProductsListing: the entry write does not hold the gate for good ', () => {
  afterEach(() => {
    vi.useRealTimers()
    window.history.pushState({}, '', '/')
  })

  const oneStore = () => themeWithValues((values) => { values.site = { ...values.site, mode: 'single_store', business_slug: 'demo-store' }; return values })

  it('a write that never answers: the gate releases when the timeout runs out, not before', async () => {
    vi.useFakeTimers()
    // the write sets the order's loading and never answers
    let writing = false
    const { changeType, controllerProps } = await renderListing({
      pathname: '/',
      theme: oneStore(),
      auth: true,
      // the business is not loaded yet: the gate decides (the listing's own effect waits for it)
      businessOverrides: { id: undefined },
      orderLoading: () => writing,
      changeTypeImpl: () => { writing = true; return new Promise(() => {}) }
    })
    await act(async () => {})
    expect(changeType).toHaveBeenCalledWith(2)
    expect(controllerProps.isExternalLoading).toBe(true)

    await act(async () => { await vi.advanceTimersByTimeAsync(ENTRY_WRITE_TIMEOUT_MS - 1) })
    expect(controllerProps.isExternalLoading).toBe(true)
    await act(async () => { await vi.advanceTimersByTimeAsync(1) })
    expect(controllerProps.isExternalLoading).toBeFalsy()
    // the late answer is the order's to apply: the gate never writes again
    expect(changeType).toHaveBeenCalledTimes(1)
  })

  it('the order\'s initial load, with nothing fired by the entry, holds the gate past the timeout', async () => {
    vi.useFakeTimers()
    const { changeType, controllerProps } = await renderListing({
      pathname: '/',
      theme: oneStore(),
      auth: true,
      businessOverrides: { id: undefined },
      orderLoading: true
    })
    await act(async () => { await vi.advanceTimersByTimeAsync(ENTRY_WRITE_TIMEOUT_MS * 3) })
    expect(changeType).not.toHaveBeenCalled()
    expect(controllerProps.isExternalLoading).toBe(true)
  })
})
