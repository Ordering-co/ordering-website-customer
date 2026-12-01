import React from 'react'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, waitFor, within } from '@testing-library/react'
import { useLocation } from 'react-router-dom'
import { renderWithClassicAuth as renderWithProviders } from '~ui/src/components/__tests__/helpers/authClassicTheme'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { whenLoaded } from '../../AddressList/__tests__/loadableNow'
import { callsOf, dish, fakeFetch, order, resetWorld, store, world } from './favoritesWorld'
import { Favorite } from '../index'

// the favorites page in its two designs (`sections`, `classic`) over the real submodule controllers, the real
// theme and the real rows of the store list; only the network answers (`favoritesWorld`) and the session, the order and the
// event bus are the ones the test sets.

vi.unmock('~ui/utils')
// the app loads each design on demand; a test draws it at once
vi.mock('@loadable/component', async () => ({ default: (await import('../../AddressList/__tests__/loadableNow')).loadableNow }))

if (!window.PointerEvent) window.PointerEvent = class PointerEvent extends MouseEvent {}

vi.mock('~components/contexts/SessionContext', async () => {
  const { world: state } = await import('./favoritesWorld')
  const login = vi.fn()
  const guest = [{ auth: false, user: {}, token: null }, { login }]
  const user = [{ auth: true, user: { id: 7 }, token: 'token' }, { login }]
  return { useSession: () => (state.auth ? user : guest) }
})
vi.mock('~components/contexts/OrderContext', async () => {
  const { world: state } = await import('./favoritesWorld')
  const actions = { reorder: (...args) => state.reorder(...args), clearCart: vi.fn() }
  return { useOrder: () => [{ options: { type: 1, address: state.address }, carts: state.carts }, actions] }
})
vi.mock('~components/contexts/ApiContext', () => {
  const tuple = [{ root: 'https://api.ordering.test', appId: 'web', appInternalName: 'website' }, {}]
  return { useApi: () => tuple }
})
vi.mock('~components/contexts/EventContext', async () => {
  const { world: state } = await import('./favoritesWorld')
  const tuple = [{ emit: (...args) => state.emit(...args), on: vi.fn(), off: vi.fn() }]
  return { useEvent: () => tuple }
})
vi.mock('~ui/src/components/LoginForm', () => ({ LoginForm: () => <div data-testid='login-form' /> }))
vi.mock('~ui/src/components/AddressForm', () => ({ AddressForm: ({ onSaveAddress }) => <button type='button' onClick={onSaveAddress}>Save address</button> }))
vi.mock('~ui/src/components/SignUpForm', () => ({ SignUpForm: () => null }))
vi.mock('~ui/src/components/ForgotPasswordForm', () => ({ ForgotPasswordForm: () => null }))

const sectionsTheme = (mutate = (values) => values) => themeWithValues((values) => {
  values.components.favorites.base.template = 'sections'
  return mutate(values)
})
const classicTheme = (mutate = (values) => values) => themeWithValues((values) => {
  values.components.favorites.base.template = 'classic'
  return mutate(values)
})
const hiding = (...keys) => (values) => {
  keys.forEach((key) => { values.visibility[key] = false })
  return values
}

const Where = () => <output data-testid='where'>{useLocation().search}</output>
const page = (theme, entry = '/favorite') => renderWithProviders(<><Favorite /><Where /></>, { theme, initialEntries: [entry] })

const pizza = store(1, 'Pizza Place')
const sushi = store(2, 'Sushi Bar', { open: false })
const taco = store(3, 'Taco Stand', { distance: 4.2 })
const margherita = dish(10, 'Margherita', [pizza])
const combo = dish(11, 'Combo box', [pizza, taco])
const repeated = order(77)

beforeAll(() => {
  global.fetch = fakeFetch
  return whenLoaded()
})
beforeEach(() => {
  fakeFetch.mockClear()
  resetWorld({ stores: [sushi, pizza], dishes: [margherita, combo], orders: [repeated] })
})

describe('favorites page: sections', () => {
  it('a section for each kind, with its number: orders to repeat first, then the stores (open first) and the dishes', async () => {
    const { findByRole, container } = page(sectionsTheme())
    await findByRole('heading', { name: 'Orders to repeat' })
    const headings = Array.from(container.querySelectorAll('section h2')).map((item) => item.textContent)
    expect(headings).toEqual(['Orders to repeat', 'Stores', 'Dishes'])
    expect(Array.from(container.querySelectorAll('section h2 + span')).map((item) => item.textContent)).toEqual(['1', '2', '2'])
    const names = Array.from(container.querySelectorAll('[data-doc-kind="stores"] h3')).map((item) => item.textContent)
    expect(names).toEqual(['Pizza Place', 'Sushi Bar'])
  })

  it('an index of the sections beside the page, each with its count and an anchor to it', async () => {
    const { findByRole } = page(sectionsTheme())
    const index = await findByRole('navigation', { name: 'On this page' })
    const links = within(index).getAllByRole('link').map((link) => link.textContent)
    expect(links).toEqual(['Orders1', 'Stores2', 'Dishes2'])
  })

  it('"See all" opens the rest of a list in place', async () => {
    resetWorld({ stores: [], dishes: Array.from({ length: 12 }, (_, i) => dish(100 + i, `Dish ${i}`, [pizza])), orders: [] })
    const { findByRole, container } = page(sectionsTheme())
    const button = await findByRole('button', { name: 'See all 12 dishes' })
    expect(container.querySelectorAll('[data-doc-section="favorite-dish-card"]')).toHaveLength(10)
    fireEvent.click(button)
    expect(container.querySelectorAll('[data-doc-section="favorite-dish-card"]')).toHaveLength(12)
  })

  it('a kind with nothing saved has no section, and one section alone has no index', async () => {
    resetWorld({ stores: [pizza], dishes: [], orders: [] })
    const { findByRole, queryByRole } = page(sectionsTheme())
    await findByRole('heading', { name: 'Stores' })
    expect(queryByRole('heading', { name: 'Dishes' })).toBeNull()
    expect(queryByRole('navigation', { name: 'On this page' })).toBeNull()
  })

  it('the theme\'s hidden hearts leave their kind out, and nothing is asked for it', async () => {
    const { findByRole, queryByRole } = page(sectionsTheme(hiding('product.favorite', 'orders.favorite')))
    await findByRole('heading', { name: 'Stores' })
    expect(queryByRole('heading', { name: 'Dishes' })).toBeNull()
    expect(queryByRole('heading', { name: 'Orders to repeat' })).toBeNull()
    expect(callsOf('GET', 'favorite_products')).toHaveLength(0)
    expect(callsOf('GET', 'favorite_orders')).toHaveLength(0)
  })

  it('the page\'s tabs section (pages.favorites) hides the index', async () => {
    const theme = sectionsTheme((values) => {
      values.pages.favorites.sections = [{ key: 'tabs', visible: false }]
      return values
    })
    const { findByRole, queryByRole } = page(theme)
    await findByRole('heading', { name: 'Stores' })
    expect(queryByRole('navigation', { name: 'On this page' })).toBeNull()
  })
})

describe('favorites page: classic', () => {
  it('real tabs with a count, the first one chosen, and one panel at a time', async () => {
    const { findByRole, getAllByRole, queryByRole } = page(classicTheme())
    const list = await findByRole('tablist', { name: 'Kinds of favorites' })
    expect(within(list).getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['Stores2', 'Dishes2', 'Orders1'])
    expect(getAllByRole('tab', { selected: true })).toHaveLength(1)
    expect(getAllByRole('tab', { selected: true })[0]).toHaveTextContent('Stores')
    expect(queryByRole('heading', { name: 'Margherita' })).toBeNull()
  })

  it('the tab is in the address: ?tab= chooses it and a click writes it', async () => {
    const { findByRole, getByRole, getByTestId } = page(classicTheme(), '/favorite?tab=dishes')
    await findByRole('tablist')
    expect(getByRole('tab', { selected: true })).toHaveTextContent('Dishes')
    fireEvent.click(getByRole('tab', { name: /Orders/ }))
    await waitFor(() => expect(getByTestId('where')).toHaveTextContent('tab=orders'))
    expect(getByRole('tab', { selected: true })).toHaveTextContent('Orders')
  })

  it('the arrow keys move between the tabs, Home and End go to the first and the last', async () => {
    const { findByRole, getByRole } = page(classicTheme())
    const stores = await findByRole('tab', { name: /Stores/ })
    stores.focus()
    fireEvent.keyDown(stores, { key: 'ArrowRight' })
    await waitFor(() => expect(getByRole('tab', { selected: true })).toHaveTextContent('Dishes'))
    fireEvent.keyDown(getByRole('tab', { selected: true }), { key: 'End' })
    await waitFor(() => expect(getByRole('tab', { selected: true })).toHaveTextContent('Orders'))
    fireEvent.keyDown(getByRole('tab', { selected: true }), { key: 'Home' })
    await waitFor(() => expect(getByRole('tab', { selected: true })).toHaveTextContent('Stores'))
  })

  it('no tab for an empty kind; with one kind left, no tabs, only its heading', async () => {
    resetWorld({ stores: [pizza], dishes: [], orders: [] })
    const { findByRole, queryByRole } = page(classicTheme())
    await findByRole('heading', { name: 'Stores' })
    expect(queryByRole('tablist')).toBeNull()
  })

  it('without the page\'s tabs section it shows the first kind', async () => {
    const theme = classicTheme((values) => {
      values.pages.favorites.sections = [{ key: 'tabs', visible: false }]
      return values
    })
    const { findByRole, queryByRole } = page(theme)
    await findByRole('heading', { name: 'Stores' })
    expect(queryByRole('tablist')).toBeNull()
  })
})

describe.each([['sections', sectionsTheme], ['classic', classicTheme]])('favorites page, %s: what both designs do', (_name, themeOf) => {
  it('one kind that failed while the others loaded: the page shows what it has and says so, with Retry for that kind only', async () => {
    world.data.failOnly = 'favorite_products'
    const { findByRole, getByRole, queryByText } = page(themeOf())
    const notice = await findByRole('alert')
    expect(notice).toHaveTextContent('We couldn’t load your favorites')
    expect(queryByText(/socket hang up/)).toBeNull()
    expect(await findByRole('link', { name: 'Pizza Place' })).toBeInTheDocument()
    world.data.failOnly = null
    world.calls = []
    fireEvent.click(within(notice).getByRole('button', { name: 'Retry' }))
    await waitFor(() => expect(callsOf('GET', 'favorite_products')).toHaveLength(1))
    expect(callsOf('GET', 'favorite_businesses')).toHaveLength(0)
    expect(await findByRole(_name === 'classic' ? 'tab' : 'heading', { name: /Dishes/ })).toBeInTheDocument()
    expect(document.querySelector('[data-doc-state="partial-error"]')).toBeNull()
    // the stores stayed where they were all along
    expect(getByRole('link', { name: 'Pizza Place' })).toBeInTheDocument()
  })

  it('a reorder that failed leaves the page where it is: no click anywhere takes the customer off it', async () => {
    world.reorder.mockResolvedValueOnce({ error: true, result: ['The order cannot be repeated'] })
    const { findByRole } = page(themeOf(), _name === 'classic' ? '/favorite?tab=orders' : '/favorite')
    fireEvent.click(await findByRole('button', { name: 'Order again · Pizza Place' }))
    await waitFor(() => expect(world.reorder).toHaveBeenCalledWith(77))
    fireEvent.click(document.body)
    fireEvent.click(await findByRole('heading', { name: 'My Favorites' }))
    expect(world.emit).not.toHaveBeenCalledWith('go_to_page', expect.anything())
  })

  it('"See all" says how many it opens (the ones loaded), not how many the API has', async () => {
    resetWorld({ stores: [], dishes: Array.from({ length: 12 }, (_, i) => dish(100 + i, `Dish ${i}`, [pizza])), orders: [] })
    world.data.total = { dishes: 45 }
    const { findByRole, container } = page(themeOf(), _name === 'classic' ? '/favorite?tab=dishes' : '/favorite')
    if (_name === 'classic') {
      await findByRole('heading', { name: 'Dishes' })
      expect(container.querySelectorAll('[data-doc-section="favorite-dish-card"]')).toHaveLength(12)
      return
    }
    const button = await findByRole('button', { name: 'See all 12 dishes' })
    // the section's number is the API's
    expect(container.querySelector('section h2 + span')).toHaveTextContent('45')
    fireEvent.click(button)
    expect(container.querySelectorAll('[data-doc-section="favorite-dish-card"]')).toHaveLength(12)
    expect(await findByRole('button', { name: 'Load more items' })).toBeInTheDocument()
  })

  it('taking a store off keeps its row, dimmed, with Removed and Undo; Undo saves it again, with its heart on', async () => {
    const { findAllByRole, findByRole, queryByRole, container } = page(themeOf())
    if (_name === 'classic') await findByRole('tablist')
    const hearts = await findAllByRole('button', { name: 'Favorite' })
    expect(hearts[0]).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(hearts[0])
    const undo = await findByRole('button', { name: 'Undo: save Pizza Place again' })
    const row = undo.closest('li')
    expect(row).toHaveAttribute('data-doc-state', 'removed')
    expect(callsOf('DELETE', 'favorite_businesses/1')).toHaveLength(1)
    // the row is out of reach but still there
    expect(container.querySelector('[inert]')).toHaveTextContent('Pizza Place')
    expect(queryByRole('dialog')).toBeNull()

    fireEvent.click(undo)
    await waitFor(() => expect(row).not.toHaveAttribute('data-doc-state', 'removed'))
    const saved = callsOf('POST', 'favorite_businesses')
    expect(saved).toHaveLength(1)
    expect(JSON.parse(saved[0].body)).toEqual({ object_id: 1 })
    expect(container.querySelector('[inert]')).toBeNull()
    // the heart of the restored row is on again, not the empty one the removal left (the row is drawn again)
    expect(within(row).getByRole('button', { name: 'Favorite' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('the numbers of the page go down when a favorite is taken off and up when it comes back', async () => {
    const { findAllByRole, findByRole, container } = page(themeOf())
    if (_name === 'classic') await findByRole('tablist')
    const hearts = await findAllByRole('button', { name: 'Favorite' })
    const counts = () => Array.from(container.querySelectorAll(_name === 'classic' ? '[role="tab"] span:last-child' : 'section h2 + span')).map((item) => item.textContent)
    const stores = _name === 'classic' ? 0 : 1
    expect(counts()[stores]).toBe('2')
    fireEvent.click(hearts[0])
    await findByRole('button', { name: 'Undo: save Pizza Place again' })
    expect(counts()[stores]).toBe('1')
    fireEvent.click(await findByRole('button', { name: 'Undo: save Pizza Place again' }))
    await waitFor(() => expect(counts()[stores]).toBe('2'))
  })

  it('the focus goes to Undo when a favorite is taken off, and back to its heart when it comes back; the removal is announced by a region that was already there', async () => {
    const { findAllByRole, findByRole, container } = page(themeOf())
    if (_name === 'classic') await findByRole('tablist')
    const heart = (await findAllByRole('button', { name: 'Favorite' }))[0]
    const row = heart.closest('li')
    const live = row.querySelector('[role="status"]')
    expect(live).toHaveTextContent('')
    heart.focus()
    fireEvent.click(heart)
    const undo = await findByRole('button', { name: 'Undo: save Pizza Place again' })
    await waitFor(() => expect(undo).toHaveFocus())
    expect(row.querySelector('[role="status"]')).toBe(live)
    expect(live).toHaveTextContent('Removed')
    fireEvent.click(undo)
    await waitFor(() => expect(container.querySelector('[inert]')).toBeNull())
    await waitFor(() => expect(within(row).getByRole('button', { name: 'Favorite' })).toHaveFocus())
    expect(live).toHaveTextContent('')
  })

  it('the heart and Undo answer no tap while their request is on its way: one request each', async () => {
    let release
    world.data.hold = new Promise((resolve) => { release = resolve })
    const { findAllByRole, findByRole } = page(themeOf())
    if (_name === 'classic') await findByRole('tablist')
    const heart = (await findAllByRole('button', { name: 'Favorite' }))[0]
    fireEvent.click(heart)
    await waitFor(() => expect(heart).toHaveAttribute('aria-busy', 'true'))
    fireEvent.click(heart)
    expect(callsOf('DELETE', 'favorite_businesses/1')).toHaveLength(1)
    release()
    const undo = await findByRole('button', { name: 'Undo: save Pizza Place again' })
    world.data.hold = new Promise((resolve) => { release = resolve })
    fireEvent.click(undo)
    await waitFor(() => expect(undo).toHaveAttribute('aria-busy', 'true'))
    fireEvent.click(undo)
    expect(callsOf('POST', 'favorite_businesses')).toHaveLength(1)
    release()
    await waitFor(() => expect(undo).not.toBeInTheDocument())
  })

  it('a click on a store opens it', async () => {
    const { findByRole } = page(themeOf())
    fireEvent.click(await findByRole('link', { name: 'Pizza Place' }))
    expect(world.emit).toHaveBeenCalledWith('go_to_page', { page: 'business', params: { business_slug: 'pizza-place' } })
  })

  it('a dish sold by one store opens that store at the dish', async () => {
    const { findByRole } = page(themeOf(), _name === 'classic' ? '/favorite?tab=dishes' : '/favorite')
    fireEvent.click(await findByRole('button', { name: 'Margherita' }))
    expect(world.emit).toHaveBeenCalledWith('go_to_page', { page: 'product', params: { business_slug: 'pizza-place' }, search: '?category=5&product=10' })
  })

  it('a dish sold by several stores asks which one', async () => {
    const { findByRole } = page(themeOf(), _name === 'classic' ? '/favorite?tab=dishes' : '/favorite')
    fireEvent.click(await findByRole('button', { name: 'Combo box' }))
    const choose = await findByRole('button', { name: /Taco Stand/ })
    expect(world.emit).not.toHaveBeenCalled()
    fireEvent.click(choose)
    expect(world.emit).toHaveBeenCalledWith('go_to_page', { page: 'product', params: { business_slug: 'taco-stand' }, search: '?category=5&product=11' })
  })

  it('an order is repeated with the submodule\'s reorder, and its number and total are on the row', async () => {
    const { findByRole, getByText } = page(themeOf(), _name === 'classic' ? '/favorite?tab=orders' : '/favorite')
    const again = await findByRole('button', { name: 'Order again · Pizza Place' })
    expect(getByText('Order No. 77 · 2026-11-20 10:00:00')).toBeInTheDocument()
    expect(getByText('$20')).toBeInTheDocument()
    fireEvent.click(again)
    await waitFor(() => expect(world.reorder).toHaveBeenCalledWith(77))
  })

  it('an order of a store whose cart has products asks before it empties the cart', async () => {
    world.carts = { 'businessId:1': { products: [{ id: 1, valid: true }] } }
    const { findByRole, findByTestId } = page(themeOf(), _name === 'classic' ? '/favorite?tab=orders' : '/favorite')
    fireEvent.click(await findByRole('button', { name: 'Order again · Pizza Place' }))
    expect(await findByTestId('confirm')).toHaveTextContent('delete all products from cart')
    expect(world.reorder).not.toHaveBeenCalled()
  })

  it('nothing saved: says so and offers to explore the stores', async () => {
    resetWorld()
    const { findByRole } = page(themeOf())
    expect(await findByRole('heading', { name: 'You have no favorites yet' })).toBeInTheDocument()
    fireEvent.click(await findByRole('button', { name: 'Explore stores' }))
    expect(world.emit).toHaveBeenCalledWith('go_to_page', { page: 'search' })
  })

  it('the theme hides every heart: the page does not say to tap one, and offers the stores', async () => {
    const { findByRole, queryByText } = page(themeOf(hiding('business_card.favorite', 'product.favorite', 'orders.favorite')))
    expect(await findByRole('heading', { name: 'You have no favorites yet' })).toBeInTheDocument()
    expect(queryByText(/Tap the heart/)).toBeNull()
    expect(fakeFetch).not.toHaveBeenCalled()
    fireEvent.click(await findByRole('button', { name: 'Explore stores' }))
    expect(world.emit).toHaveBeenCalledWith('go_to_page', { page: 'search' })
  })

  it('the stores depend on the heart of the store card only', async () => {
    const { findByRole, queryByRole } = page(themeOf(hiding('business_card.favorite')), _name === 'classic' ? '/favorite?tab=dishes' : '/favorite')
    await findByRole('button', { name: 'Margherita' })
    expect(queryByRole('heading', { name: 'Stores' })).toBeNull()
    expect(callsOf('GET', 'favorite_businesses')).toHaveLength(0)
  })

  it('a failed request says what happened in words, without the technical text, and tries again', async () => {
    world.data.failing = true
    const { findByRole, queryByText } = page(themeOf())
    const alert = await findByRole('alert')
    expect(alert).toHaveTextContent('We couldn’t load your favorites')
    expect(queryByText(/socket hang up/)).toBeNull()
    world.data.failing = false
    fakeFetch.mockClear()
    fireEvent.click(within(alert).getByRole('button', { name: 'Retry' }))
    await waitFor(() => expect(callsOf('GET', 'favorite_businesses').length).toBeGreaterThan(0))
  })

  it('loading: a skeleton in the page\'s place, announced', () => {
    const { getAllByRole } = page(themeOf())
    expect(getAllByRole('status').map((item) => item.textContent)).toContain('Loading')
  })

  it('without an address no distance is drawn; with one, the stores say how far they are', async () => {
    const first = page(themeOf())
    await first.findByRole('link', { name: 'Pizza Place' })
    expect(first.container.textContent).not.toContain('1.2 mi')
    first.unmount()

    world.address = { address: '1 Main St', location: { lat: 43.5, lng: -79.7 } }
    const second = page(themeOf())
    await second.findByRole('link', { name: 'Pizza Place' })
    expect(second.container.textContent).toContain('1.2 mi')
    // the request asks the API for distances from that point
    expect(callsOf('GET', '/businesses').some((call) => call.search.includes('lat'))).toBe(true)
  })

  it('without an address the stores say why there is no distance and offer to add one; with one, no notice', async () => {
    const first = page(themeOf())
    await first.findByRole('link', { name: 'Pizza Place' })
    expect(first.getByText('Add your address to see how far each store is')).toBeInTheDocument()
    fireEvent.click(first.getByRole('button', { name: 'Add address' }))
    expect(await first.findByRole('button', { name: 'Save address' })).toBeInTheDocument()
    first.unmount()

    world.address = { address: '1 Main St', location: { lat: 43.5, lng: -79.7 } }
    const second = page(themeOf())
    await second.findByRole('link', { name: 'Pizza Place' })
    expect(second.queryByText('Add your address to see how far each store is')).toBeNull()
  })

  it('the theme that hides the distance has no notice either', async () => {
    const { findByRole, queryByText } = page(themeOf(hiding('business_card.distance')))
    await findByRole('link', { name: 'Pizza Place' })
    expect(queryByText('Add your address to see how far each store is')).toBeNull()
  })

  it('a free delivery says so, and a store without a time or a fee paints no "0 min" nor "$0"', async () => {
    resetWorld({ stores: [store(1, 'Pizza Place', { delivery_price: 0, delivery_time: '00:00' }), store(2, 'Sushi Bar', { delivery_price: null, delivery_time: null })], dishes: [], orders: [] })
    const { findByRole, container } = page(themeOf())
    await findByRole('link', { name: 'Pizza Place' })
    expect(container.textContent).toContain('Free delivery')
    expect(container.textContent).not.toMatch(/0 min|\$0/)
  })
})

describe('favorites page: without a session', () => {
  it('shows the page with why it is empty and a login button, not a redirect', async () => {
    world.auth = false
    const { findByRole, getByRole, queryByTestId, findByTestId } = page(sectionsTheme())
    expect(getByRole('heading', { name: 'My Favorites' })).toBeInTheDocument()
    expect(await findByRole('heading', { name: 'Log in to see your favorites' })).toBeInTheDocument()
    expect(fakeFetch).not.toHaveBeenCalled()
    expect(queryByTestId('login-form')).toBeNull()
    fireEvent.click(await findByRole('button', { name: 'Login' }))
    expect(await findByTestId('login-form')).toBeInTheDocument()
  })
})
