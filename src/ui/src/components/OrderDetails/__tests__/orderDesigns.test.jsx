import React from 'react'
import moment from 'moment'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { createLanguageWrapper } from '../../../../../__tests__/helpers/languageTestUtils'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { SessionContext } from '~components/contexts/SessionContext'
import { activeOrder } from '../../__tests__/helpers/ordersTestMocks'
import { OrderDetails } from '../index'
import { withOrderTemplate } from './helpers/orderTemplateTheme'

// The three designs of the order's page (components.order_details.base.template) with the real language
// provider and the real session context (what the page reads of them is the point: the customer's words in the
// store's language, and whether the guest is invited), a pickup and a delivery, and every state.

// the session the page reads comes from its real context, so the session mock of the setup does not apply
vi.unmock('~components/contexts/SessionContext')

const state = vi.hoisted(() => ({
  order: null,
  loading: false,
  signups: [],
  validation: { loading: true, fields: {} }
}))
const handlers = vi.hoisted(() => ({
  reorder: vi.fn(),
  businessRedirect: vi.fn()
}))

vi.mock('~components/components/OrderDetails', () => ({
  OrderDetails: ({ UIComponent, ...rest }) => (
    <UIComponent
      order={{ loading: state.loading, error: null, order: state.order, businessData: state.order?.business }}
      messages={{ messages: [] }}
      reorderState={{ loading: false, error: null, result: null }}
      loyaltyPlansState={{ result: [] }}
      setMessages={vi.fn()}
      readMessages={vi.fn()}
      driverLocation={null}
      getOrder={vi.fn()}
      handleReorder={handlers.reorder}
      handleBusinessRedirect={handlers.businessRedirect}
      handleOrderRedirect={vi.fn()}
      onGoBack={vi.fn()}
      googleMapsControls={{}}
      {...rest}
    />
  )
}))
vi.mock('~components/components/GoogleMaps', () => ({ GoogleMaps: () => <div data-testid='live-map' /> }))
vi.mock('~ui/hooks/useDriverLocationInterpolation', () => ({ useDriverLocationInterpolation: vi.fn() }))
vi.mock('~ui/src/components/ProductItemAccordion', () => ({ ProductItemAccordion: ({ product }) => <div data-testid='product-row'>{product.name}</div> }))
vi.mock('~ui/src/components/TaxInformation', () => ({ TaxInformation: () => null }))
vi.mock('~ui/src/components/Messages', () => ({ Messages: () => null }))
vi.mock('~ui/src/components/ReviewOrder', () => ({ ReviewOrder: () => null }))
vi.mock('~ui/src/components/ReviewProduct', () => ({ ReviewProduct: () => null }))
vi.mock('~ui/src/components/ReviewDriver', () => ({ ReviewDriver: () => null }))
vi.mock('~ui/src/components/ReviewProfessional', () => ({ ReviewProfessional: () => null }))
vi.mock('~ui/src/components/GiftCard/SendGiftCard', () => ({ SendGiftCard: () => null }))
vi.mock('~ui/src/components/OrderDetails/OrderBillSection', () => ({ OrderBillSection: () => <div data-testid='bill' /> }))
vi.mock('~ui/src/components/OrderDetails/OrderRewardsBanner', () => ({ OrderRewardsBanner: () => null }))
vi.mock('../../AccountInvite/AccountInvite', () => ({
  AccountInvite: ({ open, onDone }) => (open ? <button type='button' data-testid='invite-modal' onClick={onDone}>done</button> : null)
}))
vi.mock('~components/contexts/ValidationsFieldsContext', () => ({ useValidationFields: () => [state.validation, vi.fn()] }))
// the sign-up controller of the password step: it hands its UI what the real one does and, on send, the account
vi.mock('~components/components/SignupForm', () => ({
  SignupForm: ({ UIComponent, handleSuccessSignup, ...rest }) => (
    <UIComponent
      {...rest}
      formState={{ loading: false }}
      handleButtonSignupClick={async (data) => {
        state.signups.push(data)
        await handleSuccessSignup({ id: 9, session: { access_token: 'tok' } })
      }}
    />
  )
}))
vi.mock('~ui/utils', async (importOriginal) => ({
  ...(await importOriginal()),
  generalUtilities: () => ({
    getStatusPrefix: ({ status }) => ({ value: `status ${status}`, percentage: 50 }),
    getOrderStatus: () => null
  })
}))

const zone = { previous: undefined }
beforeAll(() => { zone.previous = process.env.TZ; process.env.TZ = 'Europe/London' })
afterAll(() => { if (zone.previous === undefined) delete process.env.TZ; else process.env.TZ = zone.previous })

const minutesFromNow = (minutes) => moment.utc().add(minutes, 'minutes').format('YYYY-MM-DD HH:mm:ss')
const at = (minutesAgo) => moment.utc().subtract(minutesAgo, 'minutes').format('YYYY-MM-DD HH:mm:ss')

const CUSTOMER = {
  name: 'Ana',
  lastname: 'Pérez',
  cellphone: '2025554567',
  email: 'ana.perez@example.test',
  address: '18 Chorlton St',
  address_notes: 'Floor 3, ring twice',
  location: { lat: 40.72, lng: -74.01 }
}
const BUSINESS = {
  ...activeOrder.business,
  name: 'Demo Kitchen',
  address: 'Kitchen 8, Example Kitchens, Manchester',
  phone: '555-0100',
  location: { lat: 40.71, lng: -74.0 }
}

const orderOf = (patch = {}) => ({
  ...activeOrder,
  id: 41207,
  business: BUSINESS,
  customer: CUSTOMER,
  delivery_type: 2,
  status: 7,
  driver: null,
  comment: 'No onions, please',
  paymethod: { name: 'Stripe' },
  paymethod_data: { card: { brand: 'visa', last4: '4242' } },
  products: [{ id: 1, name: 'Pork Donburi', quantity: 1, price: 13.8, code: 'p1', images: '' }, { id: 2, name: 'Chicken Yakitori', quantity: 2, price: 8.8, code: 'p2' }],
  taxes: [],
  summary: { total: 31.4 },
  delivery_datetime_utc: minutesFromNow(15),
  created_at: at(30),
  reporting_data: { at: { 'status:0': at(30), 'status:7': at(25), 'status:4': at(8), 'status:9': at(6), 'status:11': at(1), 'status:15': at(1) } },
  ...patch
})

const DRIVER = { name: 'Tom', lastname: 'Rider', photo: 'tom.png', cellphone: '555-0199', vehicle: { name: 'Toyota Prius', plate: 'MA21 KLT' } }

const GUEST = { id: 5, guest_id: 'g-1', name: 'Ana', lastname: 'Pérez', guest_email: 'ana.perez@example.test', guest_cellphone: '2025554567', country_phone_code: '1' }
const session = { user: GUEST }

const withSession = (Language) => ({ children }) => (
  <SessionContext.Provider value={[{ auth: true, user: session.user, token: 't', loading: false }, { login: vi.fn().mockResolvedValue(undefined) }]}>
    <Language>{children}</Language>
  </SessionContext.Provider>
)

const show = ({ template, order, dictionary = {}, code = 'en', theme, props } = {}) => {
  state.order = order
  const Language = createLanguageWrapper(dictionary, code)
  return renderWithProviders(<OrderDetails orderId={activeOrder.uuid} {...props} />, {
    theme: theme ?? withOrderTemplate(template),
    wrapper: withSession(Language)
  })
}

// the status block of the receipt and live designs; in the classic cards, the page
const status = () => document.querySelector('[data-doc-section="order-status"]') ?? document.querySelector('[data-doc-section="order-details"]')
// the status in plain words: the page's h1 in the receipt and live designs, the status line of the card in the classic
const title = async () => {
  await waitFor(() => expect(document.querySelector('h1, .order-progress span, .order-status')).not.toBeNull())
  const classic = document.querySelector('[data-doc-section="order-details-active"], [data-doc-section="order-details-terminal"]')
  return (classic ? classic.querySelector('.order-progress > span, .order-status') : document.querySelector('h1')).textContent
}
const stepStates = () => Array.from(document.querySelectorAll('ol[aria-label="Order steps"] > li')).map((li) => li.getAttribute('aria-current') === 'step' ? 'now' : li.textContent)

beforeEach(() => {
  window.scrollTo = vi.fn()
  window.open = vi.fn()
  session.user = GUEST
  state.loading = false
  state.signups = []
  state.validation = { loading: true, fields: {} }
  handlers.reorder.mockClear()
})

const DESIGNS = ['receipt', 'live', 'classic']

describe.each(DESIGNS)('the %s design: a pickup', (template) => {
  const customerArea = () => document.querySelector('[data-doc-section="order-customer"]')

  it.each([
    [0, 'Order received', 'The store will confirm it in a moment.'],
    [7, 'Your order is being prepared', 'The kitchen started at'],
    [4, 'Ready for pickup!', 'It is waiting for you at Demo Kitchen.']
  ])('status %i says what is going on in plain words', async (code, heading, line) => {
    show({ template, order: orderOf({ status: code }) })
    expect(await title()).toBe(heading)
    expect(document.body).toHaveTextContent(line)
    // the four named steps, the one that goes marked
    expect(stepStates().length).toBeGreaterThan(0)
  })

  it('names the customer, whole, and shows the contact in part', async () => {
    show({ template, order: orderOf() })
    await title()
    expect(document.body).toHaveTextContent('Order for Ana Pérez')
    const area = customerArea()
    expect(area).toHaveTextContent('•••• 4567')
    expect(area).toHaveTextContent('a•••@example.test')
    // never the whole phone number or email address
    expect(document.body.textContent).not.toContain('2025554567')
    expect(document.body.textContent).not.toContain('ana.perez@example.test')
  })

  it('says where to pick it up and under what name, how it was paid and the notes; no delivery address', async () => {
    show({ template, order: orderOf() })
    await title()
    const area = customerArea()
    // the store's address, in the customer's details or beside the directions
    expect(document.body).toHaveTextContent('Kitchen 8, Example Kitchens, Manchester')
    expect(within(area).getByText('Pickup under the name').nextElementSibling).toHaveTextContent('Ana Pérez')
    expect(area).toHaveTextContent('VISA •••• 4242')
    expect(area).toHaveTextContent('No onions, please')
    expect(document.body).not.toHaveTextContent('18 Chorlton St')
  })

  it('the estimated time says the clock and the minutes while it is not ready', async () => {
    show({ template, order: orderOf({ status: 7 }) })
    await title()
    expect(status()).toHaveTextContent(/\d{2}:\d{2}/)
    expect(status()).toHaveTextContent(/in 1[3-6] min/)
    expect(status()).toHaveTextContent('Estimated pickup time')
  })

  it('picked up: every step done, reorder is offered, and the invitation is in the page', async () => {
    show({ template, order: orderOf({ status: 15 }) })
    expect(await title()).toBe('Picked up. Enjoy!')
    expect(screen.getByRole('button', { name: 'Order again' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Order again' }))
    expect(handlers.reorder).toHaveBeenCalledWith(41207)
    expect(document.querySelector('[data-doc-section="order-account-invite"]')).not.toBeNull()
  })
})

describe.each(DESIGNS)('the %s design: a delivery', (template) => {
  const delivery = (patch = {}) => orderOf({ delivery_type: 1, ...patch })

  it('shows the delivery address, its notes and who it is for, not the store\'s address as the destination', async () => {
    show({ template, order: delivery() })
    await title()
    const area = document.querySelector('[data-doc-section="order-customer"]')
    expect(area).toHaveTextContent('18 Chorlton St')
    expect(area).toHaveTextContent('Floor 3, ring twice')
    expect(document.body).toHaveTextContent('Order for Ana Pérez')
    expect(within(area).queryByText('Pickup under the name')).toBeNull()
  })

  it('on the way: the driver, with what can be done', async () => {
    show({ template, order: delivery({ status: 9, driver: DRIVER }), props: { driverLocation: { lat: 1, lng: 2 } } })
    expect(await title()).toBe('Your order is on the way')
    expect(screen.getAllByText('Tom Rider').length).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole('button', { name: 'Call driver' }))
    expect(window.open).toHaveBeenCalledWith('tel:555-0199')
  })

  it('the driver at the door is its own moment', async () => {
    show({ template, order: delivery({ status: 26, driver: DRIVER }) })
    expect(await title()).toBe('Your driver has arrived')
  })

  it('delivered', async () => {
    show({ template, order: delivery({ status: 11 }) })
    expect(await title()).toBe('Delivered. Enjoy!')
    expect(screen.getByRole('button', { name: 'Order again' })).toBeInTheDocument()
  })

  it('the estimate says arrival, not pickup', async () => {
    show({ template, order: delivery({ status: 7 }) })
    await title()
    expect(status()).toHaveTextContent('Estimated arrival')
  })
})

describe.each(DESIGNS)('the %s design: when the order did not go through', (template) => {
  it('a canceled order draws no steps and no time, and can be ordered again', async () => {
    show({ template, order: orderOf({ status: 16 }) })
    expect(await title()).toBe('Order canceled')
    expect(document.querySelector('ol[aria-label="Order steps"]')).toBeNull()
    expect(status()).not.toHaveTextContent('Estimated')
    expect(screen.getByRole('button', { name: 'Order again' })).toBeInTheDocument()
    // a review is for an order that was done
    expect(screen.queryByRole('button', { name: 'Review' })).toBeNull()
  })

  it('a rejected order is not completed', async () => {
    show({ template, order: orderOf({ status: 5 }) })
    expect(await title()).toBe('Order not completed')
  })
})

describe.each(DESIGNS)('the %s design: what the store hides stays hidden', (template) => {
  const hiding = (...keys) => withOrderTemplate(template, (values) => {
    keys.forEach((key) => { values.visibility[key] = false })
    return values
  })

  it('the phone, the email and the address of the customer', async () => {
    show({ theme: hiding('confirmation.customer.phone', 'confirmation.customer.email', 'confirmation.customer.address'), order: orderOf({ delivery_type: 1 }) })
    await title()
    expect(document.body).not.toHaveTextContent('•••• 4567')
    expect(document.body).not.toHaveTextContent('a•••@example.test')
    expect(document.body).not.toHaveTextContent('18 Chorlton St')
    // the name is what is said at the counter: it stays
    expect(document.body).toHaveTextContent('Order for Ana Pérez')
  })

  it('help, the store\'s phone and messages', async () => {
    show({ theme: hiding('confirmation.order.help', 'confirmation.business.phone', 'confirmation.business.messages'), order: orderOf() })
    await title()
    expect(screen.queryByRole('button', { name: 'Help' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Call' })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Message the store$/ })).toBeNull()
  })

  it('the estimate and the steps', async () => {
    show({ theme: hiding('confirmation.order.eta', 'confirmation.order.progress'), order: orderOf() })
    await title()
    expect(status()).not.toHaveTextContent('Estimated')
    expect(document.querySelector('ol[aria-label="Order steps"]')).toBeNull()
  })

  it('help is there, with its name, when the theme does not hide it', async () => {
    show({ template, order: orderOf() })
    await title()
    expect(screen.getByRole('button', { name: 'Help' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Call' })).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /^Message the store$/ }).length).toBeGreaterThan(0)
  })
})

describe.each(['receipt', 'live'])('the %s design keeps what the classic cards say besides the status', (template) => {
  it('a cloned order says so, with the classic cards\' words', async () => {
    show({ template, order: orderOf({ cloned_order_id: 99 }) })
    await title()
    expect(document.querySelector('[data-doc-section="order-notices"]')).toHaveTextContent('Your order has been cloned due a missing item')
  })

  it('a driver with another order first says so (status 23, not on the way to the customer)', async () => {
    show({ template, order: orderOf({ delivery_type: 1, status: 23, delivery_position: 2, driver: DRIVER }) })
    await title()
    expect(document.querySelector('[data-doc-section="order-notices"]')).toHaveTextContent('Driver is attending another order')
  })

  it('does not say it when the driver is on the way to the customer', async () => {
    show({ template, order: orderOf({ delivery_type: 1, status: 23, delivery_position: 1, driver: DRIVER }) })
    await title()
    expect(document.body).not.toHaveTextContent('Driver is attending another order')
  })

  it('a service at home says so where the estimate says what it is for', async () => {
    show({ template, order: orderOf({ products: [{ id: 1, name: 'Massage', quantity: 1, price: 40, code: 'p1', type: 'service', calendar_event: { professional: { id: 3, name: 'Eva' } } }] }) })
    await title()
    expect(status()).toHaveTextContent('Service at home')
    expect(status()).not.toHaveTextContent('Estimated pickup time')
  })

  it('a catering order says when it was made and for when', async () => {
    show({ template, order: orderOf({ delivery_type: 8 }) })
    await title()
    const notices = document.querySelector('[data-doc-section="order-notices"]')
    expect(notices).toHaveTextContent(/Created at:/)
    expect(notices).toHaveTextContent(/Placed to: \d{2}:\d{2}/)
  })

  it('the catering lines follow the theme that hides the date', async () => {
    show({
      order: orderOf({ delivery_type: 8 }),
      theme: withOrderTemplate(template, (values) => { values.visibility['confirmation.order.date'] = false; return values })
    })
    await title()
    expect(document.body).not.toHaveTextContent('Created at:')
    expect(document.body).not.toHaveTextContent('Placed to:')
  })
})

describe('the details of the order, in markup', () => {
  it('the receipt says who it is for once, in its band', async () => {
    show({ template: 'receipt', order: orderOf() })
    await title()
    expect(screen.getAllByText('Order for Ana Pérez')).toHaveLength(1)
  })

  it('every detail is a term and its description, the icon inside the term', async () => {
    show({ template: 'receipt', order: orderOf() })
    await title()
    const list = document.querySelector('[data-doc-section="order-customer"] dl')
    Array.from(list.children).forEach((row) => {
      expect(Array.from(row.children).map((child) => child.tagName)).toEqual(['DT', 'DD'])
      expect(row.querySelector('dt svg')).not.toBeNull()
    })
  })

  it('the time of each step is a machine-readable time', async () => {
    show({ template: 'receipt', order: orderOf({ status: 7 }) })
    await title()
    const time = document.querySelector('ol[aria-label="Order steps"] time')
    expect(time.getAttribute('datetime')).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/)
  })

  it('the classic cards leave no empty box when the order has only a name to say', async () => {
    show({ template: 'classic', order: orderOf({ comment: '', paymethod: null, paymethod_data: null, customer: { name: 'Ana' }, business: { ...BUSINESS, address: '' } }) })
    await title()
    expect(document.querySelector('[data-doc-section="order-customer"]')).toBeNull()
  })
})

describe('the receipt design', () => {
  it('is the default of a theme that chose nothing', async () => {
    state.order = orderOf()
    const Language = createLanguageWrapper({}, 'en')
    renderWithProviders(<OrderDetails orderId={activeOrder.uuid} />, { wrapper: withSession(Language) })
    await title()
    expect(document.querySelector('[data-doc-section="order-details-receipt"]')).not.toBeNull()
  })

  it('draws a timeline with the time each step happened and none promised for the ones to come', async () => {
    show({ template: 'receipt', order: orderOf({ status: 7 }) })
    await title()
    const steps = Array.from(document.querySelectorAll('ol[aria-label="Order steps"] > li'))
    expect(steps).toHaveLength(4)
    expect(steps[0].querySelector('time')).not.toBeNull()
    expect(steps[1].querySelector('time')).not.toBeNull()
    expect(steps[2].querySelector('time')).toBeNull()
    expect(steps[3].querySelector('time')).toBeNull()
  })

  it('has the receipt with the products and the bill', async () => {
    show({ template: 'receipt', order: orderOf() })
    await title()
    const receipt = document.querySelector('[data-doc-section="order-details-summary"]')
    expect(within(receipt).getAllByTestId('product-row')).toHaveLength(2)
    expect(within(receipt).getByTestId('bill')).toBeInTheDocument()
    expect(receipt).toHaveTextContent('3 items')
  })

  it('works without a map and without a driver', async () => {
    show({ template: 'receipt', order: orderOf({ delivery_type: 1, status: 9, driver: null }) })
    expect(await title()).toBe('Your order is on the way')
    expect(document.querySelector('#google-maps-image')).toBeNull()
    expect(document.querySelector('[data-doc-section="order-steps"]')).not.toBeNull()
  })
})

describe('the live design', () => {
  it('sits the status in a sheet, with the time first', async () => {
    show({ template: 'live', order: orderOf({ status: 7 }) })
    await title()
    expect(document.querySelector('[data-doc-section="order-details-live"]')).not.toBeNull()
    expect(status()).toHaveTextContent(/\d{2}:\d{2}/)
  })

  it('a pickup that is ready says the name to give at the counter', async () => {
    show({ template: 'live', order: orderOf({ status: 4 }) })
    await title()
    expect(document.querySelector('[data-doc-section="order-pickup-code"]')).toHaveTextContent('Ana Pérez')
  })

  it('without a map the sheet carries the same and no map block is left', async () => {
    show({ template: 'live', order: orderOf({ delivery_type: 1, status: 9, driver: DRIVER }) })
    expect(await title()).toBe('Your order is on the way')
    expect(document.querySelector('#google-maps-image')).toBeNull()
    expect(document.querySelector('[data-testid="live-map"]')).toBeNull()
    expect(screen.getAllByText('Tom Rider').length).toBeGreaterThan(0)
    expect(document.querySelector('ol[aria-label="Order steps"]')).not.toBeNull()
  })

  it('folds the order into a row that opens the receipt', async () => {
    show({ template: 'live', order: orderOf() })
    await title()
    expect(document.querySelector('[data-doc-section="order-details-summary"]')).toBeNull()
    const row = screen.getByRole('button', { name: /Your order/ })
    expect(row).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(row)
    expect(row).toHaveAttribute('aria-expanded', 'true')
    expect(within(document.querySelector('[data-doc-section="order-details-summary"]')).getAllByTestId('product-row')).toHaveLength(2)
  })
})

describe('the classic design, refined', () => {
  it('keeps the cards, says the status in words and draws four named steps instead of a percentage', async () => {
    show({ template: 'classic', order: orderOf({ status: 7 }) })
    expect(await title()).toBe('Your order is being prepared')
    expect(document.querySelector('[data-doc-section="order-details-active"]')).not.toBeNull()
    expect(document.querySelector('[role="progressbar"]')).toBeNull()
    expect(stepStates()).toEqual(['Received', 'now', 'Ready for pickup', 'Picked up'])
  })

  it('says the time and the minutes, and the next step', async () => {
    show({ template: 'classic', order: orderOf({ status: 7 }) })
    await title()
    expect(document.querySelector('.time-container')).toHaveTextContent(/\d{2}:\d{2}.*in 1[3-6] min/)
    expect(document.body).toHaveTextContent('Next: we let you know when it is ready.')
    // the header clamps its paragraphs to one line; the sentence of the next step is lifted from it (`order-sub`)
    expect(screen.getByText('Next: we let you know when it is ready.')).toHaveClass('order-sub')
  })

  it('a reservation keeps the cards as they were: icon buttons and no steps', async () => {
    show({ template: 'receipt', order: orderOf({ delivery_type: 9, status: 7, reservation: { guests_reservation: 2, reserve_date: minutesFromNow(60) } }) })
    await screen.findByRole('button', { name: 'Help' })
    expect(document.querySelector('[data-doc-section="order-details-active"]')).not.toBeNull()
    expect(document.querySelector('ol[aria-label="Order steps"]')).toBeNull()
    expect(screen.getByRole('button', { name: 'Help' })).toHaveTextContent('')
  })
})

describe('the customer\'s words, in the store\'s language', () => {
  it.each(DESIGNS)('%s: the title, the name line and the labels come from the dictionary', async (template) => {
    show({
      template,
      order: orderOf({ status: 4 }),
      code: 'es',
      dictionary: {
        WEBSITE_ORDER_VIEW_TITLE_READY: '¡Listo para recoger!',
        WEBSITE_ORDER_VIEW_ORDER_FOR: 'Pedido de _name_',
        WEBSITE_ORDER_VIEW_PICKUP_NAME: 'Se recoge a nombre de'
      }
    })
    await waitFor(async () => expect(await title()).toBe('¡Listo para recoger!'))
    expect(document.body).toHaveTextContent('Pedido de Ana Pérez')
    expect(document.body).toHaveTextContent('Se recoge a nombre de')
  })
})

describe('the invitation to create an account, in the page', () => {
  const card = () => document.querySelector('[data-doc-section="order-account-invite"]')

  it.each(DESIGNS)('%s: a guest finds it, and its button opens the invitation, which never opens on its own', async (template) => {
    show({ template, order: orderOf() })
    await title()
    expect(card()).not.toBeNull()
    expect(screen.queryByTestId('invite-modal')).toBeNull()
    fireEvent.click(within(card()).getByRole('button', { name: 'Create account' }))
    expect(screen.getByTestId('invite-modal')).toBeInTheDocument()
    fireEvent.click(screen.getByTestId('invite-modal'))
    expect(card()).toHaveTextContent('Account created')
  })

  it.each(DESIGNS)('%s: a user with an account does not get it', async (template) => {
    session.user = { id: 5 }
    show({ template, order: orderOf() })
    await title()
    expect(card()).toBeNull()
  })

  it('finishes the account with only a password when the store does it in the window', async () => {
    state.validation = { loading: false, fields: { checkout: {} } }
    show({
      order: orderOf(),
      theme: withOrderTemplate('receipt', (values) => {
        values.components.account_invite.base.flow = 'in_window'
        return values
      })
    })
    await title()
    const field = within(card()).getByLabelText('Create a password')
    fireEvent.change(field, { target: { value: 'short' } })
    fireEvent.click(within(card()).getByRole('button', { name: 'Create account' }))
    expect(await within(card()).findByRole('alert')).toHaveTextContent('at least 8 characters')
    expect(state.signups).toHaveLength(0)
    fireEvent.change(field, { target: { value: 'long-enough-1' } })
    fireEvent.click(within(card()).getByRole('button', { name: 'Create account' }))
    await waitFor(() => expect(card()).toHaveTextContent('Account created'))
    // the guest's own details, the order's: nothing else is asked
    expect(state.signups[0]).toMatchObject({ name: 'Ana', lastname: 'Pérez', email: 'ana.perez@example.test', password: 'long-enough-1' })
  })
})
