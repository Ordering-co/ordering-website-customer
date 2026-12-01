import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, waitFor, within } from '@testing-library/react'
import { Route } from 'react-router-dom'
import { renderWithClassicAuth as renderWithProviders } from '~ui/src/components/__tests__/helpers/authClassicTheme'
import { cssFor, themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import HomeExplore from '../index'

const flat = (text) => text.replace(/\s+/g, '')

const env = vi.hoisted(() => ({
  order: { options: { type: 1, address: {} }, loading: false, carts: {} },
  auth: false,
  types: [],
  businesses: [],
  products: {},
  gates: {},
  listProps: null,
  loginProps: null,
  emit: vi.fn(),
  width: 1024
}))
vi.mock('~ui/hooks/useWindowSize', () => ({ useWindowSize: () => ({ width: env.width, height: 800 }) }))

vi.mock('~components/contexts/OrderContext', () => ({ useOrder: () => [env.order, {}] }))
vi.mock('~components/contexts/SessionContext', () => ({
  useSession: () => [{ auth: env.auth, loading: false, user: {} }, { login: vi.fn() }]
}))
vi.mock('~components/contexts/EventContext', () => ({ useEvent: () => [{ emit: env.emit }] }))
vi.mock('~components/contexts/ApiContext', () => ({
  useApi: () => [{
    root: 'https://api.test',
    appId: 'a',
    appInternalName: 'website',
    businesses: (id) => ({
      products: () => ({
        parameters () { return this },
        where (where) { this.featured = !!where; return this },
        get: async function () {
          // a store whose dishes are on their way until the test lets them through
          if (env.gates[id]) await env.gates[id]
          return { content: { error: false, result: this.featured ? env.products[id]?.featured ?? [] : env.products[id]?.any ?? [] } }
        }
      })
    })
  }]
}))
vi.mock('~components/contexts/WebsocketContext', () => ({ useWebsocket: () => ({ getId: () => 's' }) }))
// the controllers of the submodule are the real ones for the types; the stores' list and the last order are theirs too
// but answer from here (their own requests are not this component's)
vi.mock('~components/components/BusinessList', () => ({
  BusinessList: ({ UIComponent, ...props }) => {
    env.listProps = props
    return <UIComponent {...props} businessesList={{ loading: false, businesses: env.businesses }} />
  }
}))
vi.mock('~components/components/OrderList', () => ({
  OrderList: ({ UIComponent, ...props }) => <UIComponent {...props} orderList={{ loading: false, orders: [{ id: 3, business: env.orderBusiness ?? { name: 'Casa Lupita', logo: null }, products: [1, 2], summary: { total: 24.5 } }] }} handleReorder={env.reorder} reorderState={{ loading: false }} />
}))
vi.mock('~ui/src/components/AddressSheet/LazyAddressSheet', () => ({
  LazyAddressSheet: ({ open, onSelected }) => (open ? <div role='dialog' aria-label='Address sheet'><button type='button' onClick={() => onSelected({ location: { lat: 4, lng: 5 } })}>pick</button></div> : null)
}))
vi.mock('~components/components/AddressList', () => ({ AddressList: () => null }))
vi.mock('~ui/src/components/LoginForm', () => ({
  LoginForm: (props) => {
    env.loginProps = props
    return <div data-testid='login-form' />
  }
}))
vi.mock('~ui/src/components/SignUpForm', () => ({ SignUpForm: () => null }))
vi.mock('~ui/src/components/ForgotPasswordForm', () => ({ ForgotPasswordForm: () => null }))

const TYPES = Array.from({ length: 8 }, (_, i) => ({ id: i + 1, name: i === 1 ? 'Grocery Store' : `Type ${i + 1}`, enabled: true, image: i === 0 ? 'https://img.test/t1.jpg' : null }))
const LOCATED = { options: { type: 1, address: { address: '1 Main St', location: { lat: 1, lng: 2 } } }, loading: false, carts: {} }

const page = (props = {}) => renderWithProviders(
  <>
    <HomeExplore onFindBusiness={props.onFindBusiness || vi.fn()} urlLocation={props.urlLocation} notificationState={props.notificationState} />
    <Route path='*' render={({ location }) => <span data-testid='path'>{location.pathname + location.search}</span>} />
  </>,
  props.theme ? { theme: props.theme } : {}
)

describe('HomeExplore (the "Explore by craving" home)', () => {
  beforeEach(() => {
    env.order = { options: { type: 1, address: {} }, loading: false, carts: {} }
    env.auth = false
    env.width = 1024
    env.emit.mockReset()
    env.reorder = vi.fn()
    env.orderBusiness = undefined
    env.businesses = []
    env.products = {}
    env.gates = {}
    env.listProps = null
    env.loginProps = null
    global.fetch = vi.fn(async () => ({ json: async () => ({ error: false, result: TYPES }) }))
  })

  it('opens with the headline (the page\'s h1) and the address as a link that opens the sheet', async () => {
    const view = page()
    expect(view.getByRole('heading', { level: 1 })).toHaveTextContent('What are we ordering today?')
    fireEvent.click(view.getByRole('button', { name: /Add your address/ }))
    expect(view.getByRole('dialog', { name: 'Address sheet' })).toBeInTheDocument()
  })

  it('the address is a field with a strong border, at least 44 px tall, inside a content block that stops growing on a big screen', () => {
    const view = page()
    const framed = view.container.querySelector('[data-doc-control="website-location-open"]')
    const field = framed.querySelector('button')
    const frame = flat(cssFor(framed))
    expect(frame).toMatch(/border:[^;]*solid/)
    expect(frame).toContain('max-width:min(100%,60ch);')
    // the piece is the hero's field: its height is the search button's (lg: 48 px, over the 44 px floor)
    expect(parseInt(field.style.getPropertyValue('--ui-hero-field-height'), 10)).toBeGreaterThanOrEqual(44)
    // the content is centered and capped, not edge to edge
    const wrap = flat(cssFor(view.container.querySelector('[data-doc-section="website-home-explore"]').firstElementChild))
    expect(wrap).toContain('max-width:min(100%,150ch);')
    expect(wrap).toContain('margin-inline:auto;')
  })

  it('with an address the link is the address itself', () => {
    env.order = LOCATED
    const view = page()
    expect(view.getByRole('button', { name: /1 Main St/ })).toHaveAttribute('aria-haspopup', 'dialog')
  })

  it('the mosaic shows each type with its photo or its two initials, 16 on a wide screen', async () => {
    const view = page()
    const food = await view.findByRole('button', { name: /Type 1/ })
    expect(food.querySelector('img')).not.toBeNull()
    expect(view.getByRole('button', { name: /Grocery Store/ })).toHaveTextContent('GS')
    expect(view.container.querySelectorAll('[data-doc-section="website-home-explore-types"] li')).toHaveLength(8)
    // a wide screen has no "See all" button
    expect(view.queryByRole('button', { name: /See all/ })).toBeNull()
  })

  it('a type with an address goes to the listing filtered by it; without one it asks for the address first', async () => {
    const view = page()
    fireEvent.click(await view.findByRole('button', { name: /Grocery Store/ }))
    const sheet = view.getByRole('dialog', { name: 'Address sheet' })
    expect(view.getByTestId('path')).toHaveTextContent(/^\/$/)
    fireEvent.click(within(sheet).getByText('pick'))
    expect(view.getByTestId('path')).toHaveTextContent('/search?business_type=2&lat=4&lng=5')
    view.unmount()

    env.order = LOCATED
    const located = page()
    fireEvent.click(await located.findByRole('button', { name: /Type 3/ }))
    expect(located.getByTestId('path')).toHaveTextContent('/search?business_type=3')
  })

  it('on a phone: six types and a button for the rest, and a sign-in link for a guest', async () => {
    env.width = 400
    const view = page()
    await view.findByRole('button', { name: /Type 1/ })
    const tiles = () => view.container.querySelectorAll('[data-doc-section="website-home-explore-types"] li')
    expect(tiles()).toHaveLength(6)
    const more = view.getByRole('button', { name: 'See all 8 types' })
    expect(more).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(more)
    expect(tiles()).toHaveLength(8)
    expect(view.getByRole('button', { name: 'Show fewer' })).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(view.getByRole('button', { name: 'Log in' }))
    expect(await view.findByTestId('login-form')).toBeInTheDocument()
  })

  it('dishes of the featured stores appear with an address: the featured product of each, else its first ones; a dish opens its product', async () => {
    env.order = LOCATED
    env.businesses = [
      { id: 1, name: 'Casa Lupita', slug: 'casa-lupita', open: true, featured: true, reviews: { total: 4.6 } },
      { id: 2, name: 'Closed Place', slug: 'closed', open: false, featured: true },
      { id: 3, name: 'No Photos', slug: 'np', open: true, featured: true }
    ]
    env.products = {
      1: { featured: [{ id: 10, category_id: 4, name: 'Birria Tacos', price: 14.5, images: 'https://img.test/d.jpg' }] },
      2: { featured: [], any: [{ id: 20, category_id: 5, name: 'Soup', price: 6, images: 'https://img.test/s.jpg' }] },
      3: { featured: [{ id: 30, name: 'No photo dish', price: 3, images: null }], any: [] }
    }
    const view = page()
    const dish = await view.findByRole('button', { name: /Birria Tacos/ })
    expect(view.getByRole('heading', { level: 2, name: 'Dishes from featured stores' })).toBeInTheDocument()
    // the open store first, then the closed one; the store whose dishes have no photo does not appear
    expect(await view.findByRole('button', { name: /Soup/ })).toBeInTheDocument()
    expect(view.queryByText('No Photos')).toBeNull()
    expect(view.getByText('Closed now')).toBeInTheDocument()
    fireEvent.click(dish)
    expect(env.emit).toHaveBeenCalledWith('go_to_page', { page: 'product', params: { business_slug: 'casa-lupita' }, search: '?category=4&product=10' })
    fireEvent.click(view.getByRole('button', { name: 'Open Casa Lupita' }))
    expect(env.emit).toHaveBeenCalledWith('go_to_page', { page: 'business', params: { business_slug: 'casa-lupita' } })
  })

  it('without an address there are no dishes (nothing is asked for a place that is not chosen)', async () => {
    env.businesses = [{ id: 1, name: 'Casa Lupita', slug: 'casa-lupita', open: true, featured: true }]
    const view = page()
    await view.findByRole('button', { name: /Type 1/ })
    expect(view.queryByText('Dishes from featured stores')).toBeNull()
  })

  it('signed in: "Order again" repeats the last order with one press', async () => {
    env.auth = true
    env.order = LOCATED
    const view = page()
    expect(await view.findByRole('heading', { level: 2, name: 'Order again' })).toBeInTheDocument()
    expect(view.getByText('Casa Lupita')).toBeInTheDocument()
    fireEvent.click(view.getByRole('button', { name: 'Repeat' }))
    await waitFor(() => expect(env.reorder).toHaveBeenCalledWith(3))
  })

  // the store's logo for the surface it is on (logo_dark in dark mode, else logo on its plate)
  it('"Order again": logo in light, logo_dark in dark, the logo on the light plate in dark without one', async () => {
    env.auth = true
    env.order = LOCATED
    const built = themeWithValues()
    const logoOf = async (theme, business) => {
      env.orderBusiness = { name: 'Casa Lupita', ...business }
      const view = page({ theme })
      await view.findByRole('heading', { level: 2, name: 'Order again' })
      const image = view.container.querySelector('img[src*="cdn.test"]')
      view.unmount()
      return image && { src: image.getAttribute('src'), plate: image.getAttribute('data-logo-plate') }
    }
    const both = { logo: 'https://cdn.test/l.png', logo_dark: 'https://cdn.test/d.png' }
    expect(await logoOf(built, both)).toEqual({ src: 'https://cdn.test/l.png', plate: null })
    expect(await logoOf(built.dark, both)).toEqual({ src: 'https://cdn.test/d.png', plate: null })
    expect(await logoOf(built.dark, { logo: both.logo })).toEqual({ src: 'https://cdn.test/l.png', plate: 'light' })
    expect(await logoOf(built, { logo: both.logo, logo_dark: both.logo })).toEqual({ src: 'https://cdn.test/l.png', plate: 'dark' })
  })

  it('a franchise\'s site asks for that franchise\'s featured stores and shows no store types (as the listing: its own franchise only)', async () => {
    env.order = LOCATED
    const franchise = themeWithValues((values) => {
      values.site = { ...values.site, mode: 'franchise', franchise_id: 7 }
      return values
    })
    const view = page({ theme: franchise })
    await waitFor(() => expect(env.listProps).not.toBeNull())
    expect(env.listProps.franchiseId).toBe(7)
    expect(view.container.querySelector('[data-doc-section="website-home-explore-types"]')).toBeNull()
    expect(global.fetch).not.toHaveBeenCalled()
    view.unmount()

    // not a franchise: no franchise in the request, the mosaic is there
    const plain = page()
    await plain.findByRole('button', { name: /Type 1/ })
    expect(env.listProps.franchiseId).toBeFalsy()
  })

  it('the dishes of a store whose answer is on its way are kept when the list of stores changes meanwhile (no skeleton for ever)', async () => {
    env.order = LOCATED
    let release
    env.gates[1] = new Promise((resolve) => { release = resolve })
    env.businesses = [{ id: 1, name: 'Casa Lupita', slug: 'casa-lupita', open: true, featured: true }]
    env.products = {
      1: { featured: [{ id: 10, category_id: 4, name: 'Birria Tacos', price: 14.5, images: 'https://img.test/d.jpg' }] },
      2: { featured: [{ id: 20, category_id: 5, name: 'Soup', price: 6, images: 'https://img.test/s.jpg' }] }
    }
    const view = page()
    await view.findByRole('button', { name: /Type 1/ })
    // the list grows (another page, a refresh) while the first store's dishes are still being asked for
    env.businesses = [...env.businesses, { id: 2, name: 'Second', slug: 'second', open: true, featured: true }]
    view.rerender(
      <>
        <HomeExplore onFindBusiness={vi.fn()} />
        <Route path='*' render={() => null} />
      </>
    )
    expect(await view.findByRole('button', { name: /Soup/ })).toBeInTheDocument()
    release()
    expect(await view.findByRole('button', { name: /Birria Tacos/ })).toBeInTheDocument()
  })

  it('the skeletons still to come keep their place as the cards arrive (the page does not see one move down the list)', async () => {
    env.order = LOCATED
    const releases = {}
    ;[1, 2].forEach((id) => { env.gates[id] = new Promise((resolve) => { releases[id] = resolve }) })
    env.businesses = [1, 2, 3].map((id) => ({ id, name: `Store ${id}`, slug: `s${id}`, open: true, featured: true }))
    env.products = Object.fromEntries([1, 2, 3].map((id) => [id, { featured: [{ id: id * 10, category_id: 4, name: `Dish ${id}`, price: 5, images: 'https://img.test/d.jpg' }] }]))
    const view = page()
    // the store 3 answered first: its card leads and two skeletons are left, one per place still to fill
    await view.findByRole('button', { name: /Dish 3/ })
    const skeletons = () => [...view.container.querySelectorAll('[aria-busy] > article[aria-hidden]')]
    expect(skeletons()).toHaveLength(2)
    const last = skeletons()[1]
    releases[1]()
    await view.findByRole('button', { name: /Dish 1/ })
    // the last place keeps the node it had: the one that stayed is not the first skeleton moved down
    expect(skeletons()).toHaveLength(1)
    expect(skeletons()[0]).toBe(last)
    releases[2]()
    await view.findByRole('button', { name: /Dish 2/ })
    expect(skeletons()).toHaveLength(0)
  })

  it('the sign-in link is the home\'s login_account section, and its dialog gets the notification state', async () => {
    env.width = 400
    const notificationState = { current: 'x' }
    const shown = page({ notificationState })
    await shown.findByRole('button', { name: /Type 1/ })
    fireEvent.click(shown.getByRole('button', { name: 'Log in' }))
    await shown.findByTestId('login-form')
    expect(env.loginProps.notificationState).toBe(notificationState)
    shown.unmount()

    const hidden = page({
      theme: themeWithValues((values) => {
        values.pages.home = { footer: null, sections: [{ key: 'login_account', visible: false }] }
        return values
      })
    })
    await hidden.findByRole('button', { name: /Type 1/ })
    expect(hidden.queryByRole('button', { name: 'Log in' })).toBeNull()
  })

  it('a guest has no "Order again"', async () => {
    const view = page()
    await view.findByRole('button', { name: /Type 1/ })
    expect(view.queryByText('Order again')).toBeNull()
  })

  it('draws no mosaic when there are no types or the request fails; the head and the address stay', async () => {
    global.fetch = vi.fn(async () => ({ json: async () => ({ error: true, result: ['x'] }) }))
    const view = page()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(view.container.querySelector('[data-doc-section="website-home-explore-types"]')).toBeNull()
    expect(view.getByRole('heading', { level: 1 })).toBeInTheDocument()
  })
})
