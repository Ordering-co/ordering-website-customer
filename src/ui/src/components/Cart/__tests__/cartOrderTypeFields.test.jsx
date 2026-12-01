import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { businessFixture, cartFixture, productFixture } from '../../__tests__/helpers/cartTestMocks'
import { useConfig } from '~components/contexts/ConfigContext'
import { useOrder } from '~components/contexts/OrderContext'
import { resetOrderTypeCheckoutFieldsCache } from '~ui/hooks/useOrderTypeCheckoutFields'
import { Cart } from '../index'

// outside the checkout the cart decides coupon, comments and tip
// by the order type's fields (`/validation_field_order_types`), not the site's.
// The site (ValidationsFieldsContext) says everything is on: only the order
// type's fields can hide something here.
// the suite's stub hands `[[ordering]]`: here the API has a root to ask
vi.mock('~components/contexts/ApiContext', () => ({
  useApi: () => [{ root: 'https://api.example.test/v1/demo' }, {}]
}))
vi.mock('~components/contexts/CustomerContext', () => ({
  useCustomer: () => [{ user: { id: 42 } }]
}))
vi.mock('~components/contexts/ValidationsFieldsContext', () => ({
  useValidationFields: () => [{ fields: { checkout: { coupon: { enabled: true }, comments: { enabled: true }, driver_tip: { enabled: true } } } }]
}))
vi.mock('~ui/src/components/BusinessItemAccordion', () => ({ BusinessItemAccordion: ({ children }) => <div>{children}</div> }))
vi.mock('~ui/src/components/ProductItemAccordion', () => ({ ProductItemAccordion: () => null }))
vi.mock('~ui/src/components/CouponControl', () => ({ CouponControl: () => <div data-testid='coupon' /> }))
vi.mock('~ui/src/components/ProductForm', () => ({ ProductForm: () => null }))
vi.mock('~ui/src/components/UpsellingPage', () => ({ UpsellingPage: () => null }))
vi.mock('~ui/src/components/CartStoresListing', () => ({ CartStoresListing: () => null }))
vi.mock('~ui/src/components/DriverTips', () => ({ DriverTips: () => <div data-testid='driver-tips' /> }))
vi.mock('~ui/src/components/MomentContent', () => ({ MomentContent: () => null }))
vi.mock('~ui/src/components/ServiceForm', () => ({ ServiceForm: () => null }))
vi.mock('~ui/src/components/TaxInformation', () => ({ TaxInformation: () => null }))
vi.mock('~ui/src/components/TaxBillRows', () => ({ TaxBillRows: () => null }))
vi.mock('~ui/src/components/FeeBillRows', () => ({ FeeBillRows: () => null }))
vi.mock('~ui/src/components/RewardsBanner', () => ({ RewardsBanner: () => null }))
vi.mock('../CartStudentAlert', () => ({ CartStudentAlert: () => null }))

const cart = {
  ...cartFixture,
  business: businessFixture,
  valid_products: true,
  valid_schedule: true,
  valid_maximum: true,
  valid_minimum: true,
  valid_address: true,
  total: 9.5,
  status: 0,
  products: [{ ...productFixture, code: 'BRG-1' }],
  taxes: []
}

vi.mock('~components/components/Cart', () => ({
  Cart: ({ UIComponent, ...rest }) => (
    <UIComponent
      cart={cart}
      currentCartUuid='cart-1'
      isProducts
      clearCart={vi.fn()}
      changeQuantity={vi.fn()}
      getProductMax={vi.fn()}
      removeProduct={vi.fn()}
      isCartPending={false}
      {...rest}
    />
  )
}))

const field = (orderType, code, enabled) => ({
  order_type_id: orderType,
  enabled,
  required: false,
  required_with_guest: false,
  validation_field: { code, enabled: true, required: false }
})

// type 1: coupon and tip on, comments off; type 2: comments on, coupon and tip off
const apiFields = [
  field(1, 'coupon', true), field(1, 'comments', false), field(1, 'driver_tip', true),
  field(2, 'coupon', false), field(2, 'comments', true), field(2, 'driver_tip', false)
]

const shown = () => ({
  coupon: !!screen.queryByTestId('coupon'),
  comments: !!document.querySelector('table.comments'),
  tip: !!screen.queryByTestId('driver-tips')
})

describe('Cart: coupon, comments and tip by the order type\'s fields', () => {
  let orderState
  let configs
  let previous

  beforeEach(() => {
    resetOrderTypeCheckoutFieldsCache()
    global.fetch = vi.fn(() => Promise.resolve({ json: async () => ({ error: false, result: apiFields }) }))
    orderState = useOrder()[0]
    configs = useConfig()[0].configs
    previous = { options: orderState.options, tips: configs.driver_tip_options }
    orderState.options = { type: 1 }
    configs.driver_tip_options = { value: '[5,10]' }
  })

  afterEach(() => {
    orderState.options = previous.options
    configs.driver_tip_options = previous.tips
  })

  it('hides all three while the fields load, then shows what the order type enables', async () => {
    let answer
    global.fetch = vi.fn(() => new Promise((resolve) => { answer = () => resolve({ json: async () => ({ error: false, result: apiFields }) }) }))
    renderWithProviders(<Cart cart={cart} isCartPopover />)
    expect(shown()).toEqual({ coupon: false, comments: false, tip: false })
    answer()
    await waitFor(() => expect(shown()).toEqual({ coupon: true, comments: false, tip: true }))
  })

  it('type 1 shows coupon and tip, not comments; type 2 the opposite; the change asks nothing new', async () => {
    const { rerender } = renderWithProviders(<Cart cart={cart} isCartPopover />)
    await waitFor(() => expect(shown()).toEqual({ coupon: true, comments: false, tip: true }))

    orderState.options = { type: 2 }
    rerender(<Cart cart={cart} isCartPopover />)
    // type 2 takes no tip at all (not a delivery), whatever its field says
    expect(shown()).toEqual({ coupon: false, comments: true, tip: false })

    orderState.options = { type: 1 }
    rerender(<Cart cart={cart} isCartPopover />)
    expect(shown()).toEqual({ coupon: true, comments: false, tip: true })
    expect(global.fetch).toHaveBeenCalledTimes(1)
  })

  it('a type with no fields of its own shows none (as the checkout), though the site enables them', async () => {
    orderState.options = { type: 3 }
    renderWithProviders(<Cart cart={cart} isCartPopover />)
    await waitFor(() => expect(global.fetch).toHaveBeenCalled())
    await waitFor(() => expect(shown()).toEqual({ coupon: false, comments: false, tip: false }))
    expect(document.querySelector('table.comments')).toBeNull()
  })

  it('the tip rule by type of order stays: a delivery type whose field is off hides it', async () => {
    global.fetch = vi.fn(() => Promise.resolve({ json: async () => ({ error: false, result: [field(1, 'driver_tip', false), field(1, 'coupon', true), field(1, 'comments', true)] }) }))
    renderWithProviders(<Cart cart={cart} isCartPopover />)
    await waitFor(() => expect(shown()).toEqual({ coupon: true, comments: true, tip: false }))
  })

  it('when the request fails the site\'s fields decide, as before', async () => {
    global.fetch = vi.fn(() => Promise.reject(new Error('offline')))
    renderWithProviders(<Cart cart={cart} isCartPopover />)
    await waitFor(() => expect(shown()).toEqual({ coupon: true, comments: true, tip: true }))
  })

  it('in the checkout it asks nothing: the controller\'s props decide', () => {
    renderWithProviders(<Cart cart={cart} isCheckout hideCommentsByValidationCheckout={false} hideCouponByValidationCheckout={false} />)
    const fieldRequests = global.fetch.mock.calls.filter(([url]) => String(url).includes('validation_field_order_types'))
    expect(fieldRequests).toHaveLength(0)
    expect(shown()).toMatchObject({ coupon: true, comments: true })
    renderWithProviders(<Cart cart={cart} isCheckout hideCommentsByValidationCheckout hideCouponByValidationCheckout />)
    expect(document.querySelectorAll('table.comments')).toHaveLength(1)
    expect(screen.getAllByTestId('coupon')).toHaveLength(1)
  })
})
