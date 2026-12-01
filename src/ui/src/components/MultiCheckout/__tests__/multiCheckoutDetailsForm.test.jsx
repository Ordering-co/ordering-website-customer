import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { createLanguageWrapper } from '../../../../../__tests__/helpers/languageTestUtils'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { SessionContext } from '~components/contexts/SessionContext'
import { checkoutCartFixture } from '../../__tests__/helpers/checkoutTestMocks'
import { sampleBusiness } from '../../__tests__/helpers/ordersTestMocks'
import { MultiCheckout } from '../index'

// what the multi-checkout asks of the details form under components.checkout.base.template. `single_page`: a block per store with its
// logo, name, type and time and its own lines, the time read once with Change, who the order is for as it is typed,
// one payment and the button with the total of every cart always in view (a bar fixed on a phone). The other two
// designs keep today's page, with the amount on the button. With the real language provider and the real session
// context; the controllers and the sibling screens are fixtures.

vi.unmock('~components/contexts/SessionContext')
// the real phone formatter, and a number that is valid
vi.unmock('react-phone-number-input')
vi.mock('libphonenumber-js', () => ({ default: () => ({ isValid: () => true, country: 'US' }) }))

const mocks = vi.hoisted(() => ({
  windowSize: { width: 1024, height: 768 },
  orderState: { options: { type: 1 }, carts: {} },
  handleGroupPlaceOrder: vi.fn(),
  momentProps: null,
  cartProps: [],
  userDetailsProps: [],
  paymethod: { id: 1, gateway: 'cash', paymethod_id: 1 }
}))

vi.mock('~ui/hooks/useWindowSize', () => ({ useWindowSize: () => mocks.windowSize }))
vi.mock('~components/contexts/OrderContext', () => ({ useOrder: () => [mocks.orderState, { refreshOrderOptions: () => {} }] }))
vi.mock('~components/contexts/ConfigContext', () => ({
  useConfig: () => [{ configs: { preorder_status_enabled: { value: '1' }, guest_checkout_enabled: { value: '1' }, allowed_order_types_guest_checkout: { value: 'delivery|pickup' } } }]
}))
// the real helpers (the order of the form's fields is sortInputFields')
vi.mock('~ui/utils', async (importOriginal) => await importOriginal())
vi.mock('~ui/hooks/useBusinessVerticals', () => ({ useBusinessVerticals: () => ({}) }))
vi.mock('~ui/src/components/MultiCartsPaymethodsAndWallets', () => ({ MultiCartsPaymethodsAndWallets: () => <div data-testid='payment-options' /> }))
vi.mock('~ui/src/components/AddressDetails', () => ({ AddressDetails: () => <div data-testid='address-details' /> }))
vi.mock('~ui/src/components/Cart', () => ({
  Cart: (props) => {
    mocks.cartProps.push(props)
    return <ul data-testid='cart-lines'><li>{props.cart.uuid}</li></ul>
  }
}))
vi.mock('~ui/src/components/DriverTips', () => ({ DriverTips: () => null }))
vi.mock('~ui/src/components/CouponControl', () => ({ CouponControl: () => null }))
vi.mock('~ui/src/components/LoginForm', () => ({ LoginForm: () => null }))
vi.mock('~ui/src/components/SignUpForm', () => ({ SignUpForm: () => null }))
vi.mock('~ui/src/components/CheckoutStudentDetails', () => ({ CheckoutStudentDetails: () => null }))
vi.mock('~ui/src/components/MomentContent', () => ({
  MomentContent: (props) => {
    mocks.momentProps = props
    return <div data-testid='moment-picker' />
  }
}))
vi.mock('~ui/src/components/Overlay/overlays', () => ({
  DialogOverlay: ({ open, children }) => (open ? <div role='dialog'>{children}</div> : null)
}))
vi.mock('~ui/src/components/Confirm', () => ({ Alert: () => null, Confirm: () => null }))
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return { ...actual, useHistory: () => ({ push: vi.fn(), replace: vi.fn(), goBack: vi.fn() }) }
})
vi.mock('~components/contexts/ValidationsFieldsContext', () => ({ useValidationFields: () => [{ fields: { checkout: {} } }] }))

const FIELDS = ['name', 'lastname', 'email'].map((code, index) => ({
  order_type_id: 1, enabled: true, required: false, required_with_guest: false, validation_field: { id: index + 1, code, name: code, type: 'text' }
}))

vi.mock('~components/components/MultiCheckout', () => ({
  MultiCheckout: ({ UIComponent, ...rest }) => (
    <UIComponent
      openCarts={[cartA, cartB]}
      cartGroup={{ loading: false, result: { status: 'pending', balance: 30 } }}
      walletState={{ error: null }}
      checkoutFieldsState={{ loading: false, fields: FIELDS }}
      loyaltyPlansState={{ result: [] }}
      paymethodSelected={mocks.paymethod}
      handleGroupPlaceOrder={mocks.handleGroupPlaceOrder}
      onRedirectPage={vi.fn()}
      placing={false}
      {...rest}
    />
  )
}))
// what the multi-checkout hands the details (the real UserDetails is not the point here)
vi.mock('~ui/src/components/UserDetails', () => ({
  UserDetails: (props) => {
    mocks.userDetailsProps.push(props)
    return <div data-testid='user-details' />
  }
}))

const cartA = { ...checkoutCartFixture, uuid: 'cart-a', business_id: 1, business: { ...sampleBusiness, id: 1, name: 'Demo Kitchen', logo: 'https://img.test/nabe.png' } }
const cartB = { ...checkoutCartFixture, uuid: 'cart-b', business_id: 2, business: { ...sampleBusiness, id: 2, name: 'Pasta Place', logo: null } }

const USER = { id: 1, name: 'Ana', lastname: 'Pérez', email: 'ana@example.com', cellphone: '2025554567', country_phone_code: '1' }
const withTemplate = (template) => themeWithValues((values) => {
  values.components.checkout.base.template = template
  return values
})

const show = ({ template = 'single_page', width = 1024, dictionary = {}, code = 'en', type = 1, user = USER } = {}) => {
  mocks.windowSize = { width, height: 800 }
  mocks.orderState = { options: { type }, carts: {} }
  const Language = createLanguageWrapper(dictionary, code)
  const wrapper = ({ children }) => (
    <SessionContext.Provider value={[{ auth: true, user, token: 't', loading: false }, { login: vi.fn().mockResolvedValue(undefined) }]}>
      <Language>{children}</Language>
    </SessionContext.Provider>
  )
  return renderWithProviders(<MultiCheckout cartUuid='group-1' />, { wrapper, theme: withTemplate(template) })
}

describe('the details form of the multi-checkout', () => {
  beforeEach(() => {
    window.scrollTo = () => {}
    mocks.userDetailsProps = []
  })

  it.each([['classic'], ['steps'], ['single_page']])('%s: a guest is asked in the order of the checkout (the style of the guest form)', async (template) => {
    show({ template, user: { id: 5, guest_id: 'g-1' } })
    fireEvent.click(await screen.findByRole('button', { name: 'Continue as guest' }))
    await waitFor(() => expect(mocks.userDetailsProps.length).toBeGreaterThan(0))
    expect(mocks.userDetailsProps[0].isCheckoutGuestStyle).toBe(true)
  })

  it('a customer with an account keeps the form as it was', async () => {
    show({ template: 'single_page' })
    await waitFor(() => expect(mocks.userDetailsProps.length).toBeGreaterThan(0))
    expect(mocks.userDetailsProps[0].isCheckoutGuestStyle).toBe(false)
  })

  it('only the one page listens to what is typed (it is the one that draws the live card)', async () => {
    show({ template: 'single_page' })
    await waitFor(() => expect(mocks.userDetailsProps.length).toBeGreaterThan(0))
    expect(typeof mocks.userDetailsProps[0].onValuesChange).toBe('function')
    cleanup()
    mocks.userDetailsProps = []
    show({ template: 'classic' })
    await waitFor(() => expect(mocks.userDetailsProps.length).toBeGreaterThan(0))
    expect(mocks.userDetailsProps[0].onValuesChange).toBeUndefined()
    cleanup()
    mocks.userDetailsProps = []
    show({ template: 'steps' })
    await waitFor(() => expect(mocks.userDetailsProps.length).toBeGreaterThan(0))
    expect(mocks.userDetailsProps[0].onValuesChange).toBeUndefined()
  })
})
