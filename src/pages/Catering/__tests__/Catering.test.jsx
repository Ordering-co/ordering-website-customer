import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useLocation } from 'react-router-dom'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../ui/src/styles/__tests__/themeTestUtils'
import { franchiseFetch, urlsOf } from '../../Landing/__tests__/landingFixtures'
import { resetStoreLandingCache } from '../../Landing/useStoreLanding'
import { MAX_PER_CATEGORY, cateringDishes } from '../../Landing/templates/editorial/text'
import { innerPageOf } from '../../InnerPages/routes'
import { CateringPage } from '../index'

vi.mock('~components/contexts/ApiContext', async () => {
  const { api } = await import('../../Landing/__tests__/landingFixtures')
  return { useApi: () => [api] }
})
vi.mock('~components/contexts/ConfigContext', () => ({ useConfig: () => [{ configs: {} }] }))
const order = vi.hoisted(() => ({ state: {}, changeType: vi.fn(() => Promise.resolve()) }))
vi.mock('~components/contexts/OrderContext', () => ({ useOrder: () => [order.state, { changeType: order.changeType }] }))

vi.mock('~ui/src/components/Overlay/lazyOverlay', () => ({
  LazyDialog: ({ open, title, children }) => (open ? <div role='dialog' aria-label={title}>{children}</div> : null)
}))

const dish = (id, category, name, extra = {}) => ({ id, name, price: 10 + id, images: `https://img.test/${id}.jpg`, slug: `dish-${id}`, category_id: category, ...extra })
const products = [
  dish(1, 10, 'Round Pizza 14"'),
  dish(2, 10, '24 Pc Party Tray Pizza'),
  dish(3, 11, 'Italian Sub 24"'),
  dish(4, 12, 'Meal for the whole family', { images: null })
]
const categories = [{ id: 10, name: 'Pizza', rank: 1 }, { id: 11, name: 'Subs', rank: 2 }, { id: 12, name: 'Party Packs', rank: 3 }]
const answer = (result, status = 200) => ({ ok: status < 300, status, json: async () => ({ error: status >= 300, result }) })

let page = null
const setup = () => {
  const read = franchiseFetch({ products })
  global.fetch = vi.fn(async (url) => {
    const path = String(url).split('?')[0]
    if (path.endsWith('/site_content/pages/catering')) return page ? answer(page) : answer(['not found'], 404)
    return path.endsWith('/categories') ? answer(categories) : read(url)
  })
}

const theme = themeWithValues((values) => {
  values.site = { ...values.site, mode: 'franchise', experience: 'full_website', franchise_id: 7, franchise_slug: '7', name: 'Lupita Group' }
  values.components.landing.base.franchise_home = 'editorial'
  return values
})

let location
const Probe = () => { location = useLocation(); return null }
const render = () => renderWithProviders(<><CateringPage /><Probe /></>, { theme, initialEntries: ['/catering'] })
const addButton = (name) => screen.findByRole('button', { name: `Add ${name}` })

beforeEach(() => {
  resetStoreLandingCache()
  window.localStorage.clear()
  order.state = {}
  page = null
  setup()
})

describe('cateringDishes', () => {
  const photo = (id, name) => ({ id, name, image: `${id}.jpg` })

  it('takes a group category whole, the others only by a name that says it is for a group', () => {
    const menu = [
      { name: 'Pizza', dishes: [photo(1, 'Round Pizza 14"'), photo(2, '24 Pc Party Tray'), photo(3, 'Deep Dish XL 16PC'), photo(4, '8PC Large Pizza'), { id: 5, name: 'Family Tray', image: null }] },
      { name: 'Subs', dishes: [photo(6, 'Italian Sub 24"'), photo(7, 'Italian Sub 12"')] },
      { name: 'Salads', dishes: [photo(8, 'Large Greek Salad'), photo(9, 'Greek Salad'), photo(10, '10 Piece Wings')] },
      { name: 'Party Packs', dishes: [{ id: 11, name: 'Meal Deal', image: null }] }
    ]
    expect(cateringDishes(menu, []).map((item) => item.id)).toEqual([2, 3, 6, 8, 11])
  })

  it('caps the dishes taken by name, never a group category; photos first and each dish once', () => {
    const salads = [1, 2, 3, 4, 5].map((id) => photo(id, `Large Salad ${id} salad`))
    const trays = [30, 31, 32, 33].map((id) => photo(id, `Box ${id}`))
    const deals = [{ name: 'Combos', dishes: [{ id: 20, name: 'No photo', image: null }, photo(21, 'Combo')] }]
    const shown = cateringDishes([{ name: 'Salads', dishes: salads }, { name: 'Party Trays', dishes: [...trays, salads[0]] }], deals)
    expect(shown.map((item) => item.id)).toEqual([...salads.slice(0, MAX_PER_CATEGORY).map((item) => item.id), 30, 31, 32, 33, 21, 20])
  })

  it('is empty without a menu', () => {
    expect(cateringDishes(null, null)).toEqual([])
  })
})

describe('innerPageOf /catering', () => {
  it('is `/catering` of a franchise\'s full website only (elsewhere it may be a store)', () => {
    expect(innerPageOf('/catering', theme, {})).toBe('/catering')
    expect(innerPageOf('/catering/', theme, {})).toBe('/catering')
    expect(innerPageOf('/catering/menu', theme, {})).toBeNull()
    const brand = themeWithValues((values) => { values.site = { ...theme.values.site, experience: 'ordering_only' }; return values })
    expect(innerPageOf('/catering', brand, {})).toBeNull()
  })
})

describe('CateringPage', () => {
  it('lists the main store\'s trays with the menu\'s prices and nothing it has no data for', async () => {
    render()
    expect(await addButton('24 Pc Party Tray Pizza')).toBeInTheDocument()
    const main = screen.getByRole('main')
    expect(within(main).getByRole('heading', { level: 1, name: 'Feed the whole crew' })).toBeInTheDocument()
    expect(within(main).queryByText('Round Pizza 14"')).toBeNull()
    expect(within(main).getByText(/Prices from the menu of Downtown/)).toBeInTheDocument()
    expect(within(main).queryByRole('link', { name: 'Ask for a quote' })).toBeNull()
    expect(main.querySelector('[data-page-section]')).toBeNull()
    // the chosen home's header and footer, not the Editorial ones
    expect(document.querySelector('[data-landing-chrome="header"]')).not.toBeNull()
    expect(document.querySelector('[data-landing-chrome="footer"]')).not.toBeNull()
    expect(main.textContent).not.toMatch(/Example|Serves about/)
  })

  it('asks for the store before it adds, when the visitor chose none', async () => {
    render()
    fireEvent.click(await addButton('24 Pc Party Tray Pizza'))
    expect(screen.getByRole('alert')).toHaveTextContent('Choose your store to add this to your order.')
    expect(location.pathname).toBe('/catering')
  })

  it('reads the remembered store\'s menu and opens the dish on that store\'s page', async () => {
    window.localStorage.setItem('franchise_store:7', JSON.stringify({ id: 9, slug: 'katy', name: 'Katy' }))
    render()
    fireEvent.click(await addButton('24 Pc Party Tray Pizza'))
    await waitFor(() => expect(location.pathname).toBe('/store/katy'))
    expect(location.state.franchiseProductTarget).toEqual({ businessSlug: 'katy', categoryId: 10, productId: 2 })
    expect(urlsOf(global.fetch, '/products').some((url) => url.includes('business/9/'))).toBe(true)
  })

  it('asks first when the order has products of another store, and carries the dish when the visitor changes', async () => {
    window.localStorage.setItem('franchise_store:7', JSON.stringify({ id: 9, slug: 'katy', name: 'Katy' }))
    order.state = { carts: { 'businessId:2': { business_id: 2, uuid: 'a', products: [{ id: 1, quantity: 1 }] } } }
    render()
    fireEvent.click(await addButton('24 Pc Party Tray Pizza'))
    const dialog = await screen.findByRole('dialog', { name: 'Change location?' })
    expect(location.pathname).toBe('/catering')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Change store' }))
    await waitFor(() => expect(location.pathname).toBe('/store/katy'))
    expect(location.state.franchiseProductTarget.productId).toBe(2)
  })

  it('paints the sections of the "catering" custom page, with the way to the quote form', async () => {
    page = { slug: 'catering', name: 'Catering', sections: [{ id: 'q', type: 'form', order: 1, visible: true, settings: { form_type: 'catering' }, text: { title: 'Big event?' } }] }
    render()
    expect(await screen.findByRole('link', { name: 'Ask for a quote' })).toHaveAttribute('href', '#catering-quote')
    expect(document.querySelector('#catering-quote [data-page-section="form"]')).not.toBeNull()
  })
})
