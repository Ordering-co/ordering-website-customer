import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, within } from '@testing-library/react'
import { Route } from 'react-router-dom'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { cssFor, themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { HomeBusinessTypes } from '../index'

const env = vi.hoisted(() => ({ order: { options: { type: 1, address: {} }, loading: false, carts: {} }, types: { loading: false, error: null, types: [] } }))
vi.mock('~components/contexts/OrderContext', () => ({
  useOrder: () => [env.order, {}]
}))
// the controller is the real one; only the request under it answers from here
vi.mock('~components/contexts/ApiContext', () => ({
  useApi: () => [{ root: 'https://api.test', appId: 'a', appInternalName: 'website' }]
}))
vi.mock('~components/contexts/WebsocketContext', () => ({ useWebsocket: () => ({ getId: () => 's' }) }))
vi.mock('~ui/src/components/AddressSheet/LazyAddressSheet', () => ({
  LazyAddressSheet: ({ open, onSelected, onClose }) => (open
    ? <div role='dialog' aria-label='Address sheet'><button type='button' onClick={() => onSelected({ location: { lat: 4, lng: 5 } })}>pick</button><button type='button' onClick={onClose}>dismiss</button></div>
    : null)
}))

const TYPES = [
  { id: 1, name: 'Food', enabled: true, image: 'https://img.test/food.jpg' },
  { id: 37, name: 'Grocery Store', enabled: true, image: null },
  { id: 9, name: 'Hidden', enabled: false, image: null }
]

const answer = (types) => {
  global.fetch = vi.fn(async () => ({ json: async () => ({ error: false, result: types }) }))
}

const page = (theme) => renderWithProviders(
  <>
    <HomeBusinessTypes />
    <Route path='*' render={({ location }) => <span data-testid='path'>{location.pathname + location.search}</span>} />
  </>,
  theme ? { theme } : {}
)

describe('HomeBusinessTypes (home section "What are you in the mood for?")', () => {
  beforeEach(() => {
    env.order = { options: { type: 1, address: {} }, loading: false, carts: {} }
    answer(TYPES)
  })

  it('titles the section and offers the enabled types with their image, or their two initials', async () => {
    const view = page()
    expect(await view.findByRole('heading', { level: 2, name: 'What are you in the mood for?' })).toBeInTheDocument()
    const grocery = await view.findByRole('button', { name: /Grocery Store/ })
    expect(grocery).toHaveTextContent('GS')
    expect(view.getByRole('button', { name: /Food/ }).querySelector('img')).not.toBeNull()
    expect(view.queryByText('Hidden')).toBeNull()
    // there is no "All" tile: the field above leads to every store
    expect(view.queryByRole('button', { name: /^All/ })).toBeNull()
  })

  it('a franchise\'s site has no section of store types (its listing is that franchise\'s own stores) and asks for none', async () => {
    const franchise = themeWithValues((values) => {
      values.site = { ...values.site, mode: 'franchise', franchise_id: 7 }
      return values
    })
    const view = page(franchise)
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(view.queryByRole('heading', { level: 2 })).toBeNull()
    expect(global.fetch).not.toHaveBeenCalled()
  })

  it('the section is centered and capped on a big screen, not edge to edge', async () => {
    const view = page()
    await view.findByRole('heading', { level: 2 })
    const css = cssFor(view.container.querySelector('[data-doc-section="website-home-business-types"]')).replace(/\s+/g, '')
    expect(css).toContain('max-width:min(100%,150ch);')
    expect(css).toContain('margin-inline:auto;')
  })

  it('with an address, a type goes to the listing filtered by it', async () => {
    env.order = { options: { type: 1, address: { address: '1 Main', location: { lat: 1, lng: 2 } } }, loading: false, carts: {} }
    const view = page()
    fireEvent.click(await view.findByRole('button', { name: /Grocery Store/ }))
    expect(view.getByTestId('path')).toHaveTextContent('/search?business_type=37')
    // the types asked for are those with stores at the order's address (the API decides which)
    expect(decodeURIComponent(String(global.fetch.mock.calls[0][0]))).toContain('"lat":1,"lng":2')
  })

  it('without an address it asks for it first (the sheet) and goes when one is chosen, carrying its place', async () => {
    const view = page()
    fireEvent.click(await view.findByRole('button', { name: /Food/ }))
    const sheet = view.getByRole('dialog', { name: 'Address sheet' })
    expect(view.getByTestId('path')).toHaveTextContent(/^\/$/)
    fireEvent.click(within(sheet).getByText('pick'))
    expect(view.getByTestId('path')).toHaveTextContent('/search?business_type=1&lat=4&lng=5')
  })

  it('closing the sheet leaves the customer where they were', async () => {
    const view = page()
    fireEvent.click(await view.findByRole('button', { name: /Food/ }))
    fireEvent.click(within(view.getByRole('dialog', { name: 'Address sheet' })).getByText('dismiss'))
    expect(view.queryByRole('dialog')).toBeNull()
    expect(view.getByTestId('path')).toHaveTextContent(/^\/$/)
  })

  it('draws nothing when there are no types or the request fails (no title over an empty row)', async () => {
    answer([])
    const empty = page()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(empty.queryByRole('heading', { level: 2 })).toBeNull()
    empty.unmount()
    global.fetch = vi.fn(async () => ({ json: async () => ({ error: true, result: ['x'] }) }))
    const failed = page()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(failed.queryByRole('heading', { level: 2 })).toBeNull()
  })
})
