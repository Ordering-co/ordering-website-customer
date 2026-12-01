import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '~ui/src/styles/__tests__/themeTestUtils'
import { checkoutCartFixture } from '../../__tests__/helpers/checkoutTestMocks'
import { sampleBusiness } from '../../__tests__/helpers/ordersTestMocks'
import { useConfig } from '~components/contexts/ConfigContext'
import { useOrder } from '~components/contexts/OrderContext'
import { useSession } from '~components/contexts/SessionContext'
import { MultiCheckout } from '../index'

// the coupon and the tip of /multi-checkout are decided by the
// order type's fields (`checkoutFieldsState`), and when they are required (an
// account reads `required`, a guest `required_with_guest`) the order waits for
// them, as in the checkout. The site's fields (ValidationsFieldsContext) are
// not read: the stub here says nothing is on.
const mocks = vi.hoisted(() => ({
  fields: [],
  carts: [],
  handleGroupPlaceOrder: vi.fn()
}))

vi.mock('~components/contexts/ValidationsFieldsContext', () => ({
  useValidationFields: () => [{ fields: { checkout: {} } }]
}))
vi.mock('~ui/hooks/useBusinessVerticals', () => ({ useBusinessVerticals: () => ({}) }))
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return { ...actual, useHistory: () => ({ push: vi.fn(), replace: vi.fn(), goBack: vi.fn() }) }
})
vi.mock('~components/components/MultiCheckout', () => ({
  MultiCheckout: ({ UIComponent, ...rest }) => (
    <UIComponent
      openCarts={mocks.carts}
      cartGroup={{ loading: false, result: { status: 'pending', balance: 15.5 } }}
      walletState={{ error: null }}
      checkoutFieldsState={{ loading: false, fields: mocks.fields }}
      loyaltyPlansState={{ result: [] }}
      paymethodSelected={{ id: 1, gateway: 'cash', paymethod_id: 1 }}
      handleGroupPlaceOrder={mocks.handleGroupPlaceOrder}
      onRedirectPage={vi.fn()}
      placing={false}
      {...rest}
    />
  )
}))
vi.mock('~ui/src/components/Cart', () => ({ Cart: () => null }))
vi.mock('~ui/src/components/CouponControl', () => ({ CouponControl: () => <input data-testid='coupon' /> }))
vi.mock('~ui/src/components/DriverTips', () => ({ DriverTips: () => <div data-testid='driver-tips' /> }))
vi.mock('~ui/src/components/AddressDetails', () => ({ AddressDetails: () => null }))
vi.mock('~ui/src/components/UserDetails', () => ({ UserDetails: () => null }))
vi.mock('~ui/src/components/MultiCartsPaymethodsAndWallets', () => ({ MultiCartsPaymethodsAndWallets: () => null }))

const field = (orderType, code, { enabled = true, required = false, requiredWithGuest = false } = {}) => ({
  order_type_id: orderType,
  enabled,
  required,
  required_with_guest: requiredWithGuest,
  validation_field: { code }
})

const cartOf = (id, extra = {}) => ({ ...checkoutCartFixture, uuid: `cart-${id}`, business_id: id, business: { ...sampleBusiness, id }, driver_tip: 0, offers: [], ...extra })

const render = (options) => renderWithProviders(<MultiCheckout cartUuid='group-1' />, options)

// the theme hides the coupon and the tip sections
const hidingTheme = () => themeWithValues((values) => ({
  ...values,
  pages: {
    ...values.pages,
    multi_checkout: {
      ...values.pages.multi_checkout,
      sections: values.pages.multi_checkout.sections.map((section) => ['coupon', 'driver_tips'].includes(section.key) ? { ...section, visible: false } : section)
    }
  }
}))
const placeOrder = () => fireEvent.click(screen.getByRole('button', { name: /^Place Order/ }))
const sections = () => ({ coupon: !!screen.queryByTestId('coupon'), tips: !!screen.queryByTestId('driver-tips') })

describe('MultiCheckout: coupon and tip by the order type\'s fields', () => {
  let configs
  let orderState
  let session
  let previous

  beforeEach(() => {
    mocks.handleGroupPlaceOrder.mockClear()
    mocks.carts = [cartOf(1), cartOf(2)]
    configs = useConfig()[0].configs
    orderState = useOrder()[0]
    session = useSession()[0]
    previous = { configs: { ...configs }, options: orderState.options, carts: orderState.carts, user: session.user }
    Object.assign(configs, {
      checkout_multi_business_enabled: { value: '1' },
      multi_business_checkout_coupon_input_style: { value: 'group' },
      driver_tip_options: { value: '[5,10]' },
      guest_checkout_enabled: { value: '1' },
      allowed_order_types_guest_checkout: { value: 'delivery' }
    })
    orderState.options = { type: 1 }
    orderState.carts = {}
    session.user = { id: 7 }
  })

  afterEach(() => {
    Object.keys(configs).forEach((key) => delete configs[key])
    Object.assign(configs, previous.configs)
    orderState.options = previous.options
    orderState.carts = previous.carts
    session.user = previous.user
  })

  it('shows coupon and tip when the order type enables them (the site does not)', () => {
    mocks.fields = [field(1, 'coupon'), field(1, 'driver_tip')]
    render()
    expect(sections()).toEqual({ coupon: true, tips: true })
  })

  it('each order type its own: type 1 with the coupon off and the tip on; type 2 the opposite', () => {
    mocks.fields = [field(1, 'coupon', { enabled: false }), field(1, 'driver_tip'), field(2, 'coupon'), field(2, 'driver_tip', { enabled: false })]
    const { unmount } = render()
    expect(sections()).toEqual({ coupon: false, tips: true })
    unmount()
    orderState.options = { type: 2 }
    render()
    // pickup takes no tip unless the project allows it, whatever its field says
    expect(sections()).toEqual({ coupon: true, tips: false })
  })

  // the order types that take a tip are the checkout's
  it('catering delivery (7) shows the tip when its field enables it; an order type that takes none (3) does not', () => {
    mocks.fields = [field(7, 'driver_tip'), field(3, 'driver_tip')]
    orderState.options = { type: 7 }
    const { unmount } = render()
    expect(sections().tips).toBe(true)
    unmount()
    orderState.options = { type: 3 }
    render()
    expect(sections().tips).toBe(false)
  })

  it('pickup (2) and catering pickup (8) show the tip only when the project allows it at pickup', () => {
    mocks.fields = [field(2, 'driver_tip'), field(8, 'driver_tip')]
    ;[2, 8].forEach((type) => {
      orderState.options = { type }
      configs.driver_tip_allowed_at_pickup = { value: '0' }
      let view = render()
      expect(sections().tips).toBe(false)
      view.unmount()
      configs.driver_tip_allowed_at_pickup = { value: '1' }
      view = render()
      expect(sections().tips).toBe(true)
      view.unmount()
    })
  })

  it('the tip needs the multi-business setting besides the order type', () => {
    mocks.fields = [field(7, 'driver_tip')]
    orderState.options = { type: 7 }
    configs.checkout_multi_business_enabled = { value: '0' }
    render()
    expect(sections().tips).toBe(false)
  })

  it('catering delivery (7): a required tip stops the order for an account (required) and for a guest (required_with_guest)', () => {
    orderState.options = { type: 7 }
    configs.allowed_order_types_guest_checkout = { value: 'delivery|catering_delivery' }
    mocks.fields = [field(7, 'driver_tip', { required: true, requiredWithGuest: false })]
    let view = render()
    expect(screen.getByText('Driver Tip is required.')).toBeInTheDocument()
    placeOrder()
    expect(mocks.handleGroupPlaceOrder).not.toHaveBeenCalled()
    view.unmount()

    session.user = { id: 9, guest_id: 'guest-1' }
    view = render()
    expect(screen.queryByText('Driver Tip is required.')).toBeNull()
    placeOrder()
    expect(mocks.handleGroupPlaceOrder).toHaveBeenCalledTimes(1)
    view.unmount()

    mocks.handleGroupPlaceOrder.mockClear()
    mocks.fields = [field(7, 'driver_tip', { required: false, requiredWithGuest: true })]
    view = render()
    expect(screen.getByText('Driver Tip is required.')).toBeInTheDocument()
    placeOrder()
    expect(mocks.handleGroupPlaceOrder).not.toHaveBeenCalled()
  })

  it('catering delivery (7): a required tip on a type that takes none (3) does not trap the customer', () => {
    orderState.options = { type: 3 }
    mocks.fields = [field(3, 'driver_tip', { required: true })]
    render()
    expect(screen.queryByText('Driver Tip is required.')).toBeNull()
    placeOrder()
    expect(mocks.handleGroupPlaceOrder).toHaveBeenCalledTimes(1)
  })

  it('a type without fields shows neither', () => {
    mocks.fields = [field(2, 'coupon'), field(2, 'driver_tip')]
    render()
    expect(sections()).toEqual({ coupon: false, tips: false })
  })

  it('an optional coupon and tip do not stop the order', () => {
    mocks.fields = [field(1, 'coupon'), field(1, 'driver_tip')]
    render()
    placeOrder()
    expect(mocks.handleGroupPlaceOrder).toHaveBeenCalledTimes(1)
    expect(screen.queryByText('Coupon is required.')).toBeNull()
    expect(screen.queryByText('Driver Tip is required.')).toBeNull()
  })

  it('an account: required coupon and tip stop the order and say so', () => {
    mocks.fields = [field(1, 'coupon', { required: true }), field(1, 'driver_tip', { required: true })]
    render()
    expect(screen.getByText('Coupon is required.')).toBeInTheDocument()
    expect(screen.getByText('Driver Tip is required.')).toBeInTheDocument()
    placeOrder()
    expect(mocks.handleGroupPlaceOrder).not.toHaveBeenCalled()
  })

  it('an account is not stopped by what only a guest must give', () => {
    mocks.fields = [field(1, 'coupon', { requiredWithGuest: true }), field(1, 'driver_tip', { requiredWithGuest: true })]
    render()
    placeOrder()
    expect(mocks.handleGroupPlaceOrder).toHaveBeenCalledTimes(1)
  })

  it('a guest reads required_with_guest, not required', () => {
    session.user = { id: 9, guest_id: 'guest-1' }
    mocks.fields = [field(1, 'coupon', { required: true }), field(1, 'driver_tip', { required: true })]
    const { unmount } = render()
    placeOrder()
    expect(mocks.handleGroupPlaceOrder).toHaveBeenCalledTimes(1)
    unmount()

    mocks.handleGroupPlaceOrder.mockClear()
    mocks.fields = [field(1, 'coupon', { requiredWithGuest: true }), field(1, 'driver_tip', { requiredWithGuest: true })]
    render()
    expect(screen.getByText('Coupon is required.')).toBeInTheDocument()
    expect(screen.getByText('Driver Tip is required.')).toBeInTheDocument()
    placeOrder()
    expect(mocks.handleGroupPlaceOrder).not.toHaveBeenCalled()
  })

  it('the coupon is required until a store of the group has one applied (a coupon is usually one store\'s)', () => {
    mocks.fields = [field(1, 'coupon', { required: true })]
    mocks.carts = [cartOf(1), cartOf(2)]
    const { unmount } = render()
    expect(screen.getByText('Coupon is required.')).toBeInTheDocument()
    unmount()

    mocks.carts = [cartOf(1, { offers: [{ id: 1, type: 2 }] }), cartOf(2)]
    render()
    expect(screen.queryByText('Coupon is required.')).toBeNull()
    placeOrder()
    expect(mocks.handleGroupPlaceOrder).toHaveBeenCalledTimes(1)
  })

  it('the tip is required while the group\'s tips add up to nothing', () => {
    mocks.fields = [field(1, 'driver_tip', { required: true })]
    mocks.carts = [cartOf(1, { driver_tip: 0 }), cartOf(2, { driver_tip: 2.5 })]
    render()
    expect(screen.queryByText('Driver Tip is required.')).toBeNull()
    placeOrder()
    expect(mocks.handleGroupPlaceOrder).toHaveBeenCalledTimes(1)
  })

  it('a required tip of an order type that takes no tip, or without tip options, does not trap the customer', () => {
    mocks.fields = [field(2, 'driver_tip', { required: true }), field(2, 'coupon')]
    orderState.options = { type: 2 }
    const { unmount } = render()
    placeOrder()
    expect(mocks.handleGroupPlaceOrder).toHaveBeenCalledTimes(1)
    unmount()

    mocks.handleGroupPlaceOrder.mockClear()
    orderState.options = { type: 1 }
    configs.driver_tip_options = { value: '[]' }
    mocks.fields = [field(1, 'driver_tip', { required: true })]
    render()
    expect(screen.queryByText('Driver Tip is required.')).toBeNull()
    placeOrder()
    expect(mocks.handleGroupPlaceOrder).toHaveBeenCalledTimes(1)
  })

  it('a required section shows though the theme hides it (as the checkout); an optional one stays hidden', () => {
    mocks.fields = [field(1, 'coupon'), field(1, 'driver_tip')]
    const { unmount } = render({ theme: hidingTheme() })
    expect(sections()).toEqual({ coupon: false, tips: false })
    unmount()

    mocks.fields = [field(1, 'coupon', { required: true }), field(1, 'driver_tip', { required: true })]
    render({ theme: hidingTheme() })
    expect(sections()).toEqual({ coupon: true, tips: true })
  })

  // the merge with the one page's "Still needed" lists what the order type requires, as the checkout does
  it('single_page: a required tip and coupon are listed in "Still needed" and leave once given', () => {
    mocks.fields = [field(1, 'coupon', { required: true }), field(1, 'driver_tip', { required: true })]
    const singlePage = themeWithValues((values) => {
      values.components.checkout.base.template = 'single_page'
      return values
    })
    const { unmount } = render({ theme: singlePage })
    const hint = document.querySelector('[data-doc-section="checkout-missing"]')
    expect(hint).toHaveTextContent('Still needed:')
    expect(hint).toHaveTextContent('a tip')
    expect(hint).toHaveTextContent('a coupon')
    unmount()
    mocks.carts = [cartOf(1, { driver_tip: 5, offers: [{ type: 2 }] }), cartOf(2)]
    render({ theme: singlePage })
    expect(document.querySelector('[data-doc-section="checkout-missing"]')).toBeNull()
  })
})
