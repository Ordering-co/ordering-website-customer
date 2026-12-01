import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { createLanguageWrapper } from '../../../../../__tests__/helpers/languageTestUtils'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { SessionContext } from '~components/contexts/SessionContext'
import { cssFor, themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { Checkout } from '../index'
import { CheckoutStepsDesign } from '../CheckoutStepsDesign'

// implementation notes, design C (components.checkout.base.template = steps): one question per screen (When, Who is the order
// for, How are you paying), the named steps over it, the way on that does not go with something missing, a guest's
// details saved before the payment, a review with Change on each line and the real place order button with its
// amount at the end. With the real language provider (the words are the store's), the real session context and the
// real details form (its controller is a fixture that saves into the session); the sibling screens are fixtures.

vi.unmock('~components/contexts/SessionContext')

const mocks = vi.hoisted(() => ({
  windowSize: { width: 1024, height: 768 },
  orderState: { loading: false, options: { type: 2 }, carts: {} },
  businessDetails: null,
  controllerProps: {},
  momentProps: null,
  saveGuest: () => {}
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
          // what the real controller does: the session takes what was saved, then the form hears of it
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

const withTemplate = (template) => themeWithValues((values) => {
  values.components.checkout.base.template = template
  return values
})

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

const show = ({ user = GUEST, type = 2, cart = cartOf(), moment, address, dictionary = {}, code = 'en', fields = FIELDS(type), controller = {}, width = 1024, sectionsHidden = [] } = {}) => {
  mocks.windowSize = { width, height: 800 }
  mocks.orderState = { loading: false, options: { type, ...(moment && { moment }), ...(address && { address: { address } }) }, carts: { 'businessId:1': cart } }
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
  return renderWithProviders(<Checkout cartUuid={cart.uuid} handleOrderRedirect={() => {}} handleCheckoutRedirect={() => {}} />, {
    wrapper,
    theme: themeWithValues((values) => {
      values.components.checkout.base.template = 'steps'
      values.pages.checkout.sections = values.pages.checkout.sections.map((item) => sectionsHidden.includes(item.key) ? { ...item, visible: false } : item)
      return values
    })
  })
}

const section = (name) => document.querySelector(`[data-doc-section="${name}"]`)
const placeOrder = () => document.querySelector('[data-doc-control="checkout-place-order"]')
const next = () => screen.getByRole('button', { name: /^(Next|Back to review)/ })
const title = () => document.querySelector('[data-step-title]:not([hidden] *)')
const typeInto = (form, name, value) => fireEvent.change(form.querySelector(`input[name="${name}"]`), { target: { name, value } })
const fillGuest = (form) => {
  typeInto(form, 'name', 'Ana')
  typeInto(form, 'lastname', 'Martínez')
  fireEvent.change(within(form).getByTestId('phone-input'), { target: { value: '+12125550148' } })
  typeInto(form, 'email', 'ana@example.com')
}
const stepStates = () => Array.from(section('checkout-steps-nav').querySelectorAll('li > [data-state]')).map((node) => [node.textContent.replace(/\(done\)|\(hecho\)/, ''), node.getAttribute('data-state')])
const guestForm = () => waitFor(() => {
  const node = document.querySelector('[data-checkout-guest-form]')
  expect(node).not.toBeNull()
  return node
})

// a customer with saved details and a payment method gets to each question with Next
const toReview = async () => {
  await waitFor(() => expect(title()).toHaveTextContent('When do you want it?'))
  fireEvent.click(next())
  await waitFor(() => expect(title()).toHaveTextContent('Who is the order for?'))
  fireEvent.click(next())
  await waitFor(() => expect(title()).toHaveTextContent('How are you paying?'))
  fireEvent.click(next())
  await waitFor(() => expect(title()).toHaveTextContent('Review and place your order'))
}

describe('Checkout design C (steps)', () => {
  beforeEach(() => {
    window.scrollTo = () => {}
    window.localStorage.removeItem('user-customer')
    mocks.momentProps = null
  })

  describe('the questions', () => {
    it('opens on When with the four named steps, the first in work, and one question on the page', async () => {
      show()
      await waitFor(() => expect(section('checkout-steps-nav')).not.toBeNull())
      expect(stepStates()).toEqual([['When', 'current'], ['Your details', 'pending'], ['Payment', 'pending'], ['Review', 'pending']])
      expect(section('checkout-steps-nav')).toHaveTextContent('Step 1 of 4')
      expect(title()).toHaveTextContent('When do you want it?')
      expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
      // the time is read in the context card, with Change that opens the header's picker
      expect(within(section('checkout-steps-when')).getByText('ASAP')).toBeVisible()
      expect(next()).toBeVisible()
      expect(placeOrder()).toBeNull()
    })

    it('with no place on the page to read the time (a gift card has no store; a theme can hide where the order goes) there is no When question', async () => {
      show({ cart: cartOf({ business_id: null, business: null, products: [{ id: 1, code: 'g', name: 'Gift card', price: 10, quantity: 1 }] }) })
      await waitFor(() => expect(section('checkout-steps-nav')).not.toBeNull())
      expect(stepStates().map(([name]) => name)).toEqual(['Your details', 'Payment', 'Review'])
      expect(title()).toHaveTextContent('Who is the order for?')
      cleanup()
      show({ sectionsHidden: ['business', 'address'], controller: { paymethodSelected: CASH }, cart: cartOf({ paymethod_id: 1 }) })
      await waitFor(() => expect(section('checkout-steps-nav')).not.toBeNull())
      expect(stepStates().map(([name]) => name)).toEqual(['Your details', 'Payment', 'Review'])
    })

    it('each Next goes to the next question and puts the focus on its title; the steps behind are done', async () => {
      show({ controller: { paymethodSelected: CASH }, cart: cartOf({ paymethod_id: 1 }) })
      await waitFor(() => expect(title()).toHaveTextContent('When do you want it?'))
      fireEvent.click(next())
      await waitFor(() => expect(title()).toHaveTextContent('Who is the order for?'))
      await waitFor(() => expect(document.activeElement).toBe(title()))
      expect(title()).toHaveAttribute('tabindex', '-1')
      expect(stepStates()).toEqual([['When', 'done'], ['Your details', 'current'], ['Payment', 'pending'], ['Review', 'pending']])
      fireEvent.click(next())
      await waitFor(() => expect(title()).toHaveTextContent('How are you paying?'))
      await waitFor(() => expect(document.activeElement).toBe(title()))
      expect(within(section('checkout-steps-pay')).getByTestId('payment-options')).toBeVisible()
      // the payment is a block of the page: no step number of the two steps design
      expect(section('checkout-step-payment').querySelector('[aria-hidden="true"]')?.textContent).not.toBe('2')
    })

    it('Back and a step already done go back; the steps not reached are not buttons', async () => {
      show({ controller: { paymethodSelected: CASH }, cart: cartOf({ paymethod_id: 1 }) })
      await waitFor(() => expect(title()).toHaveTextContent('When do you want it?'))
      expect(screen.queryByRole('button', { name: /^Back$/ })).toBeNull()
      expect(section('checkout-steps-nav').querySelectorAll('button')).toHaveLength(0)
      fireEvent.click(next())
      await waitFor(() => expect(title()).toHaveTextContent('Who is the order for?'))
      fireEvent.click(next())
      await waitFor(() => expect(title()).toHaveTextContent('How are you paying?'))
      fireEvent.click(screen.getByRole('button', { name: /^Back$/ }))
      await waitFor(() => expect(title()).toHaveTextContent('Who is the order for?'))
      fireEvent.click(next())
      await waitFor(() => expect(title()).toHaveTextContent('How are you paying?'))
      fireEvent.click(within(section('checkout-steps-nav')).getByRole('button', { name: /When/ }))
      await waitFor(() => expect(title()).toHaveTextContent('When do you want it?'))
      expect(stepStates()[0]).toEqual(['When', 'current'])
    })

    it('the words are the store\'s (Spanish dictionary)', async () => {
      show({
        dictionary: {
          WEBSITE_CHECKOUT_STEPS_WHEN: 'Cuándo',
          WEBSITE_CHECKOUT_STEPS_WHEN_TITLE: '¿Cuándo lo quieres?',
          WEBSITE_CHECKOUT_STEPS_WHO_TITLE: '¿A nombre de quién?',
          WEBSITE_NEXT: 'Siguiente'
        },
        code: 'es'
      })
      await waitFor(() => expect(title()).toHaveTextContent('¿Cuándo lo quieres?'))
      expect(section('checkout-steps-nav')).toHaveTextContent('Cuándo')
      fireEvent.click(screen.getByRole('button', { name: /^Siguiente/ }))
      await waitFor(() => expect(title()).toHaveTextContent('¿A nombre de quién?'))
    })
  })

  describe('When', () => {
    it('a closed store with no time chosen asks for it and does not go on; with a time it does', async () => {
      const first = show({ cart: cartOf({ valid_schedule: false }) })
      await waitFor(() => expect(section('checkout-time')).toHaveTextContent('The store is closed now. Choose when you want your order.'))
      fireEvent.click(next())
      await waitFor(() => expect(section('checkout-steps-needed')).toHaveTextContent('Still needed: a time'))
      expect(title()).toHaveTextContent('When do you want it?')
      expect(stepStates()[0]).toEqual(['When', 'current'])
      first.unmount()

      show({ cart: cartOf({ valid_schedule: false }), moment: '2026-11-25 12:30:00' })
      await waitFor(() => expect(section('checkout-time')).not.toBeNull())
      fireEvent.click(next())
      await waitFor(() => expect(title()).toHaveTextContent('Who is the order for?'))
    })

    it('Change opens the header\'s picker', async () => {
      show()
      await waitFor(() => expect(section('checkout-time')).not.toBeNull())
      fireEvent.click(within(section('checkout-time')).getByRole('button', { name: /Change the time/ }))
      expect(await screen.findByTestId('moment-picker')).toBeInTheDocument()
    })
  })

  describe('Who is the order for', () => {
    it('a guest\'s empty form does not go on: it says what is wrong and nothing is paid or sent', async () => {
      const handlerClickPlaceOrder = vi.fn()
      show({ user: EMPTY_GUEST, controller: { handlerClickPlaceOrder, paymethodSelected: CASH }, cart: cartOf({ paymethod_id: 1 }) })
      await waitFor(() => expect(title()).toHaveTextContent('When do you want it?'))
      fireEvent.click(next())
      await waitFor(() => expect(title()).toHaveTextContent('Who is the order for?'))
      const form = await guestForm()
      expect(within(section('checkout-steps-details')).getByText('Your name will appear here')).toBeVisible()
      fireEvent.click(next())
      await waitFor(() => expect(form.querySelector('[aria-invalid="true"]')).not.toBeNull())
      await waitFor(() => expect(section('checkout-steps-needed')).toHaveTextContent('Still needed: your details'))
      expect(title()).toHaveTextContent('Who is the order for?')
      expect(handlerClickPlaceOrder).not.toHaveBeenCalled()
    })

    it('a guest\'s details are saved before the payment, and the payment question comes after the save, not the order', async () => {
      const handlerClickPlaceOrder = vi.fn()
      const saved = vi.fn()
      show({ user: EMPTY_GUEST, controller: { handlerClickPlaceOrder, paymethodSelected: CASH }, cart: cartOf({ paymethod_id: 1 }) })
      await waitFor(() => expect(title()).toHaveTextContent('When do you want it?'))
      fireEvent.click(next())
      const form = await guestForm()
      fillGuest(form)
      // what the store will hear, as it is typed
      expect(within(section('checkout-steps-details')).getByText('Ana Martínez')).toBeVisible()
      const save = mocks.saveGuest
      mocks.saveGuest = (value) => { saved(value); save(value) }
      expect(title()).toHaveTextContent('Who is the order for?')
      fireEvent.click(next())
      await waitFor(() => expect(saved).toHaveBeenCalledTimes(1))
      expect(saved.mock.calls[0][0]).toMatchObject({ name: 'Ana', lastname: 'Martínez' })
      await waitFor(() => expect(title()).toHaveTextContent('How are you paying?'))
      await act(async () => { await new Promise((resolve) => setTimeout(resolve, 30)) })
      expect(saved).toHaveBeenCalledTimes(1)
      expect(handlerClickPlaceOrder).not.toHaveBeenCalled()
      expect(stepStates()).toEqual([['When', 'done'], ['Your details', 'done'], ['Payment', 'current'], ['Review', 'pending']])
    })

    it('a customer with saved details goes on without the form', async () => {
      show({ user: GUEST, fields: [] })
      await waitFor(() => expect(title()).toHaveTextContent('When do you want it?'))
      fireEvent.click(next())
      await waitFor(() => expect(title()).toHaveTextContent('Who is the order for?'))
      fireEvent.click(next())
      await waitFor(() => expect(title()).toHaveTextContent('How are you paying?'))
    })
  })

  describe('How are you paying', () => {
    it('does not go on without a payment method and says it', async () => {
      show({ user: GUEST, fields: [] })
      await waitFor(() => expect(title()).toHaveTextContent('When do you want it?'))
      fireEvent.click(next())
      await waitFor(() => expect(title()).toHaveTextContent('Who is the order for?'))
      fireEvent.click(next())
      await waitFor(() => expect(title()).toHaveTextContent('How are you paying?'))
      fireEvent.click(next())
      await waitFor(() => expect(section('checkout-steps-needed')).toHaveTextContent('Still needed: a payment method'))
      expect(title()).toHaveTextContent('How are you paying?')
      expect(placeOrder()).toBeNull()
    })
  })

  describe('the review', () => {
    const reviewOf = (...args) => {
      const view = show({ user: GUEST, fields: [], controller: { paymethodSelected: CASH }, cart: cartOf({ paymethod_id: 1, paymethod_data: { card: { brand: 'visa', last4: '4242' } } }), ...args[0] })
      return view
    }

    it('says when, who and how it is paid, each with Change that goes back to that question', async () => {
      reviewOf()
      await toReview()
      const review = section('checkout-steps-review')
      expect(section('checkout-steps-review-when')).toHaveTextContent('ASAP')
      expect(section('checkout-steps-review-when')).toHaveTextContent('Demo Kitchen')
      expect(section('checkout-steps-review-details')).toHaveTextContent('Ana Pérez')
      expect(section('checkout-steps-review-details')).toHaveTextContent('ana@example.com')
      expect(section('checkout-steps-review-pay')).toHaveTextContent('Visa · •••• 4242')
      expect(within(review).getAllByRole('button', { name: /^Change:/ })).toHaveLength(3)
      expect(stepStates()).toEqual([['When', 'done'], ['Your details', 'done'], ['Payment', 'done'], ['Review', 'current']])

      fireEvent.click(within(review).getByRole('button', { name: 'Change: Order for' }))
      await waitFor(() => expect(title()).toHaveTextContent('Who is the order for?'))
      await waitFor(() => expect(document.activeElement).toBe(title()))
      // from the review, the way on is the way back to it
      expect(next()).toHaveTextContent('Back to review')
      fireEvent.click(next())
      await waitFor(() => expect(title()).toHaveTextContent('Review and place your order'))
    })

    it('the phone of the Order for row is an inline piece that reads left to right inside a line that follows the page\'s side', async () => {
      reviewOf()
      await toReview()
      const phone = section('checkout-steps-review-details').querySelector('.review-phone')
      expect(phone).toHaveTextContent('+12025554567')
      expect(phone).not.toHaveAttribute('dir')
      expect(phone.querySelector('bdi')).toHaveAttribute('dir', 'ltr')
    })

    it('a card chosen: the final button names the card and carries the amount, with the same control', async () => {
      reviewOf({ controller: { paymethodSelected: { id: 3, gateway: 'stripe', paymethod_id: 3, data: { id: 'card_1' } } }, cart: cartOf({ paymethod_id: 3, paymethod_data: { card: { brand: 'visa', last4: '0002' } } }) })
      await toReview()
      await waitFor(() => expect(placeOrder()).toHaveTextContent('Pay with Visa 0002 · $24.5'))
      expect(placeOrder().getAttribute('data-doc-control')).toBe('checkout-place-order')
    })

    it('the done mark of a step stays on the first line of a name that takes two', async () => {
      show()
      await waitFor(() => expect(section('checkout-steps-nav')).not.toBeNull())
      expect(cssFor(section('checkout-steps-nav'))).toMatch(/\.seg-label\{[^}]*align-items:flex-start;/)
    })

    it('a time that is missing with no When question (the theme hides where the order goes): the review asks for it in the time dialog, not in a loop of questions', async () => {
      show({ sectionsHidden: ['business', 'address'], controller: { paymethodSelected: CASH }, cart: cartOf({ paymethod_id: 1, valid_schedule: false }) })
      await waitFor(() => expect(title()).toHaveTextContent('Who is the order for?'))
      fireEvent.click(next())
      await waitFor(() => expect(title()).toHaveTextContent('How are you paying?'))
      fireEvent.click(next())
      await waitFor(() => expect(title()).toHaveTextContent('Review and place your order'))
      expect(section('checkout-steps-needed')).toHaveTextContent('Still needed: a time')
      expect(screen.queryByTestId('moment-picker')).toBeNull()
      fireEvent.click(within(section('checkout-steps-needed')).getByRole('button', { name: 'a time' }))
      expect(await screen.findByTestId('moment-picker')).toBeInTheDocument()
      // still the review: no trip to a question that is not there
      expect(title()).toHaveTextContent('Review and place your order')
      // the main button does the same
      cleanup()
      show({ sectionsHidden: ['business', 'address'], controller: { paymethodSelected: CASH }, cart: cartOf({ paymethod_id: 1, valid_schedule: false }) })
      await waitFor(() => expect(title()).toHaveTextContent('Who is the order for?'))
      fireEvent.click(next())
      await waitFor(() => expect(title()).toHaveTextContent('How are you paying?'))
      fireEvent.click(next())
      await waitFor(() => expect(title()).toHaveTextContent('Review and place your order'))
      fireEvent.click(placeOrder())
      expect(await screen.findByTestId('moment-picker')).toBeInTheDocument()
      expect(title()).toHaveTextContent('Review and place your order')
    })

    it('the bill is mounted once on a narrow screen, at the payment question and in the review', async () => {
      show({ width: 390, controller: { paymethodSelected: CASH }, cart: cartOf({ paymethod_id: 1 }) })
      await waitFor(() => expect(title()).toHaveTextContent('When do you want it?'))
      fireEvent.click(next())
      await waitFor(() => expect(title()).toHaveTextContent('Who is the order for?'))
      fireEvent.click(next())
      await waitFor(() => expect(title()).toHaveTextContent('How are you paying?'))
      expect(document.querySelectorAll('[data-doc-section="checkout-totals"]')).toHaveLength(1)
      fireEvent.click(next())
      await waitFor(() => expect(title()).toHaveTextContent('Review and place your order'))
      expect(document.querySelectorAll('[data-doc-section="checkout-totals"]')).toHaveLength(1)
    })

    it('the total says what is paid: the balance, called "Total to pay" when a wallet or a coupon covers part of it', async () => {
      show({ width: 390, controller: { paymethodSelected: CASH }, cart: cartOf({ paymethod_id: 1, total: 30, balance: 10 }) })
      await toReview()
      expect(section('checkout-steps-total')).toHaveTextContent('Total to pay')
      expect(section('checkout-steps-total')).toHaveTextContent('$10')
      expect(placeOrder()).toHaveTextContent('Place Order · $10')
      cleanup()
      show({ width: 390, controller: { paymethodSelected: CASH }, cart: cartOf({ paymethod_id: 1 }) })
      await toReview()
      expect(section('checkout-steps-total')).toHaveTextContent(/^Total\$24.5$/)
    })

    it('a delivery says where it goes in the When row; a pickup does not', async () => {
      reviewOf({ type: 1, address: '350 5th Ave, New York' })
      await toReview()
      expect(section('checkout-steps-review-when')).toHaveTextContent('350 5th Ave, New York')
      cleanup()
      reviewOf({ type: 2 })
      await toReview()
      expect(section('checkout-steps-review-when')).not.toHaveTextContent('5th Ave')
    })

    it('ends with the real place order button with its amount: one click sends the order once', async () => {
      const handlerClickPlaceOrder = vi.fn().mockResolvedValue({})
      reviewOf({ controller: { paymethodSelected: CASH, handlerClickPlaceOrder }, cart: cartOf({ paymethod_id: 1 }) })
      await toReview()
      expect(screen.queryByRole('button', { name: /^Next/ })).toBeNull()
      expect(placeOrder()).toHaveTextContent('Place Order')
      expect(placeOrder()).toHaveTextContent('$24.5')
      expect(handlerClickPlaceOrder).not.toHaveBeenCalled()
      fireEvent.click(placeOrder())
      await waitFor(() => expect(handlerClickPlaceOrder).toHaveBeenCalledTimes(1))
    })

    it('a second click while the order goes does not send it again (the guards of the two steps stand)', async () => {
      const handlerClickPlaceOrder = vi.fn(() => new Promise(() => {}))
      reviewOf({ controller: { paymethodSelected: CASH, handlerClickPlaceOrder }, cart: cartOf({ paymethod_id: 1 }) })
      await toReview()
      fireEvent.click(placeOrder())
      await waitFor(() => expect(handlerClickPlaceOrder).toHaveBeenCalledTimes(1))
      fireEvent.click(placeOrder())
      fireEvent.click(placeOrder())
      await act(async () => { await new Promise((resolve) => setTimeout(resolve, 30)) })
      expect(handlerClickPlaceOrder).toHaveBeenCalledTimes(1)
    })

    it('the lines of the order and the bill are in the column beside the questions on a wide screen, not repeated in the review', async () => {
      reviewOf({ width: 1280 })
      await toReview()
      expect(within(section('checkout-summary')).getByTestId('lines')).toBeInTheDocument()
      expect(section('checkout-steps-order')).toBeNull()
      expect(section('checkout-steps-total')).toBeNull()
    })
  })

  describe('a phone', () => {
    it('keeps the total and the next question in a bar fixed at the bottom; the review puts the order lines in the page', async () => {
      reviewOf390()
      await waitFor(() => expect(title()).toHaveTextContent('When do you want it?'))
      const bar = document.querySelector('.bottom-nav-docked')
      expect(bar).not.toBeNull()
      expect(within(bar).getByText('Total')).toBeVisible()
      expect(within(bar).getByText('$24.5')).toBeVisible()
      expect(within(bar).getByRole('button', { name: /^Next/ })).toBeVisible()
      // no Back in the bar (the steps done are the way back) and no summary column
      expect(within(bar).queryByRole('button', { name: /^Back$/ })).toBeNull()
      expect(section('checkout-summary')).toBeNull()

      fireEvent.click(next())
      await waitFor(() => expect(title()).toHaveTextContent('Who is the order for?'))
      fireEvent.click(next())
      await waitFor(() => expect(title()).toHaveTextContent('How are you paying?'))
      // the bill (with the coupon) is in the page on a phone
      expect(within(section('checkout-steps-pay')).getByTestId('totals')).toBeVisible()
      fireEvent.click(next())
      await waitFor(() => expect(title()).toHaveTextContent('Review and place your order'))
      expect(within(section('checkout-steps-order')).getByTestId('lines')).toBeInTheDocument()
      // the bar ends with the real button
      expect(within(document.querySelector('.bottom-nav-docked')).getByRole('button', { name: /Place Order/ })).toBe(placeOrder())
    })
  })
})

function reviewOf390 () {
  return show({ user: GUEST, fields: [], width: 390, controller: { paymethodSelected: CASH }, cart: cartOf({ paymethod_id: 1 }) })
}

// the design alone, with a view made by hand: what the full page cannot be put in (a pending payment, the kiosk, a
// gap that appears once the review is on screen)
const stubView = (patch = {}) => {
  const placeOrderButton = vi.fn(() => <button type='button' data-doc-control='checkout-place-order' onClick={() => placeOrderButton.clicks++}>Place Order · $24.5</button>)
  placeOrderButton.clicks = 0
  const node = (id) => () => <div data-testid={id} />
  return {
    template: 'steps',
    data: {
      cart: { status: 0 },
      cartPending: false,
      order: { type: 2, label: 'Pickup', isKiosk: false, isFree: false },
      business: { name: 'Demo Kitchen' },
      moment: { label: 'ASAP', canChange: true },
      customer: { name: 'Ana Pérez', phone: '+1 202 555 4567', email: 'ana@example.com', detailsDone: true, formOpen: false, formDirty: false, saving: false },
      total: { label: '$24.5' },
      missing: [],
      progress: { paymentLocked: false, step2Done: true },
      submit: { saving: false },
      bottomBar: { show: false, room: 0 },
      width: 1280,
      ...patch.data
    },
    parts: {
      header: () => false,
      pendingNotice: node('pending-notice'),
      dockedContext: () => false,
      contextCard: node('context-card'),
      customerActions: () => false,
      customerForm: node('customer-form'),
      willAskFor: () => false,
      customerExtras: () => false,
      payment: node('payment'),
      driverTips: () => false,
      totals: node('totals'),
      orderSummary: node('lines'),
      rewards: () => false,
      storeRow: () => false,
      warnings: () => false,
      paymentNotices: () => false,
      placeOrderButton,
      placeOrderError: () => false,
      slowNotice: () => false,
      modals: () => false,
      ...patch.parts
    },
    actions: { goToMissing: vi.fn(), focusAndScrollTo: vi.fn(), placeOrder: vi.fn(), submitGuestForm: vi.fn(() => false), ...patch.actions },
    refs: {},
    renderClassic: vi.fn(() => <div data-testid='classic' />)
  }
}

const showDesign = async (view) => {
  const Language = createLanguageWrapper({}, 'en')
  const wrapper = ({ children }) => <Language>{children}</Language>
  const result = renderWithProviders(<CheckoutStepsDesign view={view} />, { wrapper, theme: withTemplate('steps') })
  await act(async () => {})
  return { ...result, update: (next) => result.rerender(<CheckoutStepsDesign view={next} />) }
}

describe('Checkout design C (steps), on its own', () => {
  it('a payment being confirmed shows its notice and the order, and no questions', async () => {
    const view = stubView({ data: { cartPending: true } })
    await showDesign(view)
    expect(screen.getByTestId('pending-notice')).toBeInTheDocument()
    expect(screen.getByTestId('lines')).toBeInTheDocument()
    expect(section('checkout-steps-nav')).toBeNull()
    expect(placeOrder()).toBeNull()
  })

  it('the kiosk is the classic design', async () => {
    const view = stubView({ data: { order: { type: 2, label: 'Pickup', isKiosk: true, isFree: false } } })
    await showDesign(view)
    expect(view.renderClassic).toHaveBeenCalled()
    expect(screen.getByTestId('classic')).toBeInTheDocument()
    expect(section('checkout-steps-nav')).toBeNull()
  })

  it('a gap that shows up in the review: the main button takes the customer to its question instead of doing nothing', async () => {
    const view = stubView()
    const shown = await showDesign(view)
    for (const heading of ['When do you want it?', 'Who is the order for?', 'How are you paying?']) {
      await waitFor(() => expect(title()).toHaveTextContent(heading))
      fireEvent.click(next())
    }
    await waitFor(() => expect(title()).toHaveTextContent('Review and place your order'))
    fireEvent.click(placeOrder())
    expect(view.parts.placeOrderButton.clicks).toBe(1)

    // the card was removed: a payment gap
    const gap = { key: 'card_required', label: 'a card', selector: '[data-doc-section="checkout-payment-section"]', block: 'payment' }
    shown.update({ ...view, data: { ...view.data, missing: [gap] } })
    expect(section('checkout-steps-needed')).toHaveTextContent('Still needed: a card')
    fireEvent.click(placeOrder())
    expect(view.parts.placeOrderButton.clicks).toBe(1)
    await waitFor(() => expect(title()).toHaveTextContent('How are you paying?'))
    await waitFor(() => expect(view.actions.focusAndScrollTo).toHaveBeenCalledWith(gap.selector))
    // and the way on goes back to the review
    expect(next()).toHaveTextContent('Back to review')
  })

  it('the details question: a signed-in customer\'s unsaved edits are submitted (the form validates) before the payment', async () => {
    const submitGuestForm = vi.fn(() => true)
    const view = stubView({ data: { customer: { name: 'Ana Pérez', detailsDone: true, formOpen: true, formDirty: true, saving: false } }, actions: { submitGuestForm } })
    const shown = await showDesign(view)
    await waitFor(() => expect(title()).toHaveTextContent('When do you want it?'))
    fireEvent.click(next())
    await waitFor(() => expect(title()).toHaveTextContent('Who is the order for?'))
    fireEvent.click(next())
    expect(submitGuestForm).toHaveBeenCalledWith(true)
    expect(title()).toHaveTextContent('Who is the order for?')
    // saved: the form is clean and closed
    shown.update({ ...view, data: { ...view.data, customer: { ...view.data.customer, formOpen: false, formDirty: false } } })
    await waitFor(() => expect(title()).toHaveTextContent('How are you paying?'))
  })
})
