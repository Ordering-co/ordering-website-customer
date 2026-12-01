import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { createLanguageWrapper } from '../../../../../__tests__/helpers/languageTestUtils'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { SessionContext } from '~components/contexts/SessionContext'
import { cssFor, themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { Checkout } from '../index'

// implementation notes, design A (components.checkout.base.template = classic): the two steps with names, the locked payment
// that says what it waits for, the time read once with Change, the "They will ask for" card that follows what is
// typed, the amount on the button and the order folded at the top of a phone. With the real language provider (the
// words are the store's) and the real session context (the card follows the customer of the session); the
// controllers and the sibling screens are fixtures.

vi.unmock('~components/contexts/SessionContext')

const mocks = vi.hoisted(() => ({
  windowSize: { width: 1024, height: 768 },
  orderState: { loading: false, options: { type: 2 }, carts: {} },
  businessDetails: null,
  controllerProps: {},
  momentProps: null,
  preorder: '1'
}))

// the real helpers (the order of the form's fields is sortInputFields')
vi.mock('~ui/utils', async (importOriginal) => await importOriginal())
vi.mock('react-loading-skeleton/dist/skeleton.css', () => ({}))
vi.mock('react-loading-skeleton', () => ({ default: () => <div data-testid='skeleton' /> }))
vi.mock('~ui/hooks/useWindowSize', () => ({ useWindowSize: () => mocks.windowSize }))
vi.mock('~ui/src/components/NotFoundSource', () => ({ NotFoundSource: () => null }))
vi.mock('~ui/src/components/CartContent', () => ({ CartContent: () => null }))
vi.mock('~ui/src/components/UpsellingPage', () => ({ UpsellingPage: () => null }))
vi.mock('~ui/src/components/SignUpForm', () => ({ SignUpForm: () => null }))
vi.mock('~ui/src/components/LoginForm', () => ({ LoginForm: () => null }))
vi.mock('~ui/src/components/AddressDetails', () => ({ AddressDetails: () => <div data-testid='address-details' /> }))
vi.mock('~ui/src/components/PaymentOptions', () => ({ PaymentOptions: () => <div data-testid='payment-options' /> }))
vi.mock('~ui/src/components/PaymentOptionWallet', () => ({ PaymentOptionWallet: () => null }))
vi.mock('~ui/src/components/DriverTips', () => ({ DriverTips: () => null }))
vi.mock('~ui/src/components/Cart', () => ({ Cart: ({ hideProductList }) => (hideProductList ? <div data-testid='totals' /> : <ul data-testid='lines'><li>Burger</li></ul>) }))
vi.mock('~ui/src/components/PlaceSpot', () => ({ PlaceSpot: () => null }))
vi.mock('~ui/src/components/OrderContextUI', () => ({ OrderContextUI: () => null }))
vi.mock('~ui/src/components/BusinessReservation', () => ({ BusinessReservation: () => null }))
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
vi.mock('../OrderDetail', () => ({ OrderDetail: () => null }))
vi.mock('../../RewardsBanner', () => ({ RewardsBanner: () => null }))
vi.mock('../../CheckoutStudentDetails', () => ({ CheckoutStudentDetails: () => null }))
vi.mock('~components/contexts/OrderContext', async () => {
  const { createContext, useContext } = await import('react')
  const OrderContext = createContext()
  return { OrderContext, useOrder: () => useContext(OrderContext) || [mocks.orderState, { confirmCart: () => {} }] }
})
vi.mock('~components/contexts/ConfigContext', () => ({
  useConfig: () => [{
    configs: {
      guest_checkout_enabled: { value: '1' },
      allowed_order_types_guest_checkout: { value: 'pickup|delivery' },
      preorder_status_enabled: { value: mocks.preorder }
    }
  }]
}))
vi.mock('~components/contexts/ValidationsFieldsContext', () => ({ useValidationFields: () => [{ fields: {} }] }))
vi.mock('~components/components/Checkout', () => ({
  Checkout: ({ UIComponent, cartState, uuid, ...rest }) => (
    <UIComponent cart={cartState?.cart} cartState={cartState} businessDetails={mocks.businessDetails} {...mocks.controllerProps} {...rest} />
  )
}))
// the controller of the details form is a fixture that keeps what is written, as the real one's `formState.changes`;
// its UI (UserDetails, UserFormDetailsUI and the form library) is the real one
vi.mock('~components/components/UserFormDetails', () => ({
  UserFormDetails: ({ UIComponent, ...props }) => {
    const [changes, setChanges] = React.useState({})
    const [isEdit, setIsEdit] = React.useState(false)
    const handleChangeInput = (event, many) => {
      if (many) setChanges((current) => ({ ...current, ...Object.fromEntries(Object.values(event).map(({ name, value }) => [name, value])) }))
      else setChanges((current) => ({ ...current, [event.target.name]: event.target.value }))
    }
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
        handleChangeInput={handleChangeInput}
        handleButtonUpdateClick={() => {}}
        handleChangeNotifications={() => {}}
        isRequiredField={() => false}
        showField={() => true}
      />
    )
  }
}))

const GUEST = { id: 5, guest_id: 'g-1', name: 'Ana', lastname: 'Pérez', guest_email: 'ana@example.com', guest_cellphone: '2025554567', country_phone_code: '1' }
const EMPTY_GUEST = { id: 6, guest_id: 'g-2' }
const CASH = { id: 1, gateway: 'cash', paymethod_id: 1 }

const cartOf = (patch = {}) => ({
  uuid: 'cart-1',
  status: 0,
  valid: true,
  valid_products: true,
  valid_address: true,
  valid_maximum: true,
  valid_minimum: true,
  business_id: 1,
  balance: 24.5,
  total: 24.5,
  subtotal: 24.5,
  business: { id: 1, name: 'Demo Kitchen', slug: 'nabe', vertical: 'food', open: true },
  products: [{ id: 10, code: 'p1', name: 'Burger', price: 12, quantity: 2, images: 'https://img.test/burger.png' }, { id: 11, code: 'p2', name: 'Soda', price: 0.5, quantity: 1 }],
  ...patch
})

const FIELDS = (order) => ['name', 'lastname', 'email', 'mobile_phone'].map((code, index) => ({
  order_type_id: order, enabled: true, required: false, required_with_guest: true, validation_field: { id: index + 1, code, name: code, type: 'text' }
}))

const show = ({ user = GUEST, type = 2, cart = cartOf(), dictionary = {}, code = 'en', business, fields = FIELDS(type), controller = {}, width = 1024, sectionsHidden = [] } = {}) => {
  mocks.windowSize = { width, height: 800 }
  mocks.orderState = { loading: false, options: { type }, carts: { 'businessId:1': cart } }
  mocks.businessDetails = { business: business ?? cart.business, loading: false, error: null }
  mocks.controllerProps = {
    paymethodSelected: null,
    handlePaymethodChange: () => {},
    handlerClickPlaceOrder: vi.fn(),
    handleOrderRedirect: () => {},
    placing: false,
    checkoutFieldsState: { loading: false, fields },
    loyaltyPlansState: { result: [] },
    instructionsOptions: { result: [] },
    deliveryOptionSelected: undefined,
    cardList: { cards: [] },
    ...controller
  }
  const Language = createLanguageWrapper(dictionary, code)
  const wrapper = ({ children }) => (
    <SessionContext.Provider value={[{ auth: true, user, token: 't', loading: false }, { login: vi.fn().mockResolvedValue(undefined) }]}>
      <Language>{children}</Language>
    </SessionContext.Provider>
  )
  const theme = themeWithValues((values) => {
    values.pages.checkout.sections = values.pages.checkout.sections.map((section) => sectionsHidden.includes(section.key) ? { ...section, visible: false } : section)
    return values
  })
  return renderWithProviders(<Checkout cartUuid={cart.uuid} handleOrderRedirect={() => {}} handleCheckoutRedirect={() => {}} />, { wrapper, theme })
}

const section = (name) => document.querySelector(`[data-doc-section="${name}"]`)
const placeOrder = () => document.querySelector('[data-doc-control="checkout-place-order"]')

describe('Checkout design A (classic)', () => {
  beforeEach(() => {
    window.scrollTo = () => {}
    window.localStorage.removeItem('user-customer')
    mocks.momentProps = null
    mocks.preorder = '1'
  })

  describe('the steps', () => {
    it('shows two named steps: details the one in work and payment pending', async () => {
      show({ user: EMPTY_GUEST })
      await waitFor(() => expect(section('checkout-progress')).not.toBeNull())
      const names = () => Array.from(section('checkout-progress').querySelectorAll('li')).map((li) => [li.textContent, li.getAttribute('data-state')])
      expect(names()).toEqual([['Your details', 'current'], ['Payment', 'pending']])
      expect(section('checkout-progress')).toHaveTextContent('Step 1 of 2')
    })

    it('details saved and no method yet: details done, payment the one in work; a method chosen: both done', async () => {
      const saved = show({ user: GUEST, fields: [] })
      await waitFor(() => expect(section('checkout-progress')).not.toBeNull())
      const states = () => Array.from(section('checkout-progress').querySelectorAll('li')).map((li) => li.getAttribute('data-state'))
      expect(states()).toEqual(['done', 'current'])
      saved.unmount()

      show({ user: GUEST, fields: [], controller: { paymethodSelected: { id: 1, gateway: 'cash', paymethod_id: 1 } }, cart: cartOf({ paymethod_id: 1 }) })
      await waitFor(() => expect(section('checkout-progress')).not.toBeNull())
      expect(states()).toEqual(['done', 'done'])
    })

    it('the steps carry the store\'s words (Spanish dictionary)', async () => {
      show({ user: EMPTY_GUEST, dictionary: { WEBSITE_CHECKOUT_YOUR_DETAILS: 'Tus datos', WEBSITE_CHECKOUT_PAYMENT: 'Pago' }, code: 'es' })
      await waitFor(() => expect(section('checkout-progress')).not.toBeNull())
      await waitFor(() => expect(section('checkout-progress')).toHaveTextContent('Tus datos'))
      expect(section('checkout-progress')).toHaveTextContent('Pago')
    })

    it('payment waits for the details: it says it opens when they are complete and what is still needed, never "Already chosen"', async () => {
      show({ user: EMPTY_GUEST, controller: { paymethodSelected: { id: 1, gateway: 'cash', paymethod_id: 1 } } })
      await waitFor(() => expect(section('checkout-payment-locked')).not.toBeNull())
      expect(section('checkout-payment-locked')).toHaveTextContent('Opens when you complete your details.')
      expect(section('checkout-payment-locked')).toHaveTextContent('Still needed: your details')
      expect(section('checkout-step-payment')).not.toHaveTextContent('Already chosen')
    })

    it('the same sentence in the store\'s language', async () => {
      show({ user: EMPTY_GUEST, dictionary: { WEBSITE_CHECKOUT_PAYMENT_OPENS_AFTER_DETAILS: 'Se abre cuando completes tus datos.' }, code: 'es' })
      await waitFor(() => expect(section('checkout-payment-locked')).toHaveTextContent('Se abre cuando completes tus datos.'))
    })
  })

  describe('the button', () => {
    it('carries the amount in both steps: "Continue to payment · $24.5" while the details are pending, "Place Order · $24.5" after', async () => {
      const pending = show({ user: EMPTY_GUEST })
      await waitFor(() => expect(placeOrder()).not.toBeNull())
      expect(placeOrder()).toHaveTextContent('Continue to payment · $24.5')
      pending.unmount()

      show({ user: GUEST, controller: { paymethodSelected: { id: 1, gateway: 'cash', paymethod_id: 1 } }, cart: cartOf({ paymethod_id: 1 }) })
      await waitFor(() => expect(placeOrder()).toHaveTextContent('Place Order · $24.5'))
    })
  })

  describe('the amount is what is charged', () => {
    it('the balance on both buttons, the total less what a wallet covers', async () => {
      const pending = show({ user: EMPTY_GUEST, cart: cartOf({ total: 30, balance: 10 }) })
      await waitFor(() => expect(placeOrder()).toHaveTextContent('Continue to payment · $10'))
      pending.unmount()
      show({ user: GUEST, fields: [], controller: { paymethodSelected: CASH }, cart: cartOf({ paymethod_id: 1, total: 30, balance: 10 }) })
      await waitFor(() => expect(placeOrder()).toHaveTextContent('Place Order · $10'))
    })

    it('a free order shows none, even with a card on the cart', async () => {
      show({ user: GUEST, fields: [], controller: { paymethodSelected: CASH }, cart: cartOf({ paymethod_id: 1, total: 30, balance: 0, paymethod_data: { card: { brand: 'visa', last4: '0002' } } }) })
      await waitFor(() => expect(placeOrder()).not.toBeNull())
      expect(placeOrder().textContent).toBe('Place Order')
    })

    it('the folded order of a phone says "Total to pay" for the balance when it is less than the total, "Total" when it is not', async () => {
      show({ width: 390, cart: cartOf({ total: 30, balance: 10 }) })
      await waitFor(() => expect(section('checkout-summary-toggle')).not.toBeNull())
      expect(section('checkout-summary-toggle').querySelector('.amount')).toHaveTextContent('Total to pay: $10')
      cleanup()
      show({ width: 390 })
      await waitFor(() => expect(section('checkout-summary-toggle')).not.toBeNull())
      expect(section('checkout-summary-toggle').querySelector('.amount')).toHaveTextContent('Total: $24.5')
    })
  })

  describe('a card chosen', () => {
    it('the button names the card and carries the amount like every final label, with the same control', async () => {
      show({ user: GUEST, fields: [], controller: { paymethodSelected: { id: 3, gateway: 'stripe', paymethod_id: 3 } }, cart: cartOf({ paymethod_id: 1, paymethod_data: { card: { brand: 'visa', last4: '0002' } } }) })
      await waitFor(() => expect(placeOrder()).toHaveTextContent('Pay with Visa 0002 · $24.5'))
      expect(placeOrder().getAttribute('data-doc-control')).toBe('checkout-place-order')
    })
  })

  describe('the time', () => {
    it('is read once, in the context card, with Change that opens the header\'s picker (a pickup too)', async () => {
      show({ user: GUEST })
      await waitFor(() => expect(section('checkout-time')).not.toBeNull())
      expect(section('checkout-context')).toContainElement(section('checkout-time'))
      expect(section('checkout-time')).toHaveTextContent('ASAP')
      expect(section('checkout-progress')).not.toHaveTextContent('ASAP')
      expect(screen.queryByTestId('moment-picker')).toBeNull()
      fireEvent.click(within(section('checkout-time')).getByRole('button', { name: /Change the time/ }))
      expect(await screen.findByTestId('moment-picker')).toBeInTheDocument()
      expect(mocks.momentProps.isHeader).toBe(true)
    })

    // jsdom does not lay out: the rule that gives the small link a 44 x 44 touch area with any pointer is asserted
    it('Change of the time has a touch area of 44 x 44 for any pointer, without a bigger painted box', async () => {
      show({ user: GUEST })
      await waitFor(() => expect(section('checkout-time')).not.toBeNull())
      expect(cssFor(section('checkout-time'))).toMatch(/\.time-change::after\{[^}]*min-width:44px;[^}]*min-height:44px;/)
    })

    it('a closed store with no time chosen says so, asks for the time and lists it as missing; the button leads there', async () => {
      const handlerClickPlaceOrder = vi.fn()
      show({ user: GUEST, cart: cartOf({ valid_schedule: false }), controller: { handlerClickPlaceOrder, paymethodSelected: { id: 1, gateway: 'cash', paymethod_id: 1 } } })
      await waitFor(() => expect(section('checkout-time')).not.toBeNull())
      expect(section('checkout-time')).toHaveTextContent('The store is closed now. Choose when you want your order.')
      expect(within(section('checkout-time')).getByRole('button', { name: /Choose a time|Change the time/ })).toHaveTextContent('Choose a time')
      expect(screen.getByRole('button', { name: 'a time' })).toBeInTheDocument()
      // the order is not sent: the main button takes the customer to the time
      fireEvent.click(placeOrder())
      await waitFor(() => expect(document.activeElement).toBe(within(section('checkout-time')).getByRole('button')))
      expect(handlerClickPlaceOrder).not.toHaveBeenCalled()
    })
  })

  describe('"They will ask for"', () => {
    const openForm = async () => {
      fireEvent.click(await screen.findByRole('button', { name: 'Edit' }))
      await waitFor(() => expect(document.querySelector('[data-checkout-guest-form], [data-doc-control="profile-form"]')).not.toBeNull())
    }

    it('follows the name and the phone as they are typed, whole, in the order of the form: name, last name, phone, email', async () => {
      show({ user: EMPTY_GUEST })
      await waitFor(() => expect(document.querySelector('[data-checkout-guest-form]')).not.toBeNull())
      const form = document.querySelector('[data-checkout-guest-form]')
      const names = Array.from(form.querySelectorAll('input[name], [data-testid="phone-input"]')).map((input) => input.getAttribute('name') ?? 'phone')
      expect(names).toEqual(['name', 'lastname', 'phone', 'email'])
      expect(section('checkout-will-ask-for')).toHaveTextContent('At the counter they will ask for')
      expect(section('checkout-will-ask-for')).toHaveTextContent('Your name will appear here')

      fireEvent.change(form.querySelector('input[name="name"]'), { target: { name: 'name', value: 'Ana' } })
      await waitFor(() => expect(section('checkout-will-ask-for')).toHaveTextContent('Ana'))
      fireEvent.change(form.querySelector('input[name="lastname"]'), { target: { name: 'lastname', value: 'Martínez' } })
      await waitFor(() => expect(section('checkout-will-ask-for')).toHaveTextContent('Ana Martínez'))
      fireEvent.change(screen.getByTestId('phone-input'), { target: { value: '+12125550148' } })
      await waitFor(() => expect(section('checkout-will-ask-for')).toHaveTextContent('+12125550148'))
    })

    it('the phone is an inline piece that reads left to right inside a line that follows the page\'s side (right to left too)', async () => {
      show({ user: EMPTY_GUEST })
      await waitFor(() => expect(document.querySelector('[data-checkout-guest-form]')).not.toBeNull())
      fireEvent.change(screen.getByTestId('phone-input'), { target: { value: '+12125550148' } })
      await waitFor(() => expect(section('checkout-will-ask-for')).toHaveTextContent('+12125550148'))
      const phone = section('checkout-will-ask-for').querySelector('.ask-phone')
      expect(phone).not.toHaveAttribute('dir')
      expect(phone.querySelector('bdi')).toHaveAttribute('dir', 'ltr')
    })

    it('says who will ask at the door in a delivery, and in the store\'s language', async () => {
      show({ user: EMPTY_GUEST, type: 1, dictionary: { WEBSITE_CHECKOUT_WILL_ASK_FOR_DELIVERY: 'El repartidor preguntará por' }, code: 'es' })
      await waitFor(() => expect(section('checkout-will-ask-for')).toHaveTextContent('El repartidor preguntará por'))
    })

    it('the signed-in customer\'s saved details, whole, when they open the form to change them', async () => {
      show({ user: { ...GUEST } })
      await openForm()
      await waitFor(() => expect(section('checkout-will-ask-for')).toHaveTextContent('Ana Pérez'))
    })
  })

  describe('the order on a phone', () => {
    it('is folded at the top with the items and the total and opens to its lines; the lines are not drawn twice', async () => {
      show({ width: 390 })
      await waitFor(() => expect(section('checkout-summary-toggle')).not.toBeNull())
      const toggle = within(section('checkout-summary-toggle')).getByRole('button')
      expect(toggle).toHaveAttribute('aria-expanded', 'false')
      expect(toggle).toHaveTextContent('Your order · 3 items')
      expect(toggle).toHaveTextContent('$24.5')
      expect(toggle.querySelectorAll('img')).toHaveLength(1)
      expect(screen.queryByTestId('lines')).toBeNull()
      fireEvent.click(toggle)
      expect(toggle).toHaveAttribute('aria-expanded', 'true')
      expect(screen.getAllByTestId('lines')).toHaveLength(1)
    })

    // the words come first: jsdom does not lay out, so the rules that give them the row are asserted
    it('the photos give way to the words: they shrink first and are cut, the label breaks at spaces and keeps two lines', async () => {
      show({ width: 390 })
      await waitFor(() => expect(section('checkout-summary-toggle')).not.toBeNull())
      const css = cssFor(section('checkout-summary-toggle'))
      expect(css).toMatch(/\.thumbs\{[^}]*flex:0 100 auto;[^}]*min-width:0;[^}]*overflow:hidden;/)
      expect(css).toMatch(/\.count\{[^}]*flex:1 1 auto;[^}]*min-width:0;[^}]*overflow-wrap:break-word;/)
      expect(css).toMatch(/\.count\{[^}]*-webkit-line-clamp:2;/)
      expect(css).not.toMatch(/\.count\{[^}]*overflow-wrap:anywhere/)
    })

    it('a wide screen keeps the lines in the summary card and no toggle', async () => {
      show({ width: 1024 })
      await waitFor(() => expect(section('checkout-summary')).not.toBeNull())
      expect(section('checkout-summary-toggle')).toBeNull()
      expect(within(section('checkout-summary')).getByTestId('lines')).toBeInTheDocument()
    })
  })

  // the review of implementation notes (wave 3): "a time" stops the order only where the customer can fix it
  describe('a time that is missing', () => {
    const CLOSED = () => cartOf({ paymethod_id: 1, valid_schedule: false })
    const settle = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 30)) })
    const run = (extra = {}) => {
      const handlerClickPlaceOrder = vi.fn().mockResolvedValue({})
      show({ fields: [], controller: { handlerClickPlaceOrder, paymethodSelected: CASH }, cart: CLOSED(), ...extra })
      return handlerClickPlaceOrder
    }

    it('the note that asks for the time is there only where the time can be changed', async () => {
      run()
      await waitFor(() => expect(section('checkout-time')).toHaveTextContent('Choose when you want your order'))
      cleanup()
      mocks.preorder = '0'
      run()
      await waitFor(() => expect(section('checkout-time')).not.toBeNull())
      expect(section('checkout-time')).not.toHaveTextContent('Choose when you want your order')
      expect(within(section('checkout-time')).queryByRole('button')).toBeNull()
    })

    it('a store the business itself reports open is not closed: the cart is what says so', async () => {
      run({ cart: cartOf({ paymethod_id: 1, business: { ...cartOf().business, open: true } }) })
      await waitFor(() => expect(placeOrder()).not.toBeNull())
      expect(screen.queryByRole('button', { name: 'a time' })).toBeNull()
    })

    it('with the context card: the button takes the customer to the time and sends nothing', async () => {
      const handlerClickPlaceOrder = run()
      await waitFor(() => expect(section('checkout-time')).not.toBeNull())
      fireEvent.click(placeOrder())
      await waitFor(() => expect(document.activeElement).toBe(within(section('checkout-time')).getByRole('button')))
      expect(handlerClickPlaceOrder).not.toHaveBeenCalled()
    })

    it('with no place to read the time on the page (the theme hides where the order goes): the button opens the dialog that changes it', async () => {
      const handlerClickPlaceOrder = run({ sectionsHidden: ['business'] })
      await waitFor(() => expect(placeOrder()).not.toBeNull())
      expect(section('checkout-time')).toBeNull()
      expect(screen.queryByTestId('moment-picker')).toBeNull()
      fireEvent.click(placeOrder())
      expect(await screen.findByTestId('moment-picker')).toBeInTheDocument()
      expect(handlerClickPlaceOrder).not.toHaveBeenCalled()
    })

    it('when the time cannot be changed here (no preorders) it is not a gap: the page keeps the notice it had and the order goes', async () => {
      mocks.preorder = '0'
      const handlerClickPlaceOrder = run()
      await waitFor(() => expect(placeOrder()).not.toBeNull())
      expect(screen.queryByRole('button', { name: 'a time' })).toBeNull()
      fireEvent.click(placeOrder())
      await waitFor(() => expect(handlerClickPlaceOrder).toHaveBeenCalledTimes(1))
    })

    it('a time the cart says is valid is never missing, closed store or not', async () => {
      const handlerClickPlaceOrder = run({ cart: { ...CLOSED(), valid_preorder: true } })
      await waitFor(() => expect(placeOrder()).not.toBeNull())
      expect(screen.queryByRole('button', { name: 'a time' })).toBeNull()
      fireEvent.click(placeOrder())
      await waitFor(() => expect(handlerClickPlaceOrder).toHaveBeenCalledTimes(1))
      await settle()
    })

    it('a time the store\'s schedule does not take is missing, open store or not', async () => {
      const handlerClickPlaceOrder = run({ cart: cartOf({ paymethod_id: 1, valid_preorder: false }) })
      await waitFor(() => expect(screen.getByRole('button', { name: 'a time' })).toBeInTheDocument())
      fireEvent.click(placeOrder())
      await settle()
      expect(handlerClickPlaceOrder).not.toHaveBeenCalled()
    })

    it('the kiosk is never asked for a time', async () => {
      mocks.preorder = '1'
      const handlerClickPlaceOrder = vi.fn().mockResolvedValue({})
      show({ fields: [], controller: { handlerClickPlaceOrder, paymethodSelected: CASH, useKioskApp: true }, cart: CLOSED() })
      await waitFor(() => expect(placeOrder()).not.toBeNull())
      expect(screen.queryByRole('button', { name: 'a time' })).toBeNull()
    })
  })
})
