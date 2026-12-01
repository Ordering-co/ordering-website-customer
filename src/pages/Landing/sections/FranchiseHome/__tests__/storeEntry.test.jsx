import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { act, fireEvent, renderHook, screen, waitFor } from '@testing-library/react'
import { ThemeProvider } from 'styled-components'
import { Route } from 'react-router-dom'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../../../ui/src/styles/__tests__/themeTestUtils'
import { storeOrderPath, storeSelectorPath, useRememberedStore, useStoreSelector } from '../storeEntry'

// the order's `changeType`, which `open` calls for a type the project allows
const order = vi.hoisted(() => ({ changeType: vi.fn(() => Promise.resolve()) }))
vi.mock('~components/contexts/OrderContext', () => ({ OrderContext: { Provider: ({ children }) => children }, useOrder: () => [{ options: {} }, order] }))

// the project's configs (the Mapbox token the typed address is placed with) and Mapbox's answer for it
const project = vi.hoisted(() => ({ configs: [{ configs: { order_types_allowed: { value: '1|2' }, map_box_token: { value: 'tk' } } }], geocode: vi.fn() }))
vi.mock('~components/contexts/ConfigContext', () => ({ useConfig: () => project.configs }))
vi.mock('~/utils/mapboxForwardGeocode', () => ({ geocodeMapbox: (...args) => project.geocode(...args) }))

// the store the selector saved  and the franchise's stores
const remembered = vi.hoisted(() => ({ chosen: null, stores: undefined }))
vi.mock('~ui/src/components/Header/franchiseChip', () => ({ useChosenStore: () => remembered.chosen }))
vi.mock('../../../useFranchiseStores', () => ({ useFranchiseStores: () => ({ data: remembered.stores }) }))

const fullWebsite = themeWithValues((values) => { values.site = { ...values.site, experience: 'full_website' } })
const menuOnly = themeWithValues((values) => { values.site = { ...values.site, experience: 'ordering_only' } })
const Where = () => <Route path='*' render={({ location }) => <output data-testid='where'>{location.pathname + location.search}</output>} />

describe('storeSelectorPath', () => {
  it('is the menu\'s path (the selector of the franchise), /order on a full website and / otherwise', () => {
    expect(storeSelectorPath(fullWebsite, {})).toBe('/order')
    expect(storeSelectorPath(menuOnly, {})).toBe('/')
  })

  it('carries the order type as the app reads it when a page loads (`order_type`, the id) and the point as `lat` and `lng`', () => {
    expect(storeSelectorPath(fullWebsite, {}, { orderType: 'delivery' })).toBe('/order?order_type=1')
    expect(storeSelectorPath(fullWebsite, {}, { orderType: 'pickup' })).toBe('/order?order_type=2')
    expect(storeSelectorPath(fullWebsite, {}, { orderType: 'pickup', location: { lat: 29.76, lng: -95.37 } })).toBe('/order?order_type=2&lat=29.76&lng=-95.37')
    expect(storeSelectorPath(fullWebsite, {}, { location: { lat: 29.76, lng: -95.37 } })).toBe('/order?lat=29.76&lng=-95.37')
  })

  it('carries the typed address or ZIP as `address` (trimmed) beside the type, and the point when it has one', () => {
    expect(storeSelectorPath(fullWebsite, {}, { orderType: 'pickup', address: ' 77375 ' })).toBe('/order?order_type=2&address=77375')
    expect(storeSelectorPath(fullWebsite, {}, { address: '14277 Kuykendahl Rd, Tomball' })).toBe('/order?address=14277+Kuykendahl+Rd%2C+Tomball')
    expect(storeSelectorPath(fullWebsite, {}, { orderType: 'delivery', address: '77375', location: { lat: 30.09, lng: -95.62 } })).toBe('/order?order_type=1&address=77375&lat=30.09&lng=-95.62')
    expect(storeSelectorPath(fullWebsite, {}, { address: '   ' })).toBe('/order')
  })

  it('does not write what nobody reads: an unknown type, a point that is not one', () => {
    expect(storeSelectorPath(fullWebsite, {}, { orderType: 'eatin' })).toBe('/order')
    expect(storeSelectorPath(fullWebsite, {}, { orderType: 'delivery', location: { lat: 0, lng: 0 } })).toBe('/order?order_type=1')
    expect(storeSelectorPath(fullWebsite, {}, { location: { lat: 'x', lng: null } })).toBe('/order')
  })
})

describe('useStoreSelector', () => {
  const Probe = ({ options }) => {
    const selector = useStoreSelector()
    return (
      <>
        <a href={selector.href} onClick={selector.onLinkClick}>link</a>
        <button type='button' onClick={() => selector.open(options)}>open</button>
      </>
    )
  }
  const draw = (options) => renderWithProviders(<><Probe options={options} /><Where /></>, { theme: fullWebsite })

  it('open navigates inside the app with the type and the point, and sets the type of the order when the project allows it', async () => {
    order.changeType.mockClear()
    draw({ orderType: 'pickup', location: { lat: 29.76, lng: -95.37 } })
    fireEvent.click(screen.getByRole('button', { name: 'open' }))
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/order?order_type=2&lat=29.76&lng=-95.37'))
    expect(order.changeType).toHaveBeenCalledWith(2)
  })

  it('open waits for the order\'s changeType before it navigates, and navigates even if it fails', async () => {
    let finish
    order.changeType.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve }))
    draw({ orderType: 'pickup' })
    fireEvent.click(screen.getByRole('button', { name: 'open' }))
    await act(async () => { await Promise.resolve() })
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/$/)
    await act(async () => { finish() })
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/order?order_type=2'))
    order.changeType.mockImplementationOnce(() => Promise.reject(new Error('boom')))
    fireEvent.click(screen.getByRole('button', { name: 'open' }))
    await waitFor(() => expect(order.changeType).toHaveBeenCalledTimes(2))
  })

  it('open without a type or an address still goes to the selector, and leaves the order\'s type alone', async () => {
    order.changeType.mockClear()
    project.geocode.mockClear()
    draw({})
    fireEvent.click(screen.getByRole('button', { name: 'open' }))
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent(/^\/order$/))
    expect(order.changeType).not.toHaveBeenCalled()
    expect(project.geocode).not.toHaveBeenCalled()
  })

  it('open with a ZIP and Pickup goes to the selector with the type, the text and the point Mapbox places it at', async () => {
    project.geocode.mockClear()
    project.geocode.mockResolvedValueOnce({ lat: 30.09, lng: -95.62 })
    draw({ orderType: 'pickup', address: '77375' })
    fireEvent.click(screen.getByRole('button', { name: 'open' }))
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/order?order_type=2&address=77375&lat=30.09&lng=-95.62'))
    expect(project.geocode).toHaveBeenCalledWith('77375', { token: 'tk' })
  })

  it('open with an address Mapbox cannot place (or no token) still goes with the type and the text', async () => {
    project.geocode.mockResolvedValueOnce(null)
    draw({ orderType: 'pickup', address: '77375' })
    fireEvent.click(screen.getByRole('button', { name: 'open' }))
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent(/^\/order\?order_type=2&address=77375$/))
  })

  it('open with the browser\'s position does not geocode: the position is the point', async () => {
    project.geocode.mockClear()
    draw({ location: { lat: 29.76, lng: -95.37 } })
    fireEvent.click(screen.getByRole('button', { name: 'open' }))
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/order?lat=29.76&lng=-95.37'))
    expect(project.geocode).not.toHaveBeenCalled()
  })

  it('a plain click on its link navigates inside the app; a click for a new tab is the browser\'s', () => {
    draw({})
    const link = screen.getByRole('link', { name: 'link' })
    expect(link).toHaveAttribute('href', '/order') // the selector's path, the link's own address for a new tab
    const left = []
    const spy = (event) => { left.push(event.defaultPrevented); event.preventDefault() }
    document.addEventListener('click', spy)
    fireEvent.click(link, { ctrlKey: true })
    expect(screen.getByTestId('where')).toHaveTextContent('/')
    fireEvent.click(link)
    document.removeEventListener('click', spy)
    expect(left).toEqual([false, true])
    expect(screen.getByTestId('where')).toHaveTextContent('/order')
  })
})

describe('useRememberedStore', () => {
  const remember = (theme = fullWebsite) => renderHook(() => useRememberedStore(), { wrapper: ({ children }) => <ThemeProvider theme={theme}>{children}</ThemeProvider> }).result.current
  const stores = [{ id: 7, name: 'Warren – Hoover Rd' }, { id: 9, name: 'Troy – Rochester Rd' }]

  it('is the franchise\'s store the selector saved', () => {
    Object.assign(remembered, { chosen: { id: '9', slug: 'troy', name: 'Troy', type: 2 }, stores })
    expect(remember()).toBe(stores[1])
  })

  it('is null with no saved store, while the stores load, or when the saved one is not the franchise\'s any more', () => {
    Object.assign(remembered, { chosen: null, stores })
    expect(remember()).toBeNull()
    Object.assign(remembered, { chosen: { id: 7 }, stores: undefined })
    expect(remember()).toBeNull()
    Object.assign(remembered, { chosen: { id: 42 }, stores })
    expect(remember()).toBeNull()
  })
})

describe('storeOrderPath', () => {
  it('is the store\'s own address in the site\'s template, and /store/<slug> where the menu\'s /order would be the store\'s', () => {
    const site = { business_url_template: '/:business_slug' }
    expect(storeOrderPath(fullWebsite, site, { slug: 'downtown' })).toBe('/downtown')
    expect(storeOrderPath(fullWebsite, site, { slug: 'order' })).toBe('/store/order')
    expect(storeOrderPath(fullWebsite, { business_url_template: '/store/:business_slug' }, { slug: 'katy' })).toBe('/store/katy')
    expect(storeOrderPath(fullWebsite, undefined, { slug: 'katy' })).toBe('/store/katy')
  })
})
