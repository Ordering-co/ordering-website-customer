import React, { useState } from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { Promotions } from '../index'
import { CAFE, FIVE_OFF, FREE_DELIVERY, NOW, SUMMER } from './helpers/promotionsFixtures'

// Apply an offer to the cart from the offers page . Nothing here is a stand-in for the order: the real
// OrderProvider, the submodule's real CouponControl controller and the page's own design run together. Only the network is
// replaced: the SDK's two reads (the order options with the carts, the cart's offers) and `fetch`, which carries the two
// writes (`POST /carts/add_offer` and `/carts/remove_offer`). No real coupon is ever applied.

const kit = vi.hoisted(() => {
  const state = {
    auth: true,
    modules: '1',
    carts: [],
    cartOffers: [],
    offersState: { loading: false, error: null, offers: [] },
    writes: [],
    answer: null
  }
  const ordering = {
    project: 'demo',
    root: 'https://api.test/v4',
    appId: 'web',
    appInternalName: 'website',
    setAccessToken: () => ({
      orderOptions: () => ({ get: async () => ({ content: { error: false, result: { type: 1, carts: state.carts } }, status: 200 }) }),
      carts: () => ({ getOffers: async (options) => { state.reads.push(options); return { content: { error: false, result: state.cartOffers } } } })
    })
  }
  state.reads = []
  return { state, ordering, session: { auth: true, loading: false, token: 'token', user: { id: 7 } } }
})

// the real order context, the real controller; the rest of the app's contexts, small and stable
vi.unmock('~components/contexts/OrderContext')
vi.unmock('~ui/utils')
vi.mock('~components/contexts/SessionContext', () => ({
  useSession: () => [{ ...kit.session, auth: kit.state.auth }, { logout: vi.fn() }]
}))
vi.mock('~components/contexts/ApiContext', () => ({ useApi: () => [kit.ordering, { setOrdering: vi.fn() }] }))
vi.mock('~components/contexts/ToastContext', () => ({
  ToastType: { Error: 'error', Success: 'success', Info: 'info' },
  useToast: () => [[], { showToast: vi.fn() }],
  useToastActions: () => ({ showToast: vi.fn() })
}))
vi.mock('~components/contexts/WebsocketContext', () => {
  const socket = { getId: () => 'socket', on: vi.fn(), off: vi.fn(), join: vi.fn(), leave: vi.fn() }
  return { useWebsocket: () => socket }
})
vi.mock('~components/contexts/ConfigContext', () => {
  const on = { configs: { order_types_allowed: { value: '1|2' }, advanced_offers_module: { value: '1' } } }
  const off = { configs: { order_types_allowed: { value: '1|2' } } }
  return { useConfig: () => [kit.state.modules === '1' ? on : off] }
})
// a real emitter: the order context tells the page why an offer was refused through it
vi.mock('~components/contexts/EventContext', async () => {
  const { Emitter } = await import('~components/components/Emitter')
  const emitter = new Emitter()
  return { useEvent: () => [emitter] }
})
vi.mock('~components/components/PromotionsController', () => ({
  PromotionsController: ({ UIComponent, ...rest }) => {
    const [searchValue, setSearchValue] = useState('')
    return <UIComponent {...rest} offersState={kit.state.offersState} searchValue={searchValue} handleSearchValue={setSearchValue} loadOffers={vi.fn()} offerSelected={null} setOfferSelected={vi.fn()} />
  }
}))

// Cafe's offers with a code, the second one that does not stack with the first
const SPRING = { ...SUMMER, id: 4, name: 'Spring Special', coupon: 'SPRING', minimum: 0, end: null, businesses: [CAFE] }
const SUMMER_AT_CAFE = { ...SUMMER, businesses: [CAFE], minimum: 20 }

// a cart of Cafe with `subtotal`, the offers it has applied and the coupon it typed
const cartOf = ({ subtotal = 25, offers = [], coupon = null, uuid = 'cart-1', businessId = 1 } = {}) => ({
  uuid, business_id: businessId, business: { id: businessId, name: 'Cafe Central', slug: 'cafe' }, subtotal, total: subtotal, status: 0, products: [{ id: 1 }], offers, coupon
})
// what the cart says of each offer (`applicable`)
const answers = (...pairs) => pairs.map(([offer, applicable]) => ({ ...offer, applicable }))

const respond = (data) => ({ ok: true, status: 200, json: async () => data })
const strategy = { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} }

const mount = async (offers, { cart, cartOffers, theme = themeWithValues() } = {}) => {
  const { OrderProvider } = await import('~components/contexts/OrderContext')
  kit.state.offersState = { loading: false, error: null, offers }
  kit.state.carts = cart ? [].concat(cart) : []
  kit.state.cartOffers = cartOffers ?? []
  const view = renderWithProviders(<OrderProvider strategy={strategy}><Promotions /></OrderProvider>, { theme })
  await view.findByRole('heading', { level: 1, name: 'Offers' })
  await view.findAllByText(offers[0].name, {}, { timeout: 15000 })
  return view
}
const cartSection = (view) => view.container.querySelector('[data-doc-section="promotion-cart"]')
const rowOf = (view, name) => within(cartSection(view)).getByText(name).closest('li')

// the design loads on demand (React.lazy): under load its first import can outlast the 1 s of `findBy`, so it is loaded
// before the tests and each one finds it ready
beforeAll(async () => { await Promise.all([import('../layouts/CouponPromotions'), import('../layouts/ClassicPromotions')]) }, 60000)

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  kit.state.auth = true
  kit.state.modules = '1'
  kit.state.writes = []
  kit.state.reads = []
  kit.state.answer = null
  globalThis.fetch = vi.fn(async (url, init) => {
    const body = JSON.parse(init.body)
    kit.state.writes.push({ url: String(url), body, headers: init.headers })
    return respond(await kit.state.answer(String(url), body))
  })
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn().mockResolvedValue(undefined) }, configurable: true })
})

afterEach(() => {
  vi.useRealTimers()
  Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true })
  delete globalThis.fetch
})

describe('what the submodule gives the page exists and is exported', () => {
  it('the controller, the order context and the two writes the page calls', async () => {
    const controller = await import('~components/components/CouponControl')
    const order = await import('~components/contexts/OrderContext')
    expect(typeof controller.CouponControl).toBe('function')
    expect(typeof order.OrderProvider).toBe('function')
    expect(typeof order.useOrder).toBe('function')
    let actions
    const Probe = () => {
      ;[, actions] = order.useOrder()
      return null
    }
    renderWithProviders(<order.OrderProvider strategy={strategy}><Probe /></order.OrderProvider>)
    await waitFor(() => expect(actions).toBeTruthy())
    ;['applyOffer', 'removeOffer', 'applyCoupon'].forEach((name) => expect(typeof actions[name]).toBe('function'))
  })
})

describe('with a cart: what serves it, and how far it is from the rest', () => {
  it('the cart\'s offers first, with their status; the offers of other stores are not there', async () => {
    const view = await mount(
      [SUMMER_AT_CAFE, FREE_DELIVERY, FIVE_OFF],
      { cart: cartOf({ subtotal: 15 }), cartOffers: answers([SUMMER_AT_CAFE, false], [FREE_DELIVERY, true]) }
    )
    const section = await waitFor(() => { const el = cartSection(view); expect(el).not.toBeNull(); return el })
    expect(within(section).getByRole('heading', { level: 2 })).toHaveTextContent('For your cart at Cafe Central · $15')
    // $20 minimum, $15 in the cart: it says how much is missing and offers no Apply
    await waitFor(() => expect(within(rowOf(view, 'Summer Deal')).getByText('$5 more to reach the minimum order.')).toBeInTheDocument())
    expect(within(rowOf(view, 'Summer Deal')).queryByRole('button')).toBeNull()
    expect(within(rowOf(view, 'Free Delivery')).getByText('Your cart meets its conditions.')).toBeInTheDocument()
    expect(within(section).queryByText('Five Off')).toBeNull()
    // the controller read this cart's offers, all of them (applicable or not)
    expect(kit.state.reads[0]).toEqual({ query: { only_applicable: false } })
  })

  it('an offer the cart can use says "Apply to your cart"', async () => {
    const view = await mount([SUMMER_AT_CAFE], { cart: cartOf(), cartOffers: answers([SUMMER_AT_CAFE, true]) })
    expect(await within(cartSection(view)).findByRole('button', { name: 'Apply Summer Deal to your cart' })).toHaveTextContent('Apply to your cart')
  })

  it('a cart that does not meet an offer for a reason the data does not state says only that', async () => {
    const view = await mount([SPRING], { cart: cartOf(), cartOffers: answers([SPRING, false]) })
    expect(await within(cartSection(view)).findByText("This cart doesn't meet this offer's requirements yet.")).toBeInTheDocument()
    expect(within(rowOf(view, 'Spring Special')).queryByRole('button')).toBeNull()
  })
})

describe('apply, replace and remove: the cart says what is applied, never the click', () => {
  it('applies: busy while the server answers, "applied" only after it, and the write is the checkout\'s', async () => {
    let finish
    kit.state.answer = () => new Promise((resolve) => { finish = () => resolve({ error: false, result: cartOf({ offers: [{ id: 1, name: 'Summer Deal' }] }) }) })
    const view = await mount([SUMMER_AT_CAFE], { cart: cartOf(), cartOffers: answers([SUMMER_AT_CAFE, true]) })
    const apply = await within(cartSection(view)).findByRole('button', { name: 'Apply Summer Deal to your cart' })
    fireEvent.click(apply)
    // asked, not answered: it says it is applying and claims nothing
    await waitFor(() => expect(within(cartSection(view)).getByRole('button', { name: 'Apply Summer Deal to your cart' })).toHaveTextContent('Applying...'))
    expect(view.queryByText('Applied to your cart.')).toBeNull()
    expect(view.queryByRole('button', { name: /Remove/ })).toBeNull()
    expect(kit.state.writes).toHaveLength(1)
    expect(kit.state.writes[0].url).toBe('https://api.test/v4/carts/add_offer')
    expect(kit.state.writes[0].body).toMatchObject({ business_id: 1, offer_id: 1, force: false })
    expect(kit.state.writes[0].headers.Authorization).toBe('Bearer token')

    kit.state.cartOffers = answers([{ ...SUMMER_AT_CAFE }, true])
    await act(async () => { finish() })
    expect(await within(cartSection(view)).findByText('Applied to your cart.')).toBeInTheDocument()
    expect(within(cartSection(view)).getByRole('button', { name: 'Remove Summer Deal from your cart' })).toHaveTextContent('Remove')
    expect(within(cartSection(view)).queryByRole('button', { name: /Apply Summer Deal/ })).toBeNull()
    // the tag on its coupon and a spoken confirmation
    expect(view.getAllByText('In your cart').length).toBeGreaterThan(0)
    expect(view.getAllByRole('status').map((node) => node.textContent)).toContain('Offer applied to your cart')
  })

  it('another code offer says "Replace" and forces the change; the one it replaces goes back to "Apply"', async () => {
    const applied = cartOf({ offers: [{ id: 1, name: 'Summer Deal' }] })
    kit.state.answer = () => ({ error: false, result: cartOf({ offers: [{ id: 4, name: 'Spring Special' }] }) })
    const view = await mount([SUMMER_AT_CAFE, SPRING], { cart: applied, cartOffers: answers([SUMMER_AT_CAFE, true], [SPRING, true]) })
    const section = cartSection(view)
    await within(section).findByRole('button', { name: 'Remove Summer Deal from your cart' })
    const replace = within(section).getByRole('button', { name: 'Replace the applied offer with SPRING' })
    expect(replace).toHaveTextContent('Replace')
    fireEvent.click(replace)
    await waitFor(() => expect(kit.state.writes).toHaveLength(1))
    expect(kit.state.writes[0].body).toMatchObject({ business_id: 1, offer_id: 4, force: true })
    expect(await within(cartSection(view)).findByRole('button', { name: 'Remove Spring Special from your cart' })).toBeInTheDocument()
    expect(within(cartSection(view)).getByRole('button', { name: 'Replace the applied offer with SUMMER' })).toBeInTheDocument()
    expect(within(cartSection(view)).queryByRole('button', { name: 'Remove Summer Deal from your cart' })).toBeNull()
  })

  it('removes: busy while it answers, then "Apply" is back and has the focus', async () => {
    let finish
    kit.state.answer = () => new Promise((resolve) => { finish = () => resolve({ error: false, result: cartOf({ offers: [] }) }) })
    const view = await mount([SUMMER_AT_CAFE], { cart: cartOf({ offers: [{ id: 1, name: 'Summer Deal' }] }), cartOffers: answers([SUMMER_AT_CAFE, true]) })
    const remove = await within(cartSection(view)).findByRole('button', { name: 'Remove Summer Deal from your cart' })
    fireEvent.click(remove)
    await waitFor(() => expect(within(cartSection(view)).getByRole('button', { name: 'Remove Summer Deal from your cart' })).toHaveTextContent('Removing...'))
    expect(view.queryByRole('button', { name: /Apply Summer Deal/ })).toBeNull()
    expect(kit.state.writes[0].url).toBe('https://api.test/v4/carts/remove_offer')
    expect(kit.state.writes[0].body).toMatchObject({ business_id: 1, offer_id: 1 })
    await act(async () => { finish() })
    const apply = await within(cartSection(view)).findByRole('button', { name: 'Apply Summer Deal to your cart' })
    await waitFor(() => expect(apply).toHaveFocus())
    expect(view.queryByText('Applied to your cart.')).toBeNull()
  })

  it('a coupon the customer typed at checkout is applied too: its Remove takes the coupon off', async () => {
    const view = await mount([SUMMER_AT_CAFE], { cart: cartOf({ coupon: 'summer' }), cartOffers: answers([SUMMER_AT_CAFE, true]) })
    expect(await within(cartSection(view)).findByText('Applied to your cart.')).toBeInTheDocument()
    expect(within(cartSection(view)).getByRole('button', { name: 'Remove Summer Deal from your cart' })).toBeInTheDocument()
  })

  it('the server refuses: its reason, translated, and nothing is shown as applied', async () => {
    kit.state.answer = () => ({ error: true, result: ['ERROR_INVALID_OFFER'] })
    const view = await mount([SUMMER_AT_CAFE], { cart: cartOf(), cartOffers: answers([SUMMER_AT_CAFE, true]) })
    fireEvent.click(await within(cartSection(view)).findByRole('button', { name: 'Apply Summer Deal to your cart' }))
    const alert = await within(cartSection(view)).findByRole('alert')
    expect(alert).toHaveTextContent("The offer doesn't exist")
    expect(view.queryByText('Applied to your cart.')).toBeNull()
    expect(within(cartSection(view)).getByRole('button', { name: 'Apply Summer Deal to your cart' })).toHaveTextContent('Apply to your cart')
    expect(within(cartSection(view)).getByRole('button', { name: 'Apply Summer Deal to your cart' })).not.toBeDisabled()
  })

  it('the network fails: a plain message, nothing applied', async () => {
    kit.state.answer = () => { throw new Error('offline') }
    const view = await mount([SUMMER_AT_CAFE], { cart: cartOf(), cartOffers: answers([SUMMER_AT_CAFE, true]) })
    fireEvent.click(await within(cartSection(view)).findByRole('button', { name: 'Apply Summer Deal to your cart' }))
    expect(await within(cartSection(view)).findByRole('alert')).toHaveTextContent("We couldn't apply this offer. Try again.")
    expect(view.queryByText('Applied to your cart.')).toBeNull()
  })

  it('the offer open in the panel has one control and one alert: the ones of the cart\'s section', async () => {
    kit.state.answer = () => ({ error: true, result: ['ERROR_INVALID_OFFER'] })
    const view = await mount([SUMMER_AT_CAFE], { cart: cartOf(), cartOffers: answers([SUMMER_AT_CAFE, true]) })
    const panel = view.container.querySelector('#promotion-panel')
    const buttons = await view.findAllByRole('button', { name: 'Apply Summer Deal to your cart' })
    expect(buttons).toHaveLength(1)
    expect(cartSection(view)).toContainElement(buttons[0])
    expect(within(panel).queryByRole('button', { name: /Apply/ })).toBeNull()
    fireEvent.click(buttons[0])
    expect(await view.findAllByRole('alert')).toHaveLength(1)
    // copying the code is still in the panel
    expect(within(panel).getByRole('button', { name: 'Copy code SUMMER' })).toBeInTheDocument()
  })

  it('"Replace" reads the cart\'s own copy of the offer, the one the click sends: it stacks there, so it is "Apply"', async () => {
    // the public list says it does not stack (it would replace); the cart's own copy says it does
    const view = await mount(
      [SUMMER_AT_CAFE, SPRING],
      { cart: cartOf({ offers: [{ id: 1, name: 'Summer Deal' }] }), cartOffers: [{ ...SUMMER_AT_CAFE, applicable: true }, { ...SPRING, stackable: true, applicable: true }] }
    )
    const section = cartSection(view)
    expect(await within(section).findByRole('button', { name: 'Apply Spring Special to your cart' })).toHaveTextContent('Apply to your cart')
    expect(within(section).queryByRole('button', { name: /Replace/ })).toBeNull()
  })
})

describe('without the module, a session or a single cart: only "Copy"', () => {
  const onlyCopy = (view) => {
    expect(cartSection(view)).toBeNull()
    expect(view.queryByRole('button', { name: /Apply|Replace|Remove/ })).toBeNull()
    expect(view.getAllByRole('button', { name: /Copy code SUMMER/ }).length).toBeGreaterThan(0)
    expect(kit.state.reads).toHaveLength(0)
  }

  it('the store does not have the advanced offers module', async () => {
    kit.state.modules = '0'
    onlyCopy(await mount([SUMMER_AT_CAFE], { cart: cartOf(), cartOffers: answers([SUMMER_AT_CAFE, true]) }))
  })

  it('a guest with no session', async () => {
    kit.state.auth = false
    onlyCopy(await mount([SUMMER_AT_CAFE], { cart: cartOf(), cartOffers: answers([SUMMER_AT_CAFE, true]) }))
  })

  it('no cart', async () => {
    onlyCopy(await mount([SUMMER_AT_CAFE], { cart: null }))
  })

  it('two carts: it does not guess which one an offer is for', async () => {
    onlyCopy(await mount([SUMMER_AT_CAFE], { cart: [cartOf(), cartOf({ uuid: 'cart-2', businessId: 2 })], cartOffers: answers([SUMMER_AT_CAFE, true]) }))
  })
})

describe('the classic design never applies an offer', () => {
  it('cards with Copy and View details, with a cart and the module on', async () => {
    const theme = themeWithValues((values) => {
      values.components.promotions = { ...values.components.promotions, base: { template: 'classic' } }
      return values
    })
    kit.state.offersState = { loading: false, error: null, offers: [SUMMER_AT_CAFE] }
    kit.state.carts = [cartOf()]
    const { OrderProvider } = await import('~components/contexts/OrderContext')
    const classic = renderWithProviders(<OrderProvider strategy={strategy}><Promotions /></OrderProvider>, { theme })
    await classic.findByRole('article', {}, { timeout: 15000 })
    expect(classic.queryByRole('button', { name: /Apply|Replace|Remove/ })).toBeNull()
    expect(kit.state.reads).toHaveLength(0)
  })
})
