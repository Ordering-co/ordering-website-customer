import React from 'react'
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { act } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { orderWithAddressFixture } from '../../__tests__/helpers/shellTestMocks'
import { Header } from '../index'
import { ORDER_CONTEXT_DOCK_EVENT } from '../orderContextDock'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { themedScroll } from './scrollTheme'

// the header's moment (the control in its row and the chip's label) follows the one preorder rule
// (src/utils/preorder.js): catering always, another type the setting, an absent setting being off
const windowSize = vi.hoisted(() => ({ width: 1100, height: 900 }))
const state = vi.hoisted(() => ({ type: 1, preorder: '1' }))
vi.mock('~ui/hooks/useWindowSize', () => ({ useWindowSize: () => windowSize }))
vi.mock('~ui/utils', () => ({
  getDistance: () => 0,
  getCateringValues: () => ({}),
  getTraduction: (_key, fallback) => fallback
}))
vi.mock('../../../../config', () => ({ default: { franchiseSlug: null, businessSlug: null } }))
vi.mock('~ui/src/components/LanguageSelector', () => ({ LanguageSelector: () => null }))
vi.mock('~ui/src/components/HeaderOption', () => ({ HeaderOption: () => null }))
vi.mock('~ui/src/components/AddressOrderType', () => ({ AddressOrderType: () => <div data-testid='address-order-type' /> }))
vi.mock('@loadable/component', () => ({ default: () => () => null }))
vi.mock('~components/contexts/EventContext', () => ({ useEvent: () => [{ emit: vi.fn(), on: vi.fn(), off: vi.fn() }] }))
vi.mock('~components/contexts/SessionContext', () => ({ useSession: () => [{ auth: false, user: null }, { login: vi.fn() }] }))
vi.mock('~components/contexts/OrderContext', () => ({
  useOrder: () => [{ ...orderWithAddressFixture, options: { ...orderWithAddressFixture.options, type: state.type } }, { refreshOrderOptions: vi.fn() }]
}))
vi.mock('~components/contexts/CustomerContext', () => ({
  useCustomer: () => [{ user: null, loading: false }, { deleteUserCustomer: vi.fn() }]
}))
vi.mock('~components/contexts/ConfigContext', () => ({
  useConfig: () => [{
    configs: {
      ...(state.preorder === undefined ? {} : { preorder_status_enabled: { value: state.preorder } }),
      order_types_allowed: { value: '1,2' }
    }
  }]
}))

const dockOut = (out) => act(() => {
  window.dispatchEvent(new CustomEvent(ORDER_CONTEXT_DOCK_EVENT, { detail: { out } }))
})

const render = (theme) => renderWithProviders(
  <Header isHome={false} location={{ pathname: '/search' }} />,
  { initialEntries: ['/search'], routePath: '/search', theme }
)

// the moment of the row (from 1024px) and the chip's label (under it), the chip being the moment once the theme hides the address
const rowMoment = (type, preorder) => {
  state.type = type
  state.preorder = preorder
  windowSize.width = 1100
  const view = render(themedScroll('fixed'))
  const shown = !!view.queryByRole('button', { name: /ASAP/ })
  view.unmount()
  return shown
}
const chipMoment = (type, preorder) => {
  state.type = type
  state.preorder = preorder
  windowSize.width = 800
  const view = render(themeWithValues((values) => {
    values.visibility['order_context.address'] = false
    return values
  }))
  dockOut(true)
  const shown = !!view.queryByRole('button', { name: 'Your order: ASAP' })
  view.unmount()
  return shown
}

describe('the header\'s moment and the preorder setting ', () => {
  beforeEach(() => {
    Object.defineProperty(global.navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: vi.fn() } })
  })
  afterEach(() => {
    dockOut(false)
    state.type = 1
    state.preorder = '1'
  })

  it.each([7, 8])('catering (type %i) shows the moment with the setting off, in the row and in the chip', (type) => {
    expect(rowMoment(type, '0')).toBe(true)
    expect(chipMoment(type, '0')).toBe(true)
  })

  it('another type with the setting off hides the moment, in the row and in the chip', () => {
    expect(rowMoment(1, '0')).toBe(false)
    expect(chipMoment(1, '0')).toBe(false)
    expect(rowMoment(2, '0')).toBe(false)
  })

  it('another type with the setting absent hides it as well (it was shown before)', () => {
    expect(rowMoment(1, undefined)).toBe(false)
    expect(chipMoment(1, undefined)).toBe(false)
  })

  it('another type with the setting on shows it', () => {
    expect(rowMoment(1, '1')).toBe(true)
    expect(chipMoment(1, '1')).toBe(true)
  })
})
