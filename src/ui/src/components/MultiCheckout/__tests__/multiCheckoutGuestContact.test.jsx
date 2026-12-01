import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { checkoutCartFixture } from '../../__tests__/helpers/checkoutTestMocks'
import { sampleBusiness } from '../../__tests__/helpers/ordersTestMocks'
import { useConfig } from '~components/contexts/ConfigContext'
import { useOrder } from '~components/contexts/OrderContext'
import { useSession } from '~components/contexts/SessionContext'
import { MultiCheckout } from '../index'

// the guest's saved email and phone are guest_email / guest_cellphone (email and cellphone stay
// empty): /multi-checkout reads them as the checkout does, so a saved contact is not asked for again
const mocks = vi.hoisted(() => ({
  fields: [],
  carts: [],
  userDetailsProps: null,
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
vi.mock('~ui/src/components/CouponControl', () => ({ CouponControl: () => null }))
vi.mock('~ui/src/components/DriverTips', () => ({ DriverTips: () => null }))
vi.mock('~ui/src/components/AddressDetails', () => ({ AddressDetails: () => null }))
vi.mock('~ui/src/components/UserDetails', () => ({
  UserDetails: (props) => {
    mocks.userDetailsProps = props
    return null
  }
}))
vi.mock('~ui/src/components/MultiCartsPaymethodsAndWallets', () => ({ MultiCartsPaymethodsAndWallets: () => null }))

const field = (code) => ({
  order_type_id: 1,
  enabled: true,
  required: false,
  required_with_guest: true,
  validation_field: { code }
})
const cartOf = (id) => ({ ...checkoutCartFixture, uuid: `cart-${id}`, business_id: id, business: { ...sampleBusiness, id }, driver_tip: 0, offers: [] })
const placeOrder = () => fireEvent.click(screen.getByRole('button', { name: /^Place Order/ }))

describe('MultiCheckout: the contact a guest saved ', () => {
  let configs
  let orderState
  let session
  let previous

  beforeEach(() => {
    mocks.handleGroupPlaceOrder.mockClear()
    mocks.userDetailsProps = null
    mocks.carts = [cartOf(1), cartOf(2)]
    mocks.fields = [field('email'), field('mobile_phone')]
    configs = useConfig()[0].configs
    orderState = useOrder()[0]
    session = useSession()[0]
    previous = { configs: { ...configs }, options: orderState.options, carts: orderState.carts, user: session.user }
    Object.assign(configs, {
      checkout_multi_business_enabled: { value: '0' },
      guest_checkout_enabled: { value: '1' },
      allowed_order_types_guest_checkout: { value: 'delivery' }
    })
    orderState.options = { type: 1 }
    orderState.carts = {}
  })

  afterEach(() => {
    Object.keys(configs).forEach((key) => delete configs[key])
    Object.assign(configs, previous.configs)
    orderState.options = previous.options
    orderState.carts = previous.carts
    session.user = previous.user
  })

  it('a guest with guest_email and guest_cellphone saved is not asked for them and the order goes out', () => {
    session.user = { id: 9, guest_id: 'guest-1', name: 'Ana', email: null, cellphone: null, guest_email: 'ana@example.com', guest_cellphone: '7700900123' }
    render()
    placeOrder()
    expect(mocks.handleGroupPlaceOrder).toHaveBeenCalledTimes(1)
  })

  it('a guest row from before the alias, with email and cellphone, is not asked either', () => {
    session.user = { id: 9, guest_id: 'guest-1', name: 'Ana', email: 'ana@example.com', cellphone: '7700900123' }
    render()
    placeOrder()
    expect(mocks.handleGroupPlaceOrder).toHaveBeenCalledTimes(1)
  })

  it('a guest with nothing saved is asked for both, and the order does not go out', () => {
    session.user = { id: 9, guest_id: 'guest-1', name: 'Ana', email: null, cellphone: null, guest_email: null, guest_cellphone: null }
    render()
    placeOrder()
    expect(mocks.userDetailsProps.requiredFields).toEqual(['email', 'cellphone'])
    expect(mocks.handleGroupPlaceOrder).not.toHaveBeenCalled()
  })

  function render () {
    return renderWithProviders(<MultiCheckout cartUuid='group-1' />)
  }
})
