import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent } from '@testing-library/react'
import { Route } from 'react-router-dom'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { Header } from '../index'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { clearChosenStore, saveChosenStore } from '../../../../../utils/franchiseStore'

// The header's chip on a franchise's site : the chosen store, always there, "Choose your location" without one
const windowSize = vi.hoisted(() => ({ width: 800, height: 900 }))
const order = vi.hoisted(() => ({ type: 2 }))
vi.mock('~ui/hooks/useWindowSize', () => ({ useWindowSize: () => windowSize }))
vi.mock('~ui/utils', () => ({
  getDistance: () => 0,
  getCateringValues: () => ({}),
  getTraduction: (_key, fallback) => fallback
}))
vi.mock('../../../../config', () => ({ default: { franchiseSlug: null, businessSlug: null } }))
vi.mock('~ui/src/components/LanguageSelector', () => ({ LanguageSelector: ({ compact }) => <i data-testid='language' data-compact={String(!!compact)} /> }))
vi.mock('~ui/src/components/HeaderOption', () => ({ HeaderOption: () => null }))
vi.mock('~ui/src/components/AddressOrderType', () => ({ AddressOrderType: () => null }))
vi.mock('@loadable/component', () => ({ default: () => () => null }))
vi.mock('~components/contexts/EventContext', () => ({ useEvent: () => [{ emit: vi.fn(), on: vi.fn(), off: vi.fn() }] }))
vi.mock('~components/contexts/SessionContext', () => ({ useSession: () => [{ auth: false, user: null }, { login: vi.fn() }] }))
vi.mock('~components/contexts/OrderContext', () => ({
  useOrder: () => [{ options: { type: order.type, address: { address: '123 Main St' }, moment: null }, carts: {} }, { refreshOrderOptions: vi.fn() }]
}))
vi.mock('~components/contexts/CustomerContext', () => ({
  useCustomer: () => [{ user: null, loading: false }, { deleteUserCustomer: vi.fn() }]
}))
vi.mock('~components/contexts/ConfigContext', () => ({
  useConfig: () => [{ configs: { preorder_status_enabled: { value: '1' }, order_types_allowed: { value: '1,2' } } }]
}))

const franchiseTheme = (experience = 'full_website') => themeWithValues((values) => {
  values.site = { ...values.site, mode: 'franchise', franchise_id: 7, experience }
  return values
})
const warren = { id: 4, slug: 'warren-hoover-rd', name: 'Warren – Hoover Rd' }
const chip = (view) => view.queryByRole('button', { name: /^Your order:/ })

let seen
const renderHeader = (theme = franchiseTheme()) => {
  seen = []
  return renderWithProviders(
    <>
      <Header isHome={false} location={{ pathname: '/order' }} />
      <Route render={({ location }) => { seen.push(`${location.pathname}${location.search}`); return null }} />
    </>,
    { initialEntries: ['/order'], theme }
  )
}

describe('the header\'s chip on a franchise\'s site', () => {
  beforeEach(() => {
    order.type = 2
    window.localStorage.clear()
    Object.defineProperty(global.navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: vi.fn() } })
  })
  afterEach(() => window.localStorage.clear())

  it('says the order type and the chosen store, without waiting for the docked bar to leave the view', () => {
    saveChosenStore(7, warren, 2)
    const view = renderHeader()
    expect(chip(view)).toHaveAttribute('aria-label', 'Your order: Pickup · Warren – Hoover Rd')
    expect(chip(view)).toHaveAttribute('aria-haspopup', 'dialog')
  })

  it('follows the order type and the store: Delivery, then another store, then none', () => {
    saveChosenStore(7, warren, 2)
    const view = renderHeader()
    order.type = 1
    view.rerender(<Header isHome={false} location={{ pathname: '/order' }} />)
    expect(chip(view)).toHaveAttribute('aria-label', 'Your order: Delivery · Warren – Hoover Rd')
    act(() => saveChosenStore(7, { id: 9, slug: 'troy', name: 'Troy' }, 1))
    expect(chip(view)).toHaveAttribute('aria-label', 'Your order: Delivery · Troy')
    act(() => clearChosenStore(7))
    expect(chip(view)).toHaveAttribute('aria-label', 'Your order: Choose your location')
  })

  it.each([
    ['full_website', '/order?change_store=1'],
    ['store_only', '/?change_store=1']
  ])('%s, without a store: "Choose your location" takes the visitor to the selector', (experience, path) => {
    const view = renderHeader(franchiseTheme(experience))
    expect(chip(view)).toHaveTextContent('Choose your location')
    expect(chip(view)).not.toHaveAttribute('aria-haspopup')
    fireEvent.click(chip(view))
    expect(seen.at(-1)).toBe(path)
  })

  it('on the selector itself (the home) the chip is there, and without a store it brings the selector into view instead of navigating', () => {
    seen = []
    const selector = document.createElement('div')
    selector.setAttribute('data-doc-section', 'store-selector-root')
    selector.scrollIntoView = vi.fn()
    document.body.append(selector)
    const view = renderWithProviders(
      <>
        <Header isHome location={{ pathname: '/order' }} />
        <Route render={({ location }) => { seen.push(`${location.pathname}${location.search}`); return null }} />
      </>,
      { initialEntries: ['/order'], theme: franchiseTheme() }
    )
    expect(chip(view)).toHaveTextContent('Choose your location')
    fireEvent.click(chip(view))
    expect(selector.scrollIntoView).toHaveBeenCalled()
    expect(seen).toEqual(['/order'])
    selector.remove()
  })

  it('on the home, without a selector on the page, and without a store the chip navigates to the selector', () => {
    seen = []
    const view = renderWithProviders(
      <>
        <Header isHome location={{ pathname: '/order' }} />
        <Route render={({ location }) => { seen.push(`${location.pathname}${location.search}`); return null }} />
      </>,
      { initialEntries: ['/home'], theme: franchiseTheme() }
    )
    expect(document.querySelector('[data-doc-section="store-selector-root"]')).toBeNull()
    fireEvent.click(chip(view))
    expect(seen.at(-1)).toBe('/order?change_store=1')
  })

  it.each([
    ['full_website', 'a Full Website\'s franchise home'],
    ['store_only', 'Online Ordering Only\'s menu route, the store selector']
  ])('%s: the logo goes to "/" (%s), not to the listing by the order\'s address', (experience) => {
    seen = []
    const theme = themeWithValues((values) => {
      values.site = { ...values.site, mode: 'franchise', franchise_id: 7, experience }
      values.images.logotype = 'https://cdn.test/logo.png'
      return values
    })
    const view = renderWithProviders(
      <>
        {/* (the App no longer hands a franchise the listing as the logo's target; the Header does not depend on it) */}
        <Header isHome={false} location={{ pathname: '/store/warren' }} logoHomeTarget={{ page: 'search' }} />
        <Route render={({ location }) => { seen.push(`${location.pathname}${location.search}`); return null }} />
      </>,
      { initialEntries: ['/store/warren'], theme }
    )
    fireEvent.click(view.getAllByAltText('Logo')[0].parentElement)
    expect(seen.at(-1)).toBe('/')
  })

  it('a site that is not a franchise has no chip on the home', () => {
    const view = renderWithProviders(<Header isHome location={{ pathname: '/order' }} />, { initialEntries: ['/order'], theme: themeWithValues() })
    expect(chip(view)).toBeNull()
  })

  // the language select shows its arrow only (`compact`) on a franchise's phone, nowhere else
  it('asks for the compact language select only on a franchise under the phone breakpoint', () => {
    const compact = (view) => view.container.querySelector('[data-testid=language]').dataset.compact
    windowSize.width = 390
    expect(compact(renderHeader())).toBe('true')
    expect(compact(renderHeader(themeWithValues()))).toBe('false')
    windowSize.width = 800
    expect(compact(renderHeader())).toBe('false')
  })

  it('a site that is not a franchise has no chip until the docked bar leaves the view', () => {
    saveChosenStore(7, warren, 2)
    expect(chip(renderHeader(themeWithValues()))).toBeNull()
  })
})
