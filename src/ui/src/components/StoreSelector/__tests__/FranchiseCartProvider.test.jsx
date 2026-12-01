import React from 'react'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, useHistory, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { EventProvider } from '~components/contexts/EventContext'
import { useCartTransfer } from '~components/contexts/OrderContext/cartTransfer'
import { OrderProvider, useOrder } from '~components/contexts/OrderContext'
import { FranchiseCartGate, useFranchiseCart } from '~/contexts/FranchiseCartContext'
import { readChosenStore } from '~/utils/franchiseStore'
import { franchiseSlug } from '~/utils/siteSettings'
import settings from '~/config'
import { PlatformThemeProvider, themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { FranchiseCartProvider } from '../FranchiseCartProvider'
import { FranchiseCartDialog } from '../FranchiseCartDialog'

vi.unmock('@loadable/component')
vi.unmock('~components/contexts/EventContext')
vi.unmock('~components/contexts/OrderContext')

const api = vi.hoisted(() => ({ menu: null, prepareAdd: vi.fn(), addresses: vi.fn(), getOptions: vi.fn(), saveOptions: vi.fn(), addProduct: vi.fn() }))
vi.mock('~components/contexts/ApiContext', () => {
  const ordering = {
    project: 'demo',
    root: 'https://api.ordering.test',
    setAccessToken: () => ({
      orderOptions: () => ({ get: api.getOptions, save: api.saveOptions }),
      users: () => ({ addresses: () => ({ where: () => ({ get: api.addresses }) }) }),
      carts: () => ({ addProduct: api.addProduct })
    })
  }
  return { useApi: () => [ordering] }
})
vi.mock('~components/contexts/SessionContext', () => ({
  useSession: () => [{ auth: true, loading: false, token: 'test-token', user: { id: 8 } }, { logout: vi.fn() }]
}))
vi.mock('~components/contexts/WebsocketContext', () => {
  const socket = { getId: () => 'socket-id', on: vi.fn(), off: vi.fn(), join: vi.fn(), leave: vi.fn() }
  return { useWebsocket: () => socket }
})
vi.mock('~components/contexts/ToastContext', () => ({
  useToastActions: () => ({ showToast: vi.fn() }),
  ToastType: { Info: 'info', Success: 'success' }
}))
vi.mock('~/pages/FranchiseMenu/franchiseMenu', () => ({ useFranchiseMenu: () => api.menu ?? { mode: 'brand' } }))
vi.mock('~ui/src/components/Overlay/lazyOverlay', () => ({
  LazyDialog: ({ children, onClose, title }) => (
    <section role='dialog' aria-label={title}>
      <button type='button' onClick={onClose}>Close dialog</button>
      {children}
    </section>
  )
}))
vi.mock('../index', () => ({
  StoreSelector: ({ onChoose }) => (
    <button type='button' onClick={() => onChoose(target, { type: 2 })}>Order pickup</button>
  )
}))

const target = { id: 12, slug: 'pickup-branch', name: 'Pickup branch' }
const product = { id: 121, line_id: 4, name: 'Soup', quantity: 1 }
const source = { uuid: 'source', business_id: 7, products: [product], total: 12 }
const destination = { uuid: 'destination', business_id: 12, products: [{ ...product, id: 126, line_id: 5 }], total: 13 }
const initialOptions = { type: 1, address_id: 3, address: { location: { lat: 30, lng: -97 } }, city_id: 9 }
const response = result => ({ status: 200, content: { error: false, result } })
const occupied = {
  ok: false,
  json: async () => ({ error: true, error_codes: ['cart.destination_occupied'], result: ['Occupied'] })
}
const typeRejected = { status: 400, content: { error: true, result: ['Could not save pickup'] } }
const transferred = {
  ok: true,
  json: async () => ({
    error: false,
    result: { cart: destination, unavailable: [], discarded: { offers: [], wallets: [], context: [] } }
  })
}

const theme = themeWithValues(values => {
  Object.assign(values.site, { mode: 'franchise', franchise_id: 37, main_store: 7, franchise_store_choice: 'menu_first' })
  return values
})
const franchise = franchiseSlug(theme, settings)
const strategy = {
  getItem: async () => null,
  setItem: async () => {},
  removeItem: async () => {}
}

const OrderControls = () => {
  const [{ options, carts, orderOptionsStatus }, { addProduct }] = useOrder()
  const { saveCartOrderType } = useCartTransfer()
  const { chooseBeforeAdd } = useFranchiseCart()
  const location = useLocation()
  const history = useHistory()

  return (
    <>
      <output aria-label='Order type'>{options.type}</output>
      <output aria-label='Order options'>{orderOptionsStatus}</output>
      <output aria-label='Cart UUIDs'>{Object.values(carts).map(cart => cart.uuid).join(', ')}</output>
      <output aria-label='Path'>{location.pathname}</output>
      <button type='button' onClick={() => history.push('/profile')}>Leave checkout</button>
      <button type='button' onClick={() => history.goBack()}>Back to checkout</button>
      <button type='button' onClick={() => saveCartOrderType({ type: 2 })}>Switch to pickup</button>
      <button type='button' onClick={() => addProduct(product, { business_id: 7 })}>Add soup</button>
      <button type='button' onClick={() => chooseBeforeAdd(async (store, { addProductOnce }) => {
        await api.prepareAdd()
        const item = { ...product, id: 126 }
        const confirmed = await addProductOnce({ productId: item.id, quantity: item.quantity, submit: () => addProduct(item, { business_id: store.id }) })
        return confirmed ? { location: `/store/${store.slug}` } : false
      }, product.name)}>
        Choose branch for soup
      </button>
    </>
  )
}

const checkoutMounted = vi.fn()
const Checkout = () => {
  React.useEffect(() => { checkoutMounted() }, [])
  return <button type='button'>Pay now</button>
}

const RefreshOnMount = () => {
  const [, { refreshOrderOptions }] = useOrder()
  React.useEffect(() => { checkoutMounted(); refreshOrderOptions() }, [])
  return <button type='button'>Review group</button>
}

const tree = (path = '/', enabled = true, orderProps = {}) => (
  <PlatformThemeProvider theme={theme}>
    <MemoryRouter initialEntries={[path]}>
      <EventProvider>
        <OrderProvider franchiseMenuFirst={enabled} strategy={strategy} isDisableToast disableWorkerPickup franchiseId={37} {...orderProps}>
          <FranchiseCartProvider enabled={enabled}>
            <OrderControls />
            {path === '/multi-cart' && <FranchiseCartGate><RefreshOnMount /></FranchiseCartGate>}
            {path.toLowerCase().startsWith('/checkout') && <FranchiseCartGate><Checkout /></FranchiseCartGate>}
          </FranchiseCartProvider>
        </OrderProvider>
      </EventProvider>
    </MemoryRouter>
  </PlatformThemeProvider>
)

const renderProviders = path => render(tree(path))

const waitForOptions = () => waitFor(() => expect(screen.getByLabelText('Order options')).toHaveTextContent('ready'))

describe('FranchiseCartProvider with the real OrderProvider', () => {
  let serverOptions
  let serverCarts

  beforeEach(() => {
    serverOptions = { ...initialOptions }
    serverCarts = [source]
    api.menu = null
    api.prepareAdd.mockReset().mockResolvedValue(undefined)
    checkoutMounted.mockClear()
    api.getOptions.mockReset().mockImplementation(async () => response({ ...serverOptions, carts: serverCarts }))
    api.saveOptions.mockReset().mockImplementation(async ({ user_id: userId, ...values }) => {
      expect(userId).toBe(8)
      serverOptions = { ...serverOptions, ...values }
      return response({ ...serverOptions, carts: serverCarts })
    })
    api.addresses.mockReset()
    api.addProduct.mockReset().mockResolvedValue(response(source))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    window.localStorage.clear()
  })

  it('keeps the same multi-cart page while its mount-time refresh loads and fails', async () => {
    serverCarts = []
    let rejectBackground
    const background = new Promise((resolve, reject) => { rejectBackground = reject })
    api.getOptions.mockResolvedValueOnce(response({ ...initialOptions, carts: [] })).mockReturnValue(background)
    renderProviders('/multi-cart')
    await waitFor(() => expect(api.getOptions).toHaveBeenCalledTimes(2))
    const button = screen.getByRole('button', { name: 'Review group' })
    expect(screen.getByLabelText('Order options')).toHaveTextContent('loading')
    await act(async () => rejectBackground(new Error('Background refresh failed')))
    expect(screen.getByLabelText('Order options')).toHaveTextContent('error')
    expect(screen.getByRole('button', { name: 'Review group' })).toBe(button)
    expect(checkoutMounted).toHaveBeenCalledTimes(1)
    expect(api.getOptions).toHaveBeenCalledTimes(2)
  })

  it('retries the failed guest address migration before opening checkout', async () => {
    let local = { ...initialOptions, address: { ...initialOptions.address, address: '10 Garden Road' } }
    const guestStrategy = {
      ...strategy,
      getItem: async key => key === 'options' ? local : null,
      removeItem: async key => { if (key === 'options') local = null }
    }
    api.addresses.mockResolvedValueOnce({ content: { error: true } })
      .mockImplementation(async () => response([{ ...local.address, id: 77, default: true }]))
    render(tree('/checkout/SOURCE', true, { waitForGuestDeliveryAddress: true, strategy: guestStrategy }))
    fireEvent.click(await screen.findByRole('button', { name: 'Retry' }))
    expect(await screen.findByRole('button', { name: 'Order pickup' })).toBeInTheDocument()
    expect(api.addresses).toHaveBeenCalledTimes(2)
    expect(api.saveOptions.mock.calls.at(-1)[0]).toMatchObject({ address_id: 77 })
    expect(checkoutMounted).not.toHaveBeenCalled()
  })

  it('keeps mixed-case checkout with a suffix unmounted until order options can be verified and the cart moves', async () => {
    api.getOptions.mockRejectedValueOnce(new Error('Order options unavailable'))
    const transfer = vi.fn().mockImplementation(async () => {
      serverCarts = [destination]
      return transferred
    })
    vi.stubGlobal('fetch', transfer)
    renderProviders('/CHECKOUT/source/extra-path')

    expect(checkoutMounted).not.toHaveBeenCalled()
    expect(await screen.findByText(/couldn’t verify your cart/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Pay now' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))

    const pickup = await screen.findByRole('button', { name: 'Order pickup' })
    expect(api.getOptions).toHaveBeenCalledTimes(2)
    expect(checkoutMounted).not.toHaveBeenCalled()
    expect(transfer).not.toHaveBeenCalled()
    fireEvent.click(pickup)
    expect(await screen.findByRole('button', { name: 'Pay now' })).toBeInTheDocument()
    expect(screen.getByLabelText('Path')).toHaveTextContent('/checkout/destination')
    expect(transfer).toHaveBeenCalledOnce()
  })

  it('keeps an already mounted page when the site setting changes', async () => {
    serverCarts = []
    const view = render(tree('/checkout/cart-elsewhere', false))
    await waitForOptions()
    const pay = screen.getByRole('button', { name: 'Pay now' })
    view.rerender(tree('/checkout/cart-elsewhere', true))
    expect(screen.getByRole('button', { name: 'Pay now' })).toBe(pay)
    expect(checkoutMounted).toHaveBeenCalledTimes(1)
  })

  it.each(['cart.not_found', 'cart.same_business'])('does not repeat a rejected transfer (%s)', async code => {
    const transfer = vi.fn(async () => {
      if (code === 'cart.not_found') serverCarts = []
      return { ok: false, json: async () => ({ error: true, error_codes: [code], result: [] }) }
    })
    vi.stubGlobal('fetch', transfer)
    renderProviders('/checkout/source')
    fireEvent.click(await screen.findByRole('button', { name: 'Order pickup' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(code === 'cart.not_found' ? 'selected cart was not found' : 'already at this location')
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull()
    expect(transfer).toHaveBeenCalledTimes(1)
  })

  it('leaves an unrelated checkout mounted and at the same URL during and after cross-tab reconciliation', async () => {
    const otherCart = { ...destination, uuid: 'untouched', business_id: 99 }
    api.menu = { mode: 'store', chosen: { ...target, transfer: { fromUuid: source.uuid, toUuid: destination.uuid } } }
    let verify
    api.getOptions.mockResolvedValueOnce(response({ ...initialOptions, carts: [source, otherCart] }))
      .mockReturnValueOnce(new Promise(resolve => { verify = resolve }))
    renderProviders('/checkout/untouched')
    await waitFor(() => expect(api.getOptions).toHaveBeenCalledTimes(2))
    const pay = screen.getByRole('button', { name: 'Pay now' })
    await act(async () => verify(response({ ...initialOptions, carts: [destination, otherCart] })))
    expect(screen.getByLabelText('Path')).toHaveTextContent('/checkout/untouched')
    expect(screen.getByRole('button', { name: 'Pay now' })).toBe(pay)
    expect(screen.getByLabelText('Cart UUIDs')).not.toHaveTextContent('source')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(checkoutMounted).toHaveBeenCalledTimes(1)
  })

  it('does not restore the type on dismissal while the transfer outcome is unknown', async () => {
    api.getOptions.mockResolvedValueOnce(response({ ...initialOptions, carts: [source] }))
      .mockRejectedValueOnce(new Error('Verification unavailable'))
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Lost transfer response')))
    renderProviders('/checkout/source')
    fireEvent.click(await screen.findByRole('button', { name: 'Order pickup' }))
    await screen.findByText(/couldn’t verify your cart/i)
    fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }))
    await waitFor(() => expect(screen.getByLabelText('Path').textContent).toBe('/'))
    expect(api.saveOptions.mock.calls.map(([body]) => body.type)).toEqual([2])
    expect(screen.getByLabelText('Order type')).toHaveTextContent('2')
  })

  it('captures the current order type when revisiting the checkout after leaving an open selector', async () => {
    renderProviders('/checkout/source')
    await screen.findByRole('button', { name: 'Order pickup' })
    fireEvent.click(screen.getByRole('button', { name: 'Leave checkout' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    fireEvent.click(screen.getByRole('button', { name: 'Switch to pickup' }))
    await waitFor(() => expect(screen.getByLabelText('Order type')).toHaveTextContent('2'))
    fireEvent.click(screen.getByRole('button', { name: 'Back to checkout' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Close dialog' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(api.saveOptions.mock.calls.map(([body]) => body.type)).toEqual([2])
  })

  it('opens the picker when OrderProvider adds an item to the brand cart', async () => {
    serverCarts = []
    renderProviders()
    await waitForOptions()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Add soup' }))

    expect(await screen.findByRole('button', { name: 'Order pickup' })).toBeInTheDocument()
    expect(api.addProduct).toHaveBeenCalledWith(expect.objectContaining({ business_id: 7, product }), expect.any(Object))
    expect(screen.getByLabelText('Cart UUIDs')).toHaveTextContent('source')
  })

  const addAtBranch = async () => {
    await waitForOptions()
    fireEvent.click(screen.getByRole('button', { name: 'Choose branch for soup' }))
    const pickup = await screen.findByRole('button', { name: 'Order pickup' })
    await act(async () => { fireEvent.click(pickup) })
  }

  it('restores delivery after a failure before the add POST and allows a fresh attempt', async () => {
    serverCarts = []
    api.prepareAdd.mockRejectedValueOnce(new Error('Catalog unavailable'))
    api.addProduct.mockResolvedValue(response(destination))
    renderProviders()
    await addAtBranch()
    const retry = await screen.findByRole('button', { name: 'Retry' })
    expect(api.saveOptions.mock.calls.map(([options]) => options.type)).toEqual([2, 1])
    expect(api.addProduct).not.toHaveBeenCalled()
    await act(async () => { fireEvent.click(retry) })
    expect(api.saveOptions.mock.calls.map(([options]) => options.type)).toEqual([2, 1, 2])
    expect(api.addProduct).toHaveBeenCalledTimes(1)
    expect(screen.getByLabelText('Path')).toHaveTextContent('/store/pickup-branch')
  })

  it.each(['', '  ', undefined])('labels the review action when the destination name is %j', name => {
    const review = vi.fn()
    render(<PlatformThemeProvider theme={theme}>
      <FranchiseCartDialog failure={{ code: 'cart.review_destination', store: { ...target, name } }} onOccupied={review} />
    </PlatformThemeProvider>)
    fireEvent.click(screen.getByRole('button', { name: 'Review your cart', exact: true }))
    expect(review).toHaveBeenCalledOnce()
  })

  it('confirms an add with a lost response from the authoritative cart without another POST', async () => {
    serverOptions.type = 2
    serverCarts = [destination]
    api.addProduct.mockImplementationOnce(async () => {
      serverCarts = [{ ...destination, products: [{ ...destination.products[0], quantity: 2 }] }]
      throw new Error('Lost add response')
    })
    renderProviders()
    await addAtBranch()
    await waitFor(() => expect(screen.getByLabelText('Path')).toHaveTextContent('/store/pickup-branch'))
    expect(api.getOptions).toHaveBeenCalledTimes(2)
    expect(api.addProduct).toHaveBeenCalledTimes(1)
    expect(screen.queryByText('We couldn’t add Soup.')).not.toBeInTheDocument()
  })

  it('does not count an unchanged destination cart as a successful add and offers review without replay', async () => {
    serverOptions.type = 2
    serverCarts = [destination]
    api.addProduct.mockResolvedValueOnce({ status: 422, content: { error: true, result: ['Could not add'] } })
    renderProviders()
    await addAtBranch()
    expect(await screen.findByText('We couldn’t add Soup.')).toBeInTheDocument()
    expect(api.getOptions).toHaveBeenCalledTimes(2)
    expect(readChosenStore(franchise)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Go to store' }))
    expect(screen.getByLabelText('Path')).toHaveTextContent('/store/pickup-branch')
    expect(api.addProduct).toHaveBeenCalledTimes(1)
  })

  it('keeps a confirmed transfer even when adding the requested product afterwards fails', async () => {
    serverOptions.type = 2
    const transfer = vi.fn().mockImplementation(async () => {
      serverCarts = [destination]
      return transferred
    })
    vi.stubGlobal('fetch', transfer)
    api.addProduct.mockRejectedValueOnce(new Error('Lost add response'))
    renderProviders()
    await addAtBranch()
    expect(await screen.findByText('We couldn’t add Soup.')).toBeInTheDocument()
    expect(readChosenStore(franchise)?.transfer).toEqual({ fromUuid: source.uuid, toUuid: destination.uuid })
    expect(screen.getByLabelText('Path')).toHaveTextContent('/store/pickup-branch')
    expect(screen.getByLabelText('Cart UUIDs')).toHaveTextContent('destination')
    expect(transfer).toHaveBeenCalledTimes(1)
    expect(api.addProduct).toHaveBeenCalledTimes(1)
  })

  it('verifies a dispatched direct add after the selector closes without replaying or navigating', async () => {
    serverOptions.type = 2
    serverCarts = []
    let fail
    api.addProduct.mockReturnValueOnce(new Promise((resolve, reject) => { fail = reject }))
    renderProviders()
    await addAtBranch()
    await waitFor(() => expect(api.addProduct).toHaveBeenCalledOnce())
    fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }))
    serverCarts = [destination]
    await act(async () => fail(new Error('Lost add response')))
    expect(api.getOptions).toHaveBeenCalledTimes(2)
    expect(screen.getByLabelText('Path')).toHaveTextContent(/^\/$/)
    expect(screen.getByLabelText('Cart UUIDs')).toHaveTextContent(destination.uuid)
    expect(screen.queryByText('We couldn’t add Soup.')).not.toBeInTheDocument()
    expect(api.addProduct).toHaveBeenCalledOnce()
  })

  it('sends one transfer when the visitor double-clicks the change-store action', async () => {
    let finish
    const transfer = vi.fn().mockReturnValue(new Promise(resolve => { finish = resolve }))
    vi.stubGlobal('fetch', transfer)
    renderProviders('/checkout/source')
    const change = await screen.findByRole('button', { name: 'Order pickup' })
    await act(async () => {
      fireEvent.click(change)
      fireEvent.click(change)
    })
    expect(transfer).toHaveBeenCalledExactlyOnceWith(
      'https://api.ordering.test/carts/source/change_business',
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ business_id: 12 }) })
    )
    await act(async () => finish(transferred))
    expect(screen.getByLabelText('Cart UUIDs')).toHaveTextContent('destination')
    expect(readChosenStore(franchise)?.transfer).toEqual({ fromUuid: 'source', toUuid: 'destination' })
  })

  it('retries a failed pickup write before POST and restores delivery after an occupied rejection', async () => {
    serverCarts = [source, destination]
    api.saveOptions.mockResolvedValueOnce(typeRejected)
    const transfer = vi.fn().mockResolvedValue(occupied)
    vi.stubGlobal('fetch', transfer)
    renderProviders('/checkout/source')
    fireEvent.click(await screen.findByRole('button', { name: 'Order pickup' }))

    const retry = await screen.findByRole('button', { name: 'Retry' })
    expect(transfer).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Order type')).toHaveTextContent('1')
    fireEvent.click(retry)

    expect(await screen.findByText(/already have a cart at this location/i)).toBeInTheDocument()
    expect(api.saveOptions.mock.calls.map(([body]) => body.type)).toEqual([2, 2, 1])
    expect(api.saveOptions.mock.calls.at(-1)[0]).toMatchObject({ type: 1, city_id: 9 })
    expect(screen.getByLabelText('Order type')).toHaveTextContent('1')
    expect(screen.getByLabelText('Cart UUIDs')).toHaveTextContent('source, destination')
    expect(readChosenStore(franchise)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Go to my cart at Pickup branch' })).toBeInTheDocument()
  })

  it('aborts a pending transfer when the picker closes and restores the original delivery settings', async () => {
    const transfer = vi.fn().mockImplementation((url, { signal }) => new Promise((resolve, reject) => {
      signal.addEventListener('abort', () => reject(new Error('Request aborted')), { once: true })
    }))
    vi.stubGlobal('fetch', transfer)
    renderProviders('/checkout/source')
    fireEvent.click(await screen.findByRole('button', { name: 'Order pickup' }))
    await waitFor(() => expect(transfer).toHaveBeenCalledOnce())
    const { signal } = transfer.mock.calls[0][1]

    fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }))

    await waitFor(() => expect(screen.getByLabelText('Order type')).toHaveTextContent('1'))
    expect(signal.aborted).toBe(true)
    expect(api.getOptions).toHaveBeenCalledTimes(2)
    expect(api.saveOptions.mock.calls.map(([body]) => body.type)).toEqual([2, 1])
    expect(screen.getByLabelText('Cart UUIDs')).toHaveTextContent('source')
    expect(readChosenStore(franchise)).toBeNull()
    expect(transfer).toHaveBeenCalledOnce()
  })
})
