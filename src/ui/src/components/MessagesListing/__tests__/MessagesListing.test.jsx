import React from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { schemaDefault } from '~/utils/themeSchema'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { MessagesListing } from '../index'
import { whenLoaded } from '../../AddressList/__tests__/loadableNow'

// The messages page in its two designs (`components.messages_page.base.template`): `classic`, a row for each order with
// the store and the driver chosen inside the chat, and `context`, a row for each person with the order in view.

vi.mock('@loadable/component', async () => ({ default: (await import('../../AddressList/__tests__/loadableNow')).loadableNow }))

const state = vi.hoisted(() => ({ orderList: null, viewport: { width: 1280, height: 800 }, handleReorder: null, redirect: null }))
const emit = vi.hoisted(() => vi.fn())
const pagination = vi.hoisted(() => ({ currentPage: 1, totalPages: 1 }))
const noop = vi.hoisted(() => () => {})
const reorderIdle = vi.hoisted(() => ({ loading: false, result: [], error: null }))

vi.mock('~ui/hooks/useWindowSize', () => ({ useWindowSize: () => state.viewport }))
vi.mock('~components/contexts/EventContext', () => ({ useEvent: () => [{ emit, on: vi.fn(), off: vi.fn() }] }))

// the SDK's list: it says how it is sorted and gives the page its orders
vi.mock('~components/components/OrderList', () => ({
  OrderList: ({ UIComponent, ...rest }) => (
    <div data-testid='order-list' data-order-by={rest.orderBy}>
      {(state.redirect = rest.handleRedirectToCheckout) && null}
      <UIComponent orderList={state.orderList} pagination={pagination} loadMoreOrders={noop} handleReorder={state.handleReorder} handleRemoveCart={noop} reorderState={reorderIdle} {...rest} />
    </div>
  )
}))
// the SDK's order (the chat's messages) and the chat itself: what the page gives them is what counts here
vi.mock('~components/components/OrderDetails', () => ({
  OrderDetails: ({ UIComponent, ...rest }) => <UIComponent {...rest} order={{ loading: false, order: rest.order }} messages={{ messages: [] }} setMessages={vi.fn()} readMessages={vi.fn()} />
}))
vi.mock('~ui/src/components/Messages', () => ({
  Messages: (props) => (
    <div data-testid='chat' data-order={props.order.id} data-status={props.order.status} data-business={String(props.business)} data-driver={String(props.driver)} data-inbox={String(!!props.inbox)}>
      <button type='button' onClick={props.onViewOrder}>chat view</button>
      <button type='button' onClick={props.onHelp}>chat help</button>
    </div>
  )
}))

const store = { name: 'Pizza Place', logo: 'pizza.png', city: { name: 'Springfield' } }
const order = (id, extra = {}) => ({ id, cart: true, business_id: id, uuid: `uuid-${id}`, status: 7, delivery_type: 1, unread_count: 0, last_direct_message_at: '2026-08-10 15:20:00', business: { ...store, name: `Store ${id}` }, products: [{ id: 1, name: 'Bowl', quantity: 2, price: 9, total: 18 }], summary: { total: 18 }, ...extra })
const withDriver = { driver: { name: 'Tom', lastname: 'Rider', photo: '' } }
const ORDERS = [order(101, withDriver), order(102, { unread_count: 2 }), order(103, { status: 1 })]

const themed = ({ template, visibility = {} }) => themeWithValues((values) => {
  values.components.messages_page = { base: { template } }
  Object.assign(values.visibility, visibility)
  return values
})
const renderPage = (template, visibility, onRedirectPage = vi.fn()) => ({
  onRedirectPage,
  ...renderWithProviders(<MessagesListing onRedirectPage={onRedirectPage} />, { theme: themed({ template, visibility }) })
})
const row = (name) => screen.getByRole('button', { name: new RegExp(name) })
const chat = () => screen.queryByTestId('chat')

beforeAll(() => whenLoaded())
beforeEach(() => {
  window.localStorage.setItem('user-customer', JSON.stringify({ id: 1 }))
  state.orderList = { loading: false, error: null, orders: ORDERS }
  state.viewport = { width: 1280, height: 800 }
  emit.mockClear()
  state.handleReorder = vi.fn()
})
afterEach(() => vi.unstubAllGlobals())

describe('MessagesListing: the classic page', () => {
  const render = (visibility, onRedirectPage) => renderPage('classic', visibility, onRedirectPage)

  it('a wide screen opens by itself the newest conversation with something unread', async () => {
    const { container } = render()
    await waitFor(() => expect(chat()).toHaveAttribute('data-order', '102'))
    expect(chat()).toHaveAttribute('data-inbox', 'true')
    expect(container.querySelector('[data-doc-state="selected"]')).toHaveTextContent('Store 102')
    expect(container.querySelector('[data-doc-section="messages-inbox"]')).toHaveAttribute('data-view', 'chat')
  })

  it('without anything unread it opens the newest one', async () => {
    state.orderList = { ...state.orderList, orders: [order(101), order(102)] }
    render()
    await waitFor(() => expect(chat()).toHaveAttribute('data-order', '101'))
  })

  it('a phone opens nothing by itself: the list is the page, a row opens the chat and Back returns to the list', async () => {
    state.viewport = { width: 390, height: 800 }
    const { container } = render()
    const page = await waitFor(() => {
      const found = container.querySelector('[data-doc-section="messages-inbox"]')
      expect(found).toBeInTheDocument()
      return found
    })
    expect(chat()).toBeNull()
    expect(page).toHaveAttribute('data-view', 'list')
    fireEvent.click(row('Store 101'))
    expect(chat()).toHaveAttribute('data-order', '101')
    expect(page).toHaveAttribute('data-view', 'chat')
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(chat()).toBeNull()
    expect(page).toHaveAttribute('data-view', 'list')
  })

  it('one row for each order, in the sections of what goes on and what is finished', async () => {
    render()
    const active = await screen.findByRole('heading', { name: /In Progress/ })
    expect(active).toHaveTextContent('2')
    expect(screen.getByRole('heading', { name: /Finished/ })).toHaveTextContent('1')
    expect(screen.getAllByRole('button', { name: /Store 10\d/ })).toHaveLength(3)
  })

  it('the unread count shows in the row of its order', async () => {
    const { container } = render()
    await screen.findByRole('heading', { name: /In Progress/ })
    const unread = container.querySelector('[data-doc-section="messages-unread-count"]')
    expect(unread).toHaveTextContent('2')
    expect(row('Store 102')).toContainElement(unread)
  })

  it('opening a row opens that order\'s chat with the store', async () => {
    render()
    await waitFor(() => expect(chat()).toBeInTheDocument())
    fireEvent.click(row('Store 103'))
    expect(chat()).toHaveAttribute('data-order', '103')
    expect(chat()).toHaveAttribute('data-business', 'true')
    expect(chat()).toHaveAttribute('data-driver', 'false')
  })

  it('the store and the driver are one choice inside the chat, only when the theme offers it and the order has a driver', async () => {
    render({ 'messages.participants': true })
    await screen.findByRole('heading', { name: /In Progress/ })
    fireEvent.click(row('Store 101'))
    const choice = screen.getByRole('tablist', { name: 'Chat with' })
    expect(within(choice).getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['Store', 'Tom · Driver'])
    fireEvent.click(within(choice).getByRole('tab', { name: /Driver/ }))
    expect(chat()).toHaveAttribute('data-driver', 'true')
    expect(chat()).toHaveAttribute('data-business', 'false')
    // an order without a driver has no choice
    fireEvent.click(row('Store 102'))
    expect(screen.queryByRole('tablist')).toBeNull()
  })

  it('by default there is no choice of the driver', async () => {
    render()
    await screen.findByRole('heading', { name: /In Progress/ })
    fireEvent.click(row('Store 101'))
    expect(screen.queryByRole('tablist')).toBeNull()
  })

  it('the order and help are a click away from the chat', async () => {
    const { onRedirectPage } = render()
    await waitFor(() => expect(chat()).toBeInTheDocument())
    fireEvent.click(screen.getByRole('button', { name: 'chat view' }))
    expect(onRedirectPage).toHaveBeenLastCalledWith({ page: 'order_detail', params: { orderId: 'uuid-102' } })
    fireEvent.click(screen.getByRole('button', { name: 'chat help' }))
    expect(onRedirectPage).toHaveBeenLastCalledWith({ page: 'help' })
  })

  it('the chat follows the order: when the list says it ended, the open chat is the ended one', async () => {
    const { rerender, onRedirectPage } = render()
    await waitFor(() => expect(chat()).toHaveAttribute('data-order', '102'))
    expect(chat()).toHaveAttribute('data-status', '7')
    state.orderList = { ...state.orderList, orders: ORDERS.map((item) => (item.id === 102 ? { ...item, status: 1 } : item)) }
    rerender(<MessagesListing onRedirectPage={onRedirectPage} />)
    await waitFor(() => expect(chat()).toHaveAttribute('data-status', '1'))
    expect(chat()).toHaveAttribute('data-order', '102')
  })

  it('names the conversations when there are none and keeps Go to home', async () => {
    state.orderList = { loading: false, error: null, orders: [] }
    const { container } = render()
    expect(await screen.findByText('No conversations yet')).toBeInTheDocument()
    expect(container.querySelector('[data-doc-section="messages-empty"]')).toBeInTheDocument()
    fireEvent.click(screen.getByText('Go to home'))
    expect(emit).toHaveBeenCalledWith('go_to_page', { page: 'home' })
  })
})

describe('MessagesListing: the Sort menu (messages.sort_tabs)', () => {
  class FakePointerEvent extends MouseEvent {
    constructor (type, init = {}) {
      super(type, init)
      this.pointerType = init.pointerType
    }
  }

  it('the schema: off by default; the newest chats first', async () => {
    expect(schemaDefault('visibility.messages.sort_tabs')).toBe(false)
    renderPage('classic')
    expect(await screen.findByTestId('order-list')).toHaveAttribute('data-order-by', 'last_direct_message_at')
    expect(screen.queryByRole('combobox')).toBeNull()
  })

  it('on: a menu sorts by the newest message or by the order number', async () => {
    vi.stubGlobal('PointerEvent', FakePointerEvent)
    renderPage('classic', { 'messages.sort_tabs': true })
    const menu = await screen.findByRole('combobox', { name: 'Sort By' })
    expect(menu).toHaveTextContent('Sort By: Newest')
    menu.focus()
    fireEvent.keyDown(menu, { key: 'ArrowDown' })
    await screen.findByRole('listbox')
    await waitFor(() => expect(document.activeElement.getAttribute('role')).toBe('option'))
    fireEvent.keyDown(document.activeElement, { key: 'ArrowDown' })
    await waitFor(() => expect(screen.getByRole('option', { name: 'Order number' }).hasAttribute('data-highlighted')).toBe(true))
    fireEvent.keyDown(document.activeElement, { key: 'Enter' })
    await waitFor(() => expect(screen.getByTestId('order-list')).toHaveAttribute('data-order-by', 'id'))
    expect(screen.getByRole('combobox', { name: 'Sort By' })).toHaveTextContent('Order number')
  })
})

describe('MessagesListing: the context page', () => {
  const render = (visibility, onRedirectPage) => renderPage('context', visibility, onRedirectPage)
  const BOTH = { 'messages.participants': true }

  it('a row for each person: the driver\'s and the store\'s of an order with a driver', async () => {
    render(BOTH)
    await screen.findByRole('heading', { name: /In Progress/ })
    expect(screen.getByRole('button', { name: /Tom Rider/ })).toHaveTextContent('Driver · Store 101')
    expect(screen.getAllByRole('button', { name: /Store 101/ })).toHaveLength(2)
    expect(screen.getAllByRole('button', { name: /Store 102/ })).toHaveLength(1)
  })

  it('with participants off, the driver still has a row when the order has a store and a driver; without one, the store only', async () => {
    render({ 'messages.participants': false })
    await screen.findByRole('heading', { name: /In Progress/ })
    // 101 has a driver: two rows; 102 and 103 have none: one row each
    expect(screen.getByRole('button', { name: /Tom Rider/ })).toHaveTextContent('Driver · Store 101')
    expect(screen.getAllByRole('button', { name: /Store 101/ })).toHaveLength(2)
    expect(screen.getAllByRole('button', { name: /Store 102/ })).toHaveLength(1)
  })

  it('an order without a store has no driver row even with a driver', async () => {
    state.orderList = { ...state.orderList, orders: [{ ...order(104, withDriver), business: undefined }] }
    render({ 'messages.participants': false })
    expect(await screen.findAllByRole('button', { name: /No\. 104/ })).toHaveLength(1)
    expect(screen.queryByRole('button', { name: /Tom Rider/ })).toBeNull()
  })

  it('"Also in this order" is there with participants off when the order has a driver', async () => {
    render({ 'messages.participants': false })
    await screen.findByRole('heading', { name: /In Progress/ })
    fireEvent.click(screen.getByRole('button', { name: /Tom Rider/ }))
    expect(screen.getByRole('button', { name: /Also in this order/ })).toBeInTheDocument()
  })

  it('the list does not say who wrote: an order with two people shows a mark in both rows, one person shows the count', async () => {
    state.orderList = { ...state.orderList, orders: [order(101, { ...withDriver, unread_count: 3 }), order(102, { unread_count: 2 })] }
    render(BOTH)
    await screen.findByRole('heading', { name: /In Progress/ })
    const both = screen.getAllByRole('button', { name: /Store 101|Tom Rider/ })
    both.forEach((person) => {
      expect(person).toHaveTextContent('New messages in this order')
      expect(person).not.toHaveTextContent('3')
    })
    expect(row('Store 102').querySelector('[data-doc-section="messages-unread-count"]')).toHaveTextContent(/^2/)
  })

  it('opens the chat with the order in view: its state pinned over the messages and, as a column, the order', async () => {
    const { onRedirectPage, container } = render()
    await waitFor(() => expect(chat()).toHaveAttribute('data-order', '102'))
    expect(container.querySelector('[data-doc-section="messages-order-status"]')).toBeInTheDocument()
    const panel = container.querySelector('[data-doc-section="messages-order-panel"]')
    expect(panel).toHaveTextContent('Store 102')
    expect(within(panel).getByText('2 × Bowl')).toBeInTheDocument()
    expect(within(panel).getByText('Total').parentElement).toHaveTextContent('$18')
    fireEvent.click(within(panel).getByRole('button', { name: 'View Order', hidden: true }))
    expect(onRedirectPage).toHaveBeenLastCalledWith({ page: 'order_detail', params: { orderId: 'uuid-102' } })
  })

  it('Reorder in the order column asks the SDK to order it again and its checkout redirect goes to the checkout', async () => {
    const { onRedirectPage, container } = render()
    await waitFor(() => expect(chat()).toHaveAttribute('data-order', '102'))
    const panel = container.querySelector('[data-doc-section="messages-order-panel"]')
    fireEvent.click(within(panel).getByRole('button', { name: 'Reorder', hidden: true }))
    expect(state.handleReorder).toHaveBeenCalledWith(102)
    state.redirect('cart-uuid')
    expect(onRedirectPage).toHaveBeenLastCalledWith({ page: 'checkout', params: { cartUuid: 'cart-uuid' } })
  })

  it('there is no Reorder for an order without a cart or when the theme hides the button', async () => {
    state.orderList = { ...state.orderList, orders: [order(102, { cart: false })] }
    const first = render()
    await waitFor(() => expect(chat()).toBeInTheDocument())
    expect(screen.queryByRole('button', { name: 'Reorder', hidden: true })).toBeNull()
    first.unmount()
    state.orderList = { ...state.orderList, orders: [order(102)] }
    render({ 'orders.reorder_button': false })
    await waitFor(() => expect(chat()).toBeInTheDocument())
    expect(screen.queryByRole('button', { name: 'Reorder', hidden: true })).toBeNull()
  })

  it('"Also in this order" goes to the other person of the order', async () => {
    render(BOTH)
    await screen.findByRole('heading', { name: /In Progress/ })
    fireEvent.click(screen.getByRole('button', { name: /Tom Rider/ }))
    expect(chat()).toHaveAttribute('data-driver', 'true')
    fireEvent.click(screen.getByRole('button', { name: /Also in this order/ }))
    expect(chat()).toHaveAttribute('data-business', 'true')
    expect(chat()).toHaveAttribute('data-order', '101')
    // the store's chat points back to the driver
    expect(screen.getByRole('button', { name: /Also in this order/ })).toHaveTextContent('Driver')
  })

  it('the order moves on in the list while its chat is open: the strip and the end of the chat follow it', async () => {
    const { rerender, onRedirectPage, container } = render()
    await waitFor(() => expect(chat()).toHaveAttribute('data-order', '102'))
    const strip = () => container.querySelector('[data-doc-section="messages-order-status"]')
    // it goes on: the strip can fold its steps and the conversation is in progress
    expect(within(strip()).getByRole('button', { name: 'Hide status', hidden: true })).toBeInTheDocument()
    state.orderList = { ...state.orderList, orders: ORDERS.map((item) => (item.id === 102 ? { ...item, status: 1 } : item)) }
    rerender(<MessagesListing onRedirectPage={onRedirectPage} />)
    await waitFor(() => expect(chat()).toHaveAttribute('data-status', '1'))
    // it ended: nothing left to follow, and the conversation, still the open one, is in the finished section, unfolded
    expect(within(strip()).queryByRole('button', { name: 'Hide status', hidden: true })).toBeNull()
    expect(screen.getByRole('button', { name: /Finished/ })).toHaveAttribute('aria-expanded', 'true')
    expect(row('Store 102')).toHaveAttribute('data-doc-state', 'selected')
    expect(row('Store 102')).toBeVisible()
  })

  it('the order\'s state starts folded on a phone and open on a wider screen', async () => {
    const innerWidth = window.innerWidth
    try {
      window.innerWidth = 390
      state.viewport = { width: 390, height: 800 }
      const phone = render()
      await screen.findByRole('heading', { name: /In Progress/ })
      fireEvent.click(row('Store 102'))
      expect(screen.getByRole('button', { name: 'Show status', hidden: true })).toHaveAttribute('aria-expanded', 'false')
      phone.unmount()
      window.innerWidth = 1280
      state.viewport = { width: 1280, height: 800 }
      render()
      await waitFor(() => expect(chat()).toHaveAttribute('data-order', '102'))
      expect(screen.getByRole('button', { name: 'Hide status', hidden: true })).toHaveAttribute('aria-expanded', 'true')
    } finally {
      window.innerWidth = innerWidth
    }
  })

  it('an ended conversation that opens by itself unfolds the finished section so its row is in view', async () => {
    state.orderList = { ...state.orderList, orders: [order(103, { status: 1 })] }
    render()
    await waitFor(() => expect(chat()).toHaveAttribute('data-order', '103'))
    expect(screen.getByRole('button', { name: /Finished/ })).toHaveAttribute('aria-expanded', 'true')
    expect(row('Store 103')).toBeVisible()
    expect(row('Store 103')).toHaveAttribute('data-doc-state', 'selected')
  })

  it('the finished conversations are folded until the customer opens them', async () => {
    state.viewport = { width: 390, height: 800 }
    render()
    const fold = await screen.findByRole('button', { name: /Finished/ })
    expect(fold).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByText('Store 103', { selector: 'span' }).closest('[hidden]')).not.toBeNull()
    fireEvent.click(fold)
    expect(fold).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('button', { name: /Store 103/ })).toBeVisible()
  })
})

// The orders' card keys (visibility.orders.*) on the conversations' rows
describe('MessagesListing: visibility orders.*', () => {
  const pieces = async (visibility) => {
    const view = renderPage('classic', visibility)
    await screen.findByRole('heading', { name: /In Progress/ })
    const el = view.container.querySelector('[data-key="101"]')
    const result = {
      name: /Store 101/.test(el.textContent),
      facts: el.querySelector('.facts')?.textContent ?? null,
      status: !!el.querySelector('.status')
    }
    view.unmount()
    return result
  }

  it('every piece by default', async () => {
    const shown = await pieces({})
    expect(shown).toMatchObject({ name: true, status: true })
    expect(shown.facts).toMatch(/^No\. 101 • \S/)
  })

  it('the theme hides each one; the dots go with them', async () => {
    expect((await pieces({ 'orders.business_name': false })).name).toBe(false)
    expect((await pieces({ 'orders.order_number': false })).facts).not.toContain('No.')
    expect((await pieces({ 'orders.order_status': false })).status).toBe(false)
    const none = await pieces({ 'orders.order_number': false, 'orders.order_status': false, 'orders.delivery_type': false })
    expect(none.facts).toBeNull()
  })
})

describe('MessagesListing: visibility messages.card_details', () => {
  it('the schema: hidden by default', () => {
    expect(schemaDefault('visibility.messages.card_details')).toBe(false)
  })

  it('on (classic): the store\'s city and the driver under the row', async () => {
    renderPage('classic', { 'messages.card_details': true })
    await screen.findByRole('heading', { name: /In Progress/ })
    expect(row('Store 101')).toHaveTextContent('Springfield • Tom Rider')
  })
})
