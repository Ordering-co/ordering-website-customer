import React from 'react'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { TimelineOrders } from '../layouts/TimelineOrders'
import { whenLoaded } from '../../AddressList/__tests__/loadableNow'
import { openSearchScreen, searchOnScreen } from '../../../../../__tests__/helpers/searchScreen'
import { MANY, STORES, activeOrder, newState, pastOrder } from './ordersFixtures'

// My orders, "Now and history" (`timeline`): Now, Order again and the history, from the SDK's list of orders

vi.mock('@loadable/component', async () => ({ default: (await import('../../AddressList/__tests__/loadableNow')).loadableNow }))
beforeAll(() => whenLoaded())

const sdk = vi.hoisted(() => ({ state: null, carts: {} }))
vi.mock('~components/components/OrderList', async () => {
  const { makeOrderList: make } = await import('./ordersFixtures')
  return { OrderList: (props) => make(sdk.state)(props) }
})
vi.mock('~components/contexts/OrderContext', () => ({
  useOrder: () => [{ options: { type: 1 }, carts: sdk.carts }, { refreshOrderOptions: vi.fn() }]
}))
vi.mock('~components/components/SingleOrderCard', () => ({
  SingleOrderCard: ({ UIComponent, order }) => <UIComponent order={order} handleFavoriteOrder={vi.fn()} />
}))
vi.mock('~ui/src/components/ReviewOrder', () => ({ ReviewOrder: ({ order }) => <div data-testid='review-order'>{String(order.id)}</div> }))
vi.mock('~ui/src/components/ReviewProduct', () => ({ ReviewProduct: () => null }))
vi.mock('~ui/src/components/ReviewDriver', () => ({ ReviewDriver: () => null }))
vi.mock('~ui/src/components/Overlay/overlays', () => ({
  DialogOverlay: ({ open, title, children }) => (open ? <div role='dialog' aria-label={title}>{children}</div> : null)
}))
vi.mock('../reorderAgain', () => ({
  ReorderAgain: ({ products, view, onSeeAll }) => (
    <div data-testid='reorder-again' data-view={view || 'row'}>
      {view !== 'grid' && <h2>Order again</h2>}
      {products.map((product) => <span key={product.product_id} data-testid='dish'>{product.name}</span>)}
      {onSeeAll && <button type='button' data-doc-control='reorder-again-all' onClick={onSeeAll}>See all</button>}
    </div>
  )
}))

const onRedirectPage = vi.fn()
const onBusinessClick = vi.fn()

const show = (orders, { theme = themeWithValues(), entry = '/profile/orders', ...state } = {}) => {
  sdk.state = { ...newState(orders), ...state }
  return {
    state: sdk.state,
    ...renderWithProviders(
      <TimelineOrders onRedirectPage={onRedirectPage} onBusinessClick={onBusinessClick} onProductRedirect={vi.fn()} />,
      { theme, initialEntries: [entry] }
    )
  }
}

const rows = () => Array.from(document.querySelectorAll('[data-doc-group="past"] li[data-id]'))
const headings = (level) => screen.queryAllByRole('heading', { level }).map((heading) => heading.textContent)

beforeEach(() => {
  vi.clearAllMocks()
  sdk.carts = {}
})

describe('My orders, Now and history: the states of the page', () => {
  it('without orders: the empty state with the way to the stores', () => {
    show([])
    expect(screen.getByText('You don\'t have any orders')).toBeInTheDocument()
    fireEvent.click(screen.getByText('Order now'))
    expect(onRedirectPage).toHaveBeenCalledWith({ page: 'search' })
    expect(document.querySelector('[data-doc-group="past"]')).toBeNull()
  })

  it('loading: the skeleton, no list yet', () => {
    show([], { loading: true })
    expect(document.querySelector('[data-doc-section="order-history-loading"]')).not.toBeNull()
    expect(screen.queryByText('You don\'t have any orders')).toBeNull()
  })

  it('an error with nothing loaded: what happened and a retry that asks the SDK again', () => {
    const view = show([], { error: ['boom'] })
    expect(screen.getByRole('alert')).toBeInTheDocument()
    fireEvent.click(screen.getByText('Retry'))
    expect(view.state.loadOrders).toHaveBeenCalledWith(false, false, false, true)
  })

  it('one order in progress: Now with its steps, and nothing else to offer yet', () => {
    show([activeOrder({ id: 1, unread_count: 0 })])
    expect(headings(2)).toEqual(['Now · 1'])
    expect(headings(1)).toEqual(['My Orders'])
    expect(screen.getByRole('list', { name: 'Order steps' })).toBeInTheDocument()
    // no history, no search, no Order again
    expect(screen.queryByText('History')).toBeNull()
    expect(screen.queryByTestId('reorder-again')).toBeNull()
    fireEvent.click(screen.getByText('Track order'))
    expect(onRedirectPage).toHaveBeenCalledWith({ page: 'order_detail', params: { orderId: 'uuid-1' } })
  })

  it('an order with new messages has a shortcut to them', () => {
    show([activeOrder({ id: 1, unread_count: 2 })])
    fireEvent.click(screen.getByText('2 new messages'))
    expect(onRedirectPage).toHaveBeenCalledWith({ page: 'messages' })
  })
})

describe('My orders, Now and history: with many orders', () => {
  it('Now, Order again and the history, in that order, with the history by month', () => {
    show(MANY())
    expect(headings(2)).toEqual(['Now · 2', 'Order again', 'History'])
    // the dishes of the orders that ended well, once each (the canceled one offers nothing)
    expect(screen.getAllByTestId('dish').map((item) => item.textContent)).toEqual(['Margherita', 'Four Cheese', 'Miso Ramen', 'Philly Cheesesteak'])
    expect(rows()).toHaveLength(4)
  })

  it('the history is searched on its own screen by store or dish: Enter narrows it, and it says what it found', async () => {
    show(MANY())
    const field = screen.getByRole('textbox', { name: 'Search by store or dish' })
    // typing narrows nothing: the history changes when the search is sent
    const input = await openSearchScreen(field)
    fireEvent.change(input, { target: { value: 'ramen' } })
    expect(rows()).toHaveLength(4)
    expect(screen.getByRole('button', { name: /See results \(1\)/ })).toBeInTheDocument()
    fireEvent.submit(input.closest('form'))
    await waitFor(() => expect(screen.queryByRole('searchbox')).not.toBeInTheDocument())
    expect(rows().map((row) => row.getAttribute('data-id'))).toEqual(['4'])
    expect(screen.getByRole('status')).toHaveTextContent('Showing 1 in the history')
    await searchOnScreen(field, 'zzz')
    expect(rows()).toHaveLength(0)
    expect(screen.getByText('Nothing matches “zzz”')).toBeInTheDocument()
    fireEvent.click(screen.getByText('Clear search'))
    expect(rows()).toHaveLength(4)
    expect(field).toHaveValue('')
  })

  it('the search screen suggests the stores, dishes and order numbers of the history; the X of the field takes the search away', async () => {
    show(MANY())
    const field = screen.getByRole('textbox', { name: 'Search by store or dish' })
    const input = await openSearchScreen(field)
    fireEvent.change(input, { target: { value: 'ra' } })
    expect(screen.getByRole('heading', { name: 'Stores' })).toBeInTheDocument()
    fireEvent.change(input, { target: { value: '4' } })
    expect(screen.getByRole('heading', { name: 'Order numbers' })).toBeInTheDocument()
    fireEvent.change(input, { target: { value: 'ramen' } })
    fireEvent.click(screen.getAllByRole('button').find((item) => item.getAttribute('data-doc-control') === 'search-screen-suggestion'))
    await waitFor(() => expect(screen.queryByRole('searchbox')).not.toBeInTheDocument())
    expect(rows().map((row) => row.getAttribute('data-id'))).toEqual(['4'])
    fireEvent.click(screen.getByRole('button', { name: 'Remove search' }))
    expect(rows()).toHaveLength(4)
  })

  it('the stores are filters of the history with their counts; pressing the pressed one goes back to All', () => {
    show(MANY())
    const group = screen.getByRole('group', { name: 'Filter the history' })
    const names = within(group).getAllByRole('button').map((button) => button.getAttribute('aria-label'))
    expect(names).toEqual(['All (4)', 'Tacos Texas (2)', 'Pizza Place (1)', 'Ramen House (1)', 'Canceled (1)'])
    fireEvent.click(within(group).getByRole('button', { name: 'Tacos Texas (2)' }))
    expect(rows().map((row) => row.getAttribute('data-id'))).toEqual(['5', '6'])
    expect(within(group).getByRole('button', { name: 'Tacos Texas (2)' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(within(group).getByRole('button', { name: 'Canceled (1)' }))
    expect(rows().map((row) => row.getAttribute('data-id'))).toEqual(['6'])
    fireEvent.click(within(group).getByRole('button', { name: 'Canceled (1)' }))
    expect(rows()).toHaveLength(4)
  })

  it('Reorder asks the SDK to order it again', () => {
    const view = show(MANY())
    fireEvent.click(within(rows()[0]).getByText('Reorder'))
    expect(view.state.handleReorder).toHaveBeenCalledWith(3)
  })

  it('with products of the store in the cart it asks first: Accept clears the cart and orders again', () => {
    sdk.carts = { 'businessId:1': { products: [{ id: 1 }] } }
    const view = show(MANY())
    fireEvent.click(within(rows()[0]).getByText('Reorder'))
    expect(view.state.handleReorder).not.toHaveBeenCalled()
    fireEvent.click(within(screen.getByTestId('confirm')).getByText('Accept'))
    expect(view.state.handleRemoveCart).toHaveBeenCalledWith(expect.objectContaining({ id: 3 }))
  })

  it('an order that was not reviewed can be, from its preview', () => {
    show(MANY())
    const preview = document.querySelector('[data-doc-section="order-history-preview"]')
    fireEvent.click(within(preview).getByText('Review'))
    expect(screen.getByTestId('review-order')).toHaveTextContent('3')
  })

  it('a wide screen opens the order in a preview; a phone row goes to the order', () => {
    show(MANY())
    const second = rows()[1]
    fireEvent.click(second.querySelector('[data-card-link]'))
    expect(document.querySelector('[data-doc-section="order-history-preview"]')).toHaveTextContent('Ramen House')
    expect(onRedirectPage).not.toHaveBeenCalled()
    fireEvent.click(within(document.querySelector('[data-doc-section="order-history-preview"]')).getByText('View Order'))
    expect(onRedirectPage).toHaveBeenCalledWith({ page: 'order_detail', params: { orderId: 'uuid-4' } })
  })

  it('a search with no results on a wide screen keeps the two columns (an empty one), so the page does not jump', async () => {
    show(MANY())
    const columns = () => document.querySelector('[data-doc-group="past"]').parentElement.parentElement.children
    expect(columns()).toHaveLength(2)
    await searchOnScreen(screen.getByRole('textbox', { name: 'Search by store or dish' }), 'zzz')
    expect(document.querySelector('[data-doc-section="order-history-preview"]')).toBeNull()
    expect(columns()).toHaveLength(2)
  })

  it('the preview says the date in words (the day of the week, the date, the time without seconds), as the row does', () => {
    show(MANY())
    fireEvent.click(rows()[1].querySelector('[data-card-link]'))
    const meta = document.querySelector('[data-doc-section="order-history-preview"] .meta')
    expect(meta.textContent).toMatch(/· [A-Z][a-z]{2}, [A-Z][a-z]{2} \d{1,2}, \d{4}, \d{2}:\d{2}( ·|$)/)
    expect(meta.textContent).not.toMatch(/\d{4}-\d{2}-\d{2}|:\d{2}:\d{2}/)
  })

  it('more orders to load: its button asks the SDK for the next page', () => {
    const view = show(MANY(), { pagination: { currentPage: 5, totalPages: 7, total: 200 } })
    fireEvent.click(screen.getByText('Load more orders'))
    expect(view.state.loadMoreOrders).toHaveBeenCalled()
  })

  it('the first pages load on their own, until the limit', () => {
    const view = show(MANY(), { pagination: { currentPage: 1, totalPages: 7, total: 200 } })
    expect(view.state.loadMoreOrders).toHaveBeenCalledTimes(1)
  })

  it('"See all" of Order again is a view of its own in the address, with a way back', () => {
    show(MANY(), { entry: '/profile/orders?view=dishes' })
    expect(screen.getByTestId('reorder-again')).toHaveAttribute('data-view', 'grid')
    expect(screen.getByText('Back')).toBeInTheDocument()
    expect(screen.queryByText('History')).toBeNull()
  })
})

describe('My orders, Now and history: what the theme sections say (pages.orders)', () => {
  const withSections = (sections, mutate = (values) => values) => themeWithValues((values) => mutate({
    ...values,
    pages: { ...values.pages, orders: { ...values.pages.orders, sections: sections.map(([key, visible = true]) => ({ key, visible })) } }
  }))

  it('without the past orders: no history, no Order again, no filters', () => {
    show(MANY(), { theme: withSections([['upcoming_orders'], ['active_orders'], ['past_orders', false]]) })
    expect(headings(2)).toEqual(['Now · 2'])
    expect(screen.queryByTestId('reorder-again')).toBeNull()
  })

  it('without upcoming and active orders: only the history', () => {
    show(MANY(), { theme: withSections([['upcoming_orders', false], ['active_orders', false], ['past_orders']]) })
    expect(headings(2)).toEqual(['Order again', 'History'])
  })

  it('without the active ones, Now is the scheduled order alone', () => {
    show(MANY(), { theme: withSections([['upcoming_orders'], ['active_orders', false], ['past_orders']]) })
    expect(headings(2)[0]).toBe('Now · 1')
  })

  it('the tabs section off takes away what the tabs were: Order again and the filters', () => {
    show(MANY(), { theme: withSections([['tabs', false], ['upcoming_orders'], ['active_orders'], ['past_orders']]) })
    expect(screen.queryByTestId('reorder-again')).toBeNull()
    expect(screen.queryByRole('group', { name: 'Filter the history' })).toBeNull()
    expect(rows()).toHaveLength(4)
  })

  it('each of the old tabs has its key: products_tab for Order again, business_tab for the filters', () => {
    show(MANY(), { theme: themeWithValues((values) => { values.visibility['orders.products_tab'] = false; return values }) })
    expect(screen.queryByTestId('reorder-again')).toBeNull()
    expect(screen.getByRole('group', { name: 'Filter the history' })).toBeInTheDocument()
  })

  it('the past order\'s buttons follow the theme (orders.reorder_button, orders.review_order_button)', () => {
    show([pastOrder({ id: 9 }), pastOrder({ id: 10, business: STORES.ramen, business_id: 2 })], {
      theme: themeWithValues((values) => {
        values.visibility['orders.reorder_button'] = false
        values.visibility['orders.review_order_button'] = false
        return values
      })
    })
    expect(screen.queryByText('Reorder')).toBeNull()
    expect(screen.queryByText('Review')).toBeNull()
  })
})
