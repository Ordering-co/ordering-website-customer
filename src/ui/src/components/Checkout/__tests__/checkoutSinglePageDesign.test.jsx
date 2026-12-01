import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { createLanguageWrapper } from '../../../../../__tests__/helpers/languageTestUtils'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { SessionContext } from '~components/contexts/SessionContext'
import { cssFor, themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { Checkout } from '../index'

// implementation notes, design B (components.checkout.base.template = single_page): the blocks of one sheet, a payment that is
// never locked, the place order button with its amount always in view that names what is missing and, for a guest,
// saves the details typed in the page before it places the order, once. With the real language provider (the words
// are the store's), the real session context and the real details form (its controller is a fixture that saves into
// the session); the sibling screens are fixtures.

vi.unmock('~components/contexts/SessionContext')

const mocks = vi.hoisted(() => ({
  windowSize: { width: 1024, height: 768 },
  orderState: { loading: false, options: { type: 2 }, carts: {} },
  businessDetails: null,
  controllerProps: {},
  momentProps: null,
  saveGuest: () => {},
  saveDelay: 0
}))

// the real helpers (the order of the form's fields is sortInputFields')
vi.mock('~ui/utils', async (importOriginal) => await importOriginal())
// a number that reads as a national one of the country +1
vi.mock('libphonenumber-js', () => ({
  default: (value) => ({ nationalNumber: String(value).replace(/\D/g, '').slice(-10), countryCallingCode: '1', isValid: () => true })
}))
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
vi.mock('~ui/src/components/InputPhoneNumber', () => ({
  InputPhoneNumber: ({ setValue, handleIsValid, label }) => (
    <input data-testid='phone-input' aria-label={label} onChange={(e) => { handleIsValid?.(true); setValue?.(e.target.value, true) }} />
  )
}))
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
      preorder_status_enabled: { value: '1' }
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
        handleButtonUpdateClick={() => {
          // what the real controller does: the session takes what was saved, then the form hears of it (a save can take
          // its time: mocks.saveDelay)
          const finish = () => {
            mocks.saveGuest({
              name: changes.name,
              lastname: changes.lastname,
              guest_email: changes.email,
              guest_cellphone: changes.cellphone,
              country_phone_code: changes.country_phone_code
            })
            setChanges({})
            setIsEdit(false)
            props.handleSuccessUpdate?.()
          }
          if (mocks.saveDelay) setTimeout(finish, mocks.saveDelay)
          else finish()
        }}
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

// the session holds its user in state, so a save of the details reaches what the page reads, as the real one
const SessionHolder = ({ initial, children }) => {
  const [user, setUser] = React.useState(initial)
  mocks.saveGuest = (saved) => setUser((current) => ({ ...current, ...saved }))
  return (
    <SessionContext.Provider value={[{ auth: true, user, token: 't', loading: false }, { login: vi.fn().mockResolvedValue(undefined) }]}>
      {children}
    </SessionContext.Provider>
  )
}

const show = ({ user = GUEST, type = 2, cart = cartOf(), dictionary = {}, code = 'en', fields = FIELDS(type), controller = {}, width = 1024, props = {}, template = 'single_page', sectionsHidden = [] } = {}) => {
  mocks.windowSize = { width, height: 800 }
  mocks.orderState = { loading: false, options: { type }, carts: { 'businessId:1': cart } }
  mocks.businessDetails = { business: cart.business, loading: false, error: null }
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
    <SessionHolder initial={user}>
      <Language>{children}</Language>
    </SessionHolder>
  )
  const theme = themeWithValues((values) => {
    values.components.checkout.base.template = template
    values.pages.checkout.sections = values.pages.checkout.sections.map((section) => sectionsHidden.includes(section.key) ? { ...section, visible: false } : section)
    return values
  })
  return renderWithProviders(<Checkout cartUuid={cart.uuid} handleOrderRedirect={() => {}} handleCheckoutRedirect={() => {}} {...props} />, { wrapper, theme })
}

const section = (name) => document.querySelector(`[data-doc-section="${name}"]`)
const placeOrder = () => document.querySelector('[data-doc-control="checkout-place-order"]')
const typeInto = (form, name, value) => fireEvent.change(form.querySelector(`input[name="${name}"]`), { target: { name, value } })
const fillGuest = (form) => {
  typeInto(form, 'name', 'Ana')
  typeInto(form, 'lastname', 'Martínez')
  fireEvent.change(within(form).getByTestId('phone-input'), { target: { value: '+12125550148' } })
  typeInto(form, 'email', 'ana@example.com')
}

describe('Checkout design B (single_page)', () => {
  beforeEach(() => {
    window.scrollTo = () => {}
    window.localStorage.removeItem('user-customer')
    mocks.momentProps = null
    mocks.saveDelay = 0
  })

  describe('the sheet', () => {
    it('has the blocks of one page and no steps: no progress, no "Continue", a payment that is never locked', async () => {
      show({ user: EMPTY_GUEST })
      await waitFor(() => expect(section('checkout-block-details')).not.toBeNull())
      expect(section('checkout-block-when')).toHaveTextContent('When and where')
      expect(section('checkout-block-details')).toHaveTextContent('Who the order is for')
      expect(section('checkout-block-payment')).not.toBeNull()
      expect(section('checkout-progress')).toBeNull()
      expect(section('checkout-payment-locked')).toBeNull()
      expect(section('checkout-step-payment').querySelector('[hidden]')).toBeNull()
      expect(screen.getByTestId('payment-options')).toBeVisible()
      expect(placeOrder()).toHaveTextContent('Place Order · $24.5')
      expect(placeOrder()).not.toHaveTextContent('Continue')
      // the same blocks the e2e and the docs find in the two steps
      expect(section('checkout-customer-details')).toContainElement(document.querySelector('[data-checkout-guest-form]'))
    })

    it('a method already chosen is changed with a small link, as the time is: not the two steps\' button', async () => {
      show({ fields: [], controller: { paymethodSelected: CASH }, cart: cartOf({ paymethod_id: 1, business: { ...cartOf().business, paymethods: [{ paymethod: { id: 1, gateway: 'cash', name: 'Cash' } }] } }) })
      await waitFor(() => expect(section('checkout-step-payment')).not.toBeNull())
      const change = within(section('checkout-step-payment')).getByRole('button', { name: 'Change' })
      const time = within(section('checkout-time')).getByRole('button', { name: /Change the time/ })
      expect(change.className).toContain('button-link-style')
      expect(change.className).toContain('payment-change')
      expect(cssFor(section('checkout-step-payment'))).toMatch(/\.payment-change::after\{[^}]*min-width:44px;[^}]*min-height:44px;/)
      // the same look: only the class that names each differs
      const look = (node) => node.className.split(' ').filter((name) => !['payment-change', 'time-change'].includes(name)).sort().join(' ')
      expect(look(change)).toBe(look(time))
    })

    it('the amount is what is charged: the balance, a free order has none', async () => {
      show({ fields: [], controller: { paymethodSelected: CASH }, cart: cartOf({ paymethod_id: 1, total: 30, balance: 10 }) })
      await waitFor(() => expect(placeOrder()).toHaveTextContent('Place Order · $10'))
      cleanup()
      show({ fields: [], controller: { paymethodSelected: CASH }, cart: cartOf({ paymethod_id: 1, total: 30, balance: 0 }) })
      await waitFor(() => expect(placeOrder()).not.toBeNull())
      expect(placeOrder().textContent).toBe('Place Order')
    })

    it('a card chosen: the button names the card and carries the amount, with the same control', async () => {
      show({ fields: [], controller: { paymethodSelected: { id: 3, gateway: 'stripe', paymethod_id: 3 } }, cart: cartOf({ paymethod_id: 1, paymethod_data: { card: { brand: 'visa', last4: '0002' } } }) })
      await waitFor(() => expect(placeOrder()).toHaveTextContent('Pay with Visa 0002 · $24.5'))
      expect(placeOrder().getAttribute('data-doc-control')).toBe('checkout-place-order')
    })

    it('the headings come in the store\'s language', async () => {
      show({ dictionary: { WEBSITE_CHECKOUT_WHEN_AND_WHERE: 'Cuándo y dónde', WEBSITE_CHECKOUT_ORDER_FOR: 'A nombre de quién' }, code: 'es' })
      await waitFor(() => expect(section('checkout-block-when')).toHaveTextContent('Cuándo y dónde'))
      expect(section('checkout-block-details')).toHaveTextContent('A nombre de quién')
    })

    it('says "Done" on the blocks that are, and the saved details read as who the order is for, whole', async () => {
      show({ user: GUEST, fields: [], controller: { paymethodSelected: CASH }, cart: cartOf({ paymethod_id: 1 }) })
      await waitFor(() => expect(section('checkout-block-details')).not.toBeNull())
      expect(section('checkout-block-when')).toHaveTextContent('Done')
      expect(section('checkout-block-details')).toHaveTextContent('Done')
      expect(section('checkout-block-details').querySelector('[data-doc-section="checkout-will-ask-for"]')).toHaveTextContent('Ana Pérez')
    })

    it('a closed store with no time: the When block says Missing, asks for the time and the button leads there', async () => {
      const handlerClickPlaceOrder = vi.fn()
      show({ cart: cartOf({ valid_schedule: false }), controller: { handlerClickPlaceOrder, paymethodSelected: CASH } })
      await waitFor(() => expect(section('checkout-time')).not.toBeNull())
      expect(section('checkout-block-when')).toHaveTextContent('Missing')
      expect(section('checkout-time')).toHaveTextContent('The store is closed now. Choose when you want your order.')
      fireEvent.click(placeOrder())
      await waitFor(() => expect(document.activeElement).toBe(within(section('checkout-time')).getByRole('button')))
      expect(handlerClickPlaceOrder).not.toHaveBeenCalled()
    })
  })

  describe('the button always in view', () => {
    it('is in the summary card beside the sheet on a wide screen, with the amount', async () => {
      show({ width: 1024 })
      await waitFor(() => expect(placeOrder()).not.toBeNull())
      expect(section('checkout-summary')).toContainElement(placeOrder())
      expect(placeOrder()).toHaveTextContent('Place Order · $24.5')
    })

    it('is in the fixed bar of a phone (and a tablet), with the amount and the same control for e2e', async () => {
      show({ width: 390 })
      await waitFor(() => expect(placeOrder()).not.toBeNull())
      expect(document.querySelectorAll('[data-doc-control="checkout-place-order"]')).toHaveLength(1)
      expect(section('checkout-summary')).not.toContainElement(placeOrder())
      expect(placeOrder().closest('[class]').parentElement).not.toBe(section('checkout-summary'))
      expect(placeOrder()).toHaveTextContent('Place Order · $24.5')
    })

    it('names what is missing as buttons and takes the customer to that block instead of sending', async () => {
      const handlerClickPlaceOrder = vi.fn()
      show({ user: GUEST, controller: { handlerClickPlaceOrder }, fields: [] })
      await waitFor(() => expect(section('checkout-block-payment')).not.toBeNull())
      const list = await screen.findByText(/Still needed:/)
      const payment = within(list.closest('p')).getByRole('button', { name: 'a payment method' })
      fireEvent.click(payment)
      expect(handlerClickPlaceOrder).not.toHaveBeenCalled()
      fireEvent.click(placeOrder())
      expect(handlerClickPlaceOrder).not.toHaveBeenCalled()
    })
  })

  describe('a guest: the details typed in the page are saved, then the order is placed', () => {
    it('one click saves the details and places the order once; before the save nothing is sent', async () => {
      const handlerClickPlaceOrder = vi.fn().mockResolvedValue({})
      show({ user: EMPTY_GUEST, controller: { handlerClickPlaceOrder, paymethodSelected: CASH }, cart: cartOf({ paymethod_id: 1 }) })
      const form = await waitFor(() => {
        const node = document.querySelector('[data-checkout-guest-form]')
        expect(node).not.toBeNull()
        return node
      })
      fillGuest(form)
      expect(handlerClickPlaceOrder).not.toHaveBeenCalled()
      fireEvent.click(placeOrder())
      await waitFor(() => expect(handlerClickPlaceOrder).toHaveBeenCalledTimes(1))
      await act(async () => { await new Promise((resolve) => setTimeout(resolve, 30)) })
      expect(handlerClickPlaceOrder).toHaveBeenCalledTimes(1)
    })

    it('a second click while the order goes does not send it again (the guards of the two steps stand)', async () => {
      const handlerClickPlaceOrder = vi.fn(() => new Promise(() => {}))
      show({ user: EMPTY_GUEST, controller: { handlerClickPlaceOrder, paymethodSelected: CASH }, cart: cartOf({ paymethod_id: 1 }) })
      const form = await waitFor(() => {
        const node = document.querySelector('[data-checkout-guest-form]')
        expect(node).not.toBeNull()
        return node
      })
      fillGuest(form)
      fireEvent.click(placeOrder())
      await waitFor(() => expect(handlerClickPlaceOrder).toHaveBeenCalledTimes(1))
      fireEvent.click(placeOrder())
      fireEvent.click(placeOrder())
      await act(async () => { await new Promise((resolve) => setTimeout(resolve, 30)) })
      expect(handlerClickPlaceOrder).toHaveBeenCalledTimes(1)
    })

    it('says it is placing the order only while the save the button asked for goes; a save from an Enter in a field keeps the button\'s label', async () => {
      mocks.saveDelay = 150
      show({ user: EMPTY_GUEST, controller: { handlerClickPlaceOrder: vi.fn().mockResolvedValue({}), paymethodSelected: CASH }, cart: cartOf({ paymethod_id: 1 }) })
      const form = await waitFor(() => {
        const node = document.querySelector('[data-checkout-guest-form]')
        expect(node).not.toBeNull()
        return node
      })
      fillGuest(form)
      // Enter in a field: the form is sent without the button
      fireEvent.submit(form)
      await waitFor(() => expect(form.isConnected && placeOrder().getAttribute('aria-busy')).toBe('true'))
      expect(placeOrder()).toHaveTextContent('Place Order · $24.5')
      expect(placeOrder()).not.toHaveTextContent('Placing your order')
      await waitFor(() => expect(document.querySelector('[data-checkout-guest-form]')).toBeNull())
    })

    it('the button\'s own save reads "Placing your order..." while it goes', async () => {
      mocks.saveDelay = 150
      show({ user: EMPTY_GUEST, controller: { handlerClickPlaceOrder: vi.fn().mockResolvedValue({}), paymethodSelected: CASH }, cart: cartOf({ paymethod_id: 1 }) })
      const form = await waitFor(() => {
        const node = document.querySelector('[data-checkout-guest-form]')
        expect(node).not.toBeNull()
        return node
      })
      fillGuest(form)
      fireEvent.click(placeOrder())
      await waitFor(() => expect(placeOrder()).toHaveTextContent('Placing your order'))
    })

    it('a form the customer left invalid is not saved and places nothing, and says what is wrong', async () => {
      const handlerClickPlaceOrder = vi.fn().mockResolvedValue({})
      show({ user: EMPTY_GUEST, controller: { handlerClickPlaceOrder, paymethodSelected: CASH }, cart: cartOf({ paymethod_id: 1 }) })
      const form = await waitFor(() => {
        const node = document.querySelector('[data-checkout-guest-form]')
        expect(node).not.toBeNull()
        return node
      })
      typeInto(form, 'name', 'Ana')
      fireEvent.click(placeOrder())
      await waitFor(() => expect(form.querySelector('[aria-invalid="true"]')).not.toBeNull())
      await act(async () => { await new Promise((resolve) => setTimeout(resolve, 30)) })
      expect(handlerClickPlaceOrder).not.toHaveBeenCalled()
    })

    it('saved details and no edits: the click places the order, without opening the form', async () => {
      const handlerClickPlaceOrder = vi.fn().mockResolvedValue({})
      show({ user: GUEST, fields: [], controller: { handlerClickPlaceOrder, paymethodSelected: CASH }, cart: cartOf({ paymethod_id: 1 }) })
      await waitFor(() => expect(placeOrder()).not.toBeNull())
      fireEvent.click(placeOrder())
      await waitFor(() => expect(handlerClickPlaceOrder).toHaveBeenCalledTimes(1))
    })
  })

  // the review of implementation notes (wave 3)
  describe('what the one page does not let through', () => {
    const settle = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 30)) })

    it('the kiosk keeps the two steps and cannot order without a name', async () => {
      const handlerClickPlaceOrder = vi.fn().mockResolvedValue({})
      show({ user: GUEST, fields: [], props: { useKioskApp: true }, controller: { handlerClickPlaceOrder, paymethodSelected: CASH }, cart: cartOf({ paymethod_id: 1 }) })
      await waitFor(() => expect(placeOrder()).not.toBeNull())
      expect(document.querySelector('[data-checkout-design="single_page"]')).toBeNull()
      expect(section('checkout-step-payment')).not.toBeNull()
      fireEvent.click(placeOrder())
      await settle()
      expect(handlerClickPlaceOrder).not.toHaveBeenCalled()
      fireEvent.change(screen.getByPlaceholderText('Write your name'), { target: { value: 'Ana' } })
      await waitFor(() => expect(placeOrder()).toHaveTextContent('Place Order'))
      fireEvent.click(placeOrder())
      await waitFor(() => expect(handlerClickPlaceOrder).toHaveBeenCalledTimes(1))
      expect(handlerClickPlaceOrder.mock.calls[0][1]).toMatchObject({ on_behalf_of: 'Ana' })
    })

    it('an order that stopped being placeable while the details were saved is not sent after the save', async () => {
      const handlerClickPlaceOrder = vi.fn().mockResolvedValue({})
      show({ user: EMPTY_GUEST, controller: { handlerClickPlaceOrder, paymethodSelected: CASH }, cart: cartOf({ paymethod_id: 1 }) })
      const form = await waitFor(() => {
        const node = document.querySelector('[data-checkout-guest-form]')
        expect(node).not.toBeNull()
        return node
      })
      fillGuest(form)
      // the order context is busy once the save goes through (what the button is disabled for)
      const save = mocks.saveGuest
      mocks.saveGuest = (saved) => {
        mocks.orderState = { ...mocks.orderState, loading: true }
        save(saved)
      }
      fireEvent.click(placeOrder())
      await waitFor(() => expect(document.querySelector('[data-checkout-guest-form]')).toBeNull())
      await settle()
      expect(handlerClickPlaceOrder).not.toHaveBeenCalled()
      expect(placeOrder()).toBeDisabled()
    })

    it('a theme that hides the customer section: the button asks for the details in their dialog, as the two steps do', async () => {
      const handlerClickPlaceOrder = vi.fn().mockResolvedValue({})
      show({ user: EMPTY_GUEST, sectionsHidden: ['customer'], controller: { handlerClickPlaceOrder, paymethodSelected: CASH }, cart: cartOf({ paymethod_id: 1 }) })
      await waitFor(() => expect(placeOrder()).not.toBeNull())
      expect(section('checkout-customer-details')).toBeNull()
      fireEvent.click(placeOrder())
      expect(await screen.findByRole('dialog')).toBeInTheDocument()
      expect(handlerClickPlaceOrder).not.toHaveBeenCalled()
    })

    it('a school order with no student takes the customer to where the student is chosen', async () => {
      const handlerClickPlaceOrder = vi.fn().mockResolvedValue({})
      const scrolled = vi.fn()
      Element.prototype.scrollIntoView = scrolled
      show({ user: GUEST, fields: [], controller: { handlerClickPlaceOrder, paymethodSelected: CASH }, cart: cartOf({ paymethod_id: 1, business: { ...cartOf().business, vertical: 'school' } }) })
      await waitFor(() => expect(placeOrder()).not.toBeNull())
      fireEvent.click(placeOrder())
      await waitFor(() => expect(scrolled).toHaveBeenCalled())
      expect(section('checkout-customer-details')).toBe(scrolled.mock.contexts[0])
      expect(handlerClickPlaceOrder).not.toHaveBeenCalled()
    })

    it('no place to read the time (a gift card has no store; a theme can hide where the order goes): no When block', async () => {
      show({ cart: cartOf({ business_id: null, business: null, products: [{ id: 1, code: 'g', name: 'Gift card', price: 10, quantity: 1 }] }) })
      await waitFor(() => expect(section('checkout-block-details')).not.toBeNull())
      expect(section('checkout-block-when')).toBeNull()
      cleanup()
      show({ sectionsHidden: ['business', 'address'] })
      await waitFor(() => expect(section('checkout-block-details')).not.toBeNull())
      expect(section('checkout-block-when')).toBeNull()
    })
  })
})
