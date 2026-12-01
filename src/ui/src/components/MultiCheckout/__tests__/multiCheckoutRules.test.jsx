import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '~ui/src/styles/__tests__/themeTestUtils'
import { checkoutCartFixture } from '../../__tests__/helpers/checkoutTestMocks'
import { sampleBusiness } from '../../__tests__/helpers/ordersTestMocks'
import { useConfig } from '~components/contexts/ConfigContext'
import { useOrder } from '~components/contexts/OrderContext'
import { useSession } from '~components/contexts/SessionContext'
import { MultiCheckout } from '../index'

// /multi-checkout does not place while the order types' fields (its rules) load or failed, in
// either of its two handlers; it asks every obligation of the type except the comments (the page has no such
// field), the card's zipcode included; a required coupon is shown though the theme hides the carts' input
const mocks = vi.hoisted(() => ({
  fields: [],
  fieldsState: {},
  carts: [],
  paymethod: null,
  userDetailsProps: null,
  retry: vi.fn(),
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
      checkoutFieldsState={{ loading: false, loaded: true, error: null, fields: mocks.fields, ...mocks.fieldsState }}
      retryCheckoutFields={mocks.retry}
      loyaltyPlansState={{ result: [] }}
      paymethodSelected={mocks.paymethod}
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
vi.mock('~ui/src/components/UserDetails', () => ({
  UserDetails: (props) => {
    mocks.userDetailsProps = props
    // the dialog going away is told by its props being cleared
    React.useEffect(() => () => { mocks.userDetailsProps = null }, [])
    return null
  }
}))
vi.mock('~ui/src/components/MultiCartsPaymethodsAndWallets', () => ({ MultiCartsPaymethodsAndWallets: () => null }))

const field = (code, { enabled = true, required = false, requiredWithGuest = false, orderType = 1 } = {}) => ({
  order_type_id: orderType,
  enabled,
  required,
  required_with_guest: requiredWithGuest,
  validation_field: { code }
})
const cartOf = (id, extra = {}) => ({ ...checkoutCartFixture, uuid: `cart-${id}`, business_id: id, business: { ...sampleBusiness, id }, driver_tip: 0, offers: [], ...extra })
const cash = { id: 1, gateway: 'cash', paymethod_id: 1 }
const stripeCard = (card) => ({ id: 2, gateway: 'stripe', paymethod_id: 2, paymethod: { gateway: 'stripe' }, paymethod_data: { id: 'pm_1', card } })
const wallet = (data) => ({ id: 3, gateway: 'global_google_pay', paymethod_id: 3, paymethod: { gateway: 'global_google_pay' }, paymethod_data: JSON.stringify(data) })
const placeOrder = () => fireEvent.click(screen.getByRole('button', { name: /^Place Order/ }))
const render = (rendering) => renderWithProviders(<MultiCheckout cartUuid='group-1' />, rendering)
const hidingCartCoupon = () => themeWithValues((values) => ({ ...values, visibility: { ...values.visibility, 'cart.discount_coupon': false } }))

describe('MultiCheckout: the order types\' fields are the rules of the order ', () => {
  let configs
  let orderState
  let session
  let previous

  beforeEach(() => {
    mocks.handleGroupPlaceOrder.mockClear()
    mocks.retry.mockClear()
    mocks.userDetailsProps = null
    mocks.fieldsState = {}
    mocks.fields = []
    mocks.carts = [cartOf(1), cartOf(2)]
    mocks.paymethod = cash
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

  describe('while the fields load or failed', () => {
    it('while they load the button waits ("Loading") and nothing is placed, before the first read as well', () => {
      mocks.fieldsState = { loading: true, loaded: false }
      const { unmount } = render()
      const button = screen.getByRole('button', { name: 'Loading' })
      expect(button).toBeDisabled()
      fireEvent.click(button)
      expect(mocks.handleGroupPlaceOrder).not.toHaveBeenCalled()
      unmount()

      mocks.fieldsState = { loading: false, loaded: false, error: null }
      render()
      expect(screen.getByRole('button', { name: 'Loading' })).toBeDisabled()
      expect(mocks.handleGroupPlaceOrder).not.toHaveBeenCalled()
    })

    it('after a failed read it says so and the button reads "Try again": it asks for the fields again and places nothing', () => {
      mocks.fieldsState = { loading: false, loaded: false, error: ['Unavailable'] }
      render()
      expect(screen.getByText("We couldn't load the checkout details")).toBeInTheDocument()
      const button = screen.getByRole('button', { name: 'Try again' })
      expect(button).not.toBeDisabled()
      fireEvent.click(button)
      expect(mocks.retry).toHaveBeenCalledTimes(1)
      expect(mocks.handleGroupPlaceOrder).not.toHaveBeenCalled()
    })

    it('a failed read the API gave no message for (error empty, failed true) also says so and offers Try again', () => {
      mocks.fieldsState = { loading: false, loaded: false, error: undefined, failed: true }
      render()
      expect(screen.getByText("We couldn't load the checkout details")).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Loading' })).toBeNull()
      fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
      expect(mocks.retry).toHaveBeenCalledTimes(1)
      expect(mocks.handleGroupPlaceOrder).not.toHaveBeenCalled()
    })

    it('a read that answers goes back to Place Order and places', () => {
      mocks.fieldsState = { loading: false, loaded: false, error: ['Unavailable'] }
      const { unmount } = render()
      unmount()
      mocks.fieldsState = {}
      render()
      expect(screen.queryByText("We couldn't load the checkout details")).toBeNull()
      placeOrder()
      expect(mocks.handleGroupPlaceOrder).toHaveBeenCalledTimes(1)
    })

    it('the guest\'s alternative send, from the details dialog, waits too, and goes once the fields are ready', () => {
      session.user = { id: 9, guest_id: 'guest-1', name: 'Ana' }
      mocks.paymethod = cash
      mocks.fields = [field('email', { requiredWithGuest: true })]
      const { rerender } = render()
      // the guest has no email saved: the details dialog opens, with its own "continue as guest"
      placeOrder()
      expect(mocks.userDetailsProps.requiredFields).toEqual(['email'])
      expect(typeof mocks.userDetailsProps.handlePlaceOrderAsGuest).toBe('function')

      mocks.fieldsState = { loading: false, loaded: false, error: ['Unavailable'] }
      rerender(<MultiCheckout cartUuid='group-1' />)
      act(() => { mocks.userDetailsProps.handlePlaceOrderAsGuest() })
      expect(mocks.handleGroupPlaceOrder).not.toHaveBeenCalled()
      expect(mocks.retry).toHaveBeenCalledTimes(1)

      // the dialog closed with the notice; once the fields are ready the customer opens it again
      mocks.fieldsState = {}
      rerender(<MultiCheckout cartUuid='group-1' />)
      placeOrder()
      mocks.userDetailsProps.handlePlaceOrderAsGuest()
      expect(mocks.handleGroupPlaceOrder).toHaveBeenCalledTimes(1)
    })

    it('the guest\'s send with the fields failed closes the dialog so the notice shows, and asks again', () => {
      session.user = { id: 9, guest_id: 'guest-1', name: 'Ana' }
      mocks.fields = [field('email', { requiredWithGuest: true })]
      const { rerender } = render()
      placeOrder()
      expect(mocks.userDetailsProps).not.toBeNull()

      mocks.fieldsState = { loading: false, loaded: false, error: ['Unavailable'] }
      rerender(<MultiCheckout cartUuid='group-1' />)
      act(() => { mocks.userDetailsProps.handlePlaceOrderAsGuest() })
      expect(mocks.userDetailsProps).toBeNull()
      expect(screen.getByText("We couldn't load the checkout details")).toBeInTheDocument()
      expect(mocks.retry).toHaveBeenCalledTimes(1)
      expect(mocks.handleGroupPlaceOrder).not.toHaveBeenCalled()
    })

    it('the guest\'s send with the fields still loading closes the dialog and places nothing', () => {
      session.user = { id: 9, guest_id: 'guest-1', name: 'Ana' }
      mocks.fields = [field('email', { requiredWithGuest: true })]
      const { rerender } = render()
      placeOrder()
      expect(mocks.userDetailsProps).not.toBeNull()

      mocks.fieldsState = { loading: true, loaded: false }
      rerender(<MultiCheckout cartUuid='group-1' />)
      act(() => { mocks.userDetailsProps.handlePlaceOrderAsGuest() })
      expect(mocks.userDetailsProps).toBeNull()
      expect(screen.getByRole('button', { name: 'Loading' })).toBeDisabled()
      expect(mocks.retry).not.toHaveBeenCalled()
      expect(mocks.handleGroupPlaceOrder).not.toHaveBeenCalled()
    })

    describe('a wallet payment with its source', () => {
      const withSource = () => wallet({ source_id: 'src_1' })

      it('with the fields ready it goes by itself, as before', () => {
        mocks.paymethod = withSource()
        render()
        expect(mocks.handleGroupPlaceOrder).toHaveBeenCalledTimes(1)
      })

      it('arriving while the fields failed it does not go, nor when a Try again then succeeds; the customer presses the button', () => {
        mocks.paymethod = withSource()
        mocks.fieldsState = { loading: false, loaded: false, error: ['Unavailable'] }
        const { rerender } = render()
        expect(mocks.handleGroupPlaceOrder).not.toHaveBeenCalled()
        expect(mocks.retry).not.toHaveBeenCalled()

        mocks.fieldsState = {}
        rerender(<MultiCheckout cartUuid='group-1' />)
        expect(mocks.handleGroupPlaceOrder).not.toHaveBeenCalled()
        placeOrder()
        expect(mocks.handleGroupPlaceOrder).toHaveBeenCalledTimes(1)
      })
    })
  })

  describe('the order type\'s obligations', () => {
    it('the card\'s zipcode is required: a card without one stops the order and says so; with one it goes', () => {
      mocks.fields = [field('zipcode', { required: true })]
      mocks.paymethod = stripeCard({ brand: 'visa', last4: '4242' })
      const { unmount } = render()
      expect(screen.getByText('Your card selected has not zipcode')).toBeInTheDocument()
      placeOrder()
      expect(mocks.handleGroupPlaceOrder).not.toHaveBeenCalled()
      unmount()

      mocks.paymethod = stripeCard({ brand: 'visa', last4: '4242', zipcode: '10001' })
      render()
      expect(screen.queryByText('Your card selected has not zipcode')).toBeNull()
      placeOrder()
      expect(mocks.handleGroupPlaceOrder).toHaveBeenCalledTimes(1)
    })

    it('the zipcode is not asked of a method that is not a card, nor when the type does not require it', () => {
      mocks.fields = [field('zipcode', { required: true })]
      const { unmount } = render()
      placeOrder()
      expect(mocks.handleGroupPlaceOrder).toHaveBeenCalledTimes(1)
      unmount()

      mocks.handleGroupPlaceOrder.mockClear()
      mocks.fields = [field('zipcode')]
      mocks.paymethod = stripeCard({ last4: '4242' })
      render()
      placeOrder()
      expect(mocks.handleGroupPlaceOrder).toHaveBeenCalledTimes(1)
    })

    it('the comments are NOT asked, though the type requires them: this page has no such field', () => {
      mocks.fields = [field('comments', { required: true, requiredWithGuest: true })]
      const { unmount } = render()
      placeOrder()
      expect(mocks.handleGroupPlaceOrder).toHaveBeenCalledTimes(1)
      expect(screen.queryByRole('status')).toBeNull()
      unmount()

      mocks.handleGroupPlaceOrder.mockClear()
      session.user = { id: 9, guest_id: 'guest-1', name: 'Ana' }
      render()
      placeOrder()
      expect(mocks.handleGroupPlaceOrder).toHaveBeenCalledTimes(1)
    })

    it('a required coupon whose input the theme hides in the carts is shown in the group section and stops the order until applied', () => {
      configs.multi_business_checkout_coupon_input_style = { value: 'individual' }
      mocks.fields = [field('coupon', { required: true })]
      const { unmount } = render({ theme: hidingCartCoupon() })
      expect(screen.getByTestId('coupon')).toBeInTheDocument()
      expect(screen.getByText('Coupon is required.')).toBeInTheDocument()
      placeOrder()
      expect(mocks.handleGroupPlaceOrder).not.toHaveBeenCalled()
      unmount()

      mocks.carts = [cartOf(1, { offers: [{ id: 1, type: 2 }] }), cartOf(2)]
      render({ theme: hidingCartCoupon() })
      expect(screen.queryByText('Coupon is required.')).toBeNull()
      placeOrder()
      expect(mocks.handleGroupPlaceOrder).toHaveBeenCalledTimes(1)
    })

    it('with the carts\' own coupon input showing (individual style) the group section stays off; an optional coupon is not forced', () => {
      configs.multi_business_checkout_coupon_input_style = { value: 'individual' }
      mocks.fields = [field('coupon', { required: true })]
      const { unmount } = render()
      expect(screen.queryByTestId('coupon')).toBeNull()
      expect(screen.getByText('Coupon is required.')).toBeInTheDocument()
      unmount()

      mocks.fields = [field('coupon')]
      render({ theme: hidingCartCoupon() })
      expect(screen.queryByTestId('coupon')).toBeNull()
      placeOrder()
      expect(mocks.handleGroupPlaceOrder).toHaveBeenCalledTimes(1)
    })
  })
})
