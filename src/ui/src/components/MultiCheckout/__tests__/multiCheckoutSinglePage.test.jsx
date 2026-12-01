import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { createLanguageWrapper } from '../../../../../__tests__/helpers/languageTestUtils'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { cssFor, themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { SessionContext } from '~components/contexts/SessionContext'
import { checkoutCartFixture } from '../../__tests__/helpers/checkoutTestMocks'
import { sampleBusiness } from '../../__tests__/helpers/ordersTestMocks'
import { MultiCheckout } from '../index'

// the multi-checkout under components.checkout.base.template. `single_page`: a block per store with its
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
  paymethod: { id: 1, gateway: 'cash', paymethod_id: 1 }
}))

vi.mock('~ui/hooks/useWindowSize', () => ({ useWindowSize: () => mocks.windowSize }))
vi.mock('~components/contexts/OrderContext', () => ({ useOrder: () => [mocks.orderState, { refreshOrderOptions: () => {} }] }))
vi.mock('~components/contexts/ConfigContext', () => ({
  useConfig: () => [{ configs: { preorder_status_enabled: { value: '1' }, guest_checkout_enabled: { value: '1' } } }]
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
// the controller of the details form is a fixture that keeps what is written; its UI is the real one
vi.mock('~components/components/UserFormDetails', () => ({
  UserFormDetails: ({ UIComponent, ...props }) => {
    const [changes, setChanges] = React.useState({})
    const [isEdit, setIsEdit] = React.useState(false)
    return (
      <UIComponent
        {...props}
        isEdit={isEdit}
        toggleIsEdit={() => setIsEdit((open) => !open)}
        formState={{ loading: false, changes, result: { error: false } }}
        setFormState={() => {}}
        cleanFormState={() => setChanges({})}
        validationFields={{ loading: false, fields: { checkout: {} } }}
        userState={{ loading: false, result: {} }}
        handleChangeInput={(event) => setChanges((current) => ({ ...current, [event.target.name]: event.target.value }))}
        handleButtonUpdateClick={() => {}}
        handleChangeNotifications={() => {}}
        isRequiredField={() => false}
        showField={() => true}
      />
    )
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

const section = (name) => document.querySelector(`[data-doc-section="${name}"]`)
const placeOrder = () => document.querySelector('[data-doc-control="multi-checkout-place-order"]')

describe('MultiCheckout under the checkout designs', () => {
  beforeEach(() => {
    window.scrollTo = () => {}
    window.localStorage.removeItem('user-customer')
    mocks.handleGroupPlaceOrder.mockReset()
    mocks.momentProps = null
    mocks.cartProps = []
    mocks.paymethod = { id: 1, gateway: 'cash', paymethod_id: 1 }
  })

  describe('single_page', () => {
    it('has a block per store (logo, name, type and time) with its lines, and one payment', async () => {
      show()
      await waitFor(() => expect(placeOrder()).not.toBeNull())
      const headers = Array.from(document.querySelectorAll('[data-doc-section="multi-checkout-business-header"]'))
      expect(headers.map((header) => header.querySelector('.store-strip-name').textContent)).toEqual(['Demo Kitchen', 'Pasta Place'])
      headers.forEach((header) => expect(header).toHaveTextContent('Delivery · ASAP'))
      expect(headers[0].querySelector('img')).toHaveAttribute('src', 'https://img.test/nabe.png')
      expect(headers[1].querySelector('img')).toBeNull()
      const blocks = Array.from(document.querySelectorAll('[data-doc-section="multi-checkout-business-cart"]'))
      expect(blocks).toHaveLength(2)
      blocks.forEach((block, index) => expect(block).toContainElement(headers[index]))
      expect(within(blocks[0]).getByTestId('cart-lines')).toHaveTextContent('cart-a')
      expect(within(blocks[1]).getByTestId('cart-lines')).toHaveTextContent('cart-b')
      expect(screen.getAllByTestId('payment-options')).toHaveLength(1)
    })

    it('the time is read once, in the page, with Change that opens the header\'s picker', async () => {
      show()
      await waitFor(() => expect(section('checkout-time')).not.toBeNull())
      expect(document.querySelectorAll('[data-doc-section="checkout-time"]')).toHaveLength(1)
      expect(section('checkout-time')).toHaveTextContent('ASAP')
      fireEvent.click(within(section('checkout-time')).getByRole('button', { name: /Change the time/ }))
      expect(await screen.findByTestId('moment-picker')).toBeInTheDocument()
      expect(mocks.momentProps.isHeader).toBe(true)
    })

    it('"They will ask for" shows the saved details, whole, and follows what is typed when they are edited', async () => {
      show()
      await waitFor(() => expect(section('checkout-will-ask-for')).not.toBeNull())
      expect(section('checkout-will-ask-for')).toHaveTextContent('The driver will ask for')
      expect(section('checkout-will-ask-for')).toHaveTextContent('Ana Pérez')
      expect(section('checkout-will-ask-for')).toHaveTextContent('+1 202 555 4567')
      fireEvent.click(await screen.findByRole('button', { name: 'Change customer details' }))
      const name = await waitFor(() => {
        const input = document.querySelector('input[name="name"]')
        expect(input).not.toBeNull()
        return input
      })
      fireEvent.change(name, { target: { name: 'name', value: 'Anabel' } })
      await waitFor(() => expect(section('checkout-will-ask-for')).toHaveTextContent('Anabel Pérez'))
    })

    it('the button carries the total of every cart, in the store\'s language, beside the summary on a wide screen', async () => {
      show({ dictionary: { WEBSITE_PLACE_ORDER: 'Hacer pedido' }, code: 'es' })
      await waitFor(() => expect(placeOrder()).toHaveTextContent('Hacer pedido · $30'))
      expect(section('multi-checkout-review-and-submit')).toContainElement(placeOrder())
    })

    it('each store block shows its lines open and says the name once: the block above it names the store', async () => {
      show()
      await waitFor(() => expect(mocks.cartProps.length).toBeGreaterThan(0))
      mocks.cartProps.forEach((props) => {
        expect(props.defaultOpen).toBe(true)
        expect(props.hideBusinessName).toBe(true)
      })
    })

    it('a disabled button names what is missing and the link takes the customer to the payment', async () => {
      const scrolled = vi.fn()
      Element.prototype.scrollIntoView = scrolled
      mocks.paymethod = null
      show()
      await waitFor(() => expect(placeOrder()).toBeDisabled())
      const list = section('checkout-missing')
      expect(list).toHaveTextContent('Still needed: a payment method')
      expect(section('multi-checkout-review-and-submit')).toContainElement(list)
      fireEvent.click(within(list).getByRole('button', { name: 'a payment method' }))
      expect(scrolled.mock.contexts[0]).toBe(section('multi-checkout-payment'))
      // the link is small: its touch area reaches 44 x 44 with any pointer
      expect(cssFor(list)).toMatch(/\.missing-link::after\{[^}]*min-width:44px;[^}]*min-height:44px;/)
      expect(mocks.handleGroupPlaceOrder).not.toHaveBeenCalled()
    })

    it('the button and what is missing stay at the bottom of the screen on a wide one (a column of stores is taller than the window)', async () => {
      show()
      await waitFor(() => expect(placeOrder()).not.toBeNull())
      expect(cssFor(placeOrder().parentElement)).toMatch(/position:sticky;[^}]*bottom:0;/)
    })

    it('on a phone what is missing is in the fixed bar, over the button', async () => {
      mocks.paymethod = null
      show({ width: 390 })
      await waitFor(() => expect(placeOrder()).toBeDisabled())
      expect(section('multi-checkout-review-and-submit')).not.toContainElement(section('checkout-missing'))
      expect(section('checkout-missing').parentElement).toContainElement(placeOrder())
    })

    it('on a phone the button is in the fixed bar, not in the summary, with the same control, and places the order once', async () => {
      show({ width: 390 })
      await waitFor(() => expect(placeOrder()).not.toBeNull())
      expect(document.querySelectorAll('[data-doc-control="multi-checkout-place-order"]')).toHaveLength(1)
      expect(section('multi-checkout-review-and-submit')).not.toContainElement(placeOrder())
      expect(placeOrder()).toHaveTextContent('Place Order · $30')
      fireEvent.click(placeOrder())
      expect(mocks.handleGroupPlaceOrder).toHaveBeenCalledTimes(1)
    })
  })

  describe.each([['classic'], ['steps']])('%s', (template) => {
    it('keeps today\'s page: no store headers, no time row, no card of who the order is for; the amount is on the button', async () => {
      mocks.paymethod = null
      show({ template })
      await waitFor(() => expect(placeOrder()).not.toBeNull())
      expect(document.querySelectorAll('[data-doc-section="multi-checkout-business-header"]')).toHaveLength(0)
      expect(section('checkout-time')).toBeNull()
      expect(section('checkout-will-ask-for')).toBeNull()
      expect(section('multi-checkout-review-and-submit')).toContainElement(placeOrder())
      expect(placeOrder()).toHaveTextContent('Place Order · $30')
      // no list of what is missing, no block open by default, the name where it always was
      expect(section('checkout-missing')).toBeNull()
      mocks.cartProps.forEach((props) => {
        expect(props.defaultOpen).toBe(false)
        expect(props.hideBusinessName).toBe(false)
      })
    })

    it('on a phone it keeps the button in the summary, with no bar', async () => {
      show({ template, width: 390 })
      await waitFor(() => expect(placeOrder()).not.toBeNull())
      expect(section('multi-checkout-review-and-submit')).toContainElement(placeOrder())
    })
  })
})
