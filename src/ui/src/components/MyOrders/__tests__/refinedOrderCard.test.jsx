import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { RefinedOrderCard } from '../layouts/RefinedOrderCard'
import { STORES, activeOrder, canceledOrder, order, pastOrder, scheduledOrder } from './ordersFixtures'

// the order card of My orders, `classic` (Tabs and cards)

vi.mock('~ui/src/components/ReviewOrder', () => ({ ReviewOrder: ({ order: reviewed }) => <div data-testid='review-order'>{String(reviewed.id)}</div> }))
vi.mock('~ui/src/components/ReviewProduct', () => ({ ReviewProduct: () => null }))
vi.mock('~ui/src/components/ReviewDriver', () => ({ ReviewDriver: () => null }))
vi.mock('~ui/src/components/Overlay/overlays', () => ({
  DialogOverlay: ({ open, title, children }) => (open ? <div role='dialog' aria-label={title}>{children}</div> : null)
}))

const handlers = () => ({
  onRedirectPage: vi.fn(),
  handleReorder: vi.fn(),
  handleRemoveCart: vi.fn(),
  handleFavoriteOrder: vi.fn(),
  handleUpdateOrderList: vi.fn()
})
const show = (data, props = {}, theme = themeWithValues()) => {
  const spies = handlers()
  renderWithProviders(<RefinedOrderCard order={data} {...spies} {...props} />, { theme })
  return spies
}

beforeEach(() => vi.clearAllMocks())

describe('the refined order card: an order in progress', () => {
  it('says the store, what was ordered, how it goes in words, when and the steps', () => {
    const data = activeOrder({
      id: 31,
      products: [{ id: 1, product_id: 1, name: 'No 3 Original Miso', quantity: 2 }, { id: 2, product_id: 2, name: 'Edamame', quantity: 1 }]
    })
    show(data)
    expect(screen.getByRole('heading', { level: 3, name: 'Pizza Place' })).toBeInTheDocument()
    expect(screen.getByText('2× No 3 Original Miso, Edamame')).toBeInTheDocument()
    // the status is a label in the customer's words, not the API's
    expect(screen.getByText('Preparing')).toBeInTheDocument()
    expect(screen.getByText(/Estimated arrival: \d{2}:\d{2} · in \d+ min/)).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Order steps' })).toBeInTheDocument()
    expect(screen.getByText('$15.5')).toBeInTheDocument()
  })

  it('the title is the control that opens the order, and so is Track order', () => {
    const { onRedirectPage } = show(activeOrder({ id: 31 }))
    fireEvent.click(screen.getByRole('button', { name: 'Pizza Place' }))
    expect(onRedirectPage).toHaveBeenLastCalledWith({ page: 'order_detail', params: { orderId: 'uuid-31' } })
    fireEvent.click(screen.getByText('Track order'))
    expect(onRedirectPage).toHaveBeenCalledTimes(2)
  })

  it('new messages have a button to the messages', () => {
    const { onRedirectPage } = show(activeOrder({ unread_count: 3 }))
    fireEvent.click(screen.getByText('Messages (3)'))
    expect(onRedirectPage).toHaveBeenCalledWith({ page: 'messages' })
  })

  it('a scheduled order says it is, with the day, and is viewed, not tracked', () => {
    show(scheduledOrder({ id: 40 }))
    expect(screen.getByText('Order scheduled')).toBeInTheDocument()
    expect(screen.queryByText('Track order')).toBeNull()
    expect(screen.queryByRole('list', { name: 'Order steps' })).toBeNull()
    expect(screen.getByText('View Order')).toBeInTheDocument()
  })

  it('a group order has the group as its title and no favorite', () => {
    const data = { ...activeOrder({ id: [1, 2] }), cart_group_id: 5, business: [STORES.pizza, STORES.ramen], business_id: [1, 2], products: [[{ id: 1, name: 'A' }], [{ id: 2, name: 'B' }]] }
    show(data)
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent('Group Order No. 5')
    expect(screen.queryByRole('button', { name: 'Favorite' })).toBeNull()
  })
})

describe('the refined order card: a past order', () => {
  it('Reorder asks the SDK; Review opens the review of that order', () => {
    const { handleReorder } = show(pastOrder({ id: 51 }))
    fireEvent.click(screen.getByText('Reorder'))
    expect(handleReorder).toHaveBeenCalledWith(51)
    fireEvent.click(screen.getByText('Review'))
    expect(screen.getByTestId('review-order')).toHaveTextContent('51')
  })

  it('a past order says its date in words: the day of the week, the date and the time without seconds', () => {
    show(pastOrder({ id: 53 }))
    expect(screen.getByText(/^[A-Z][a-z]{2}, [A-Z][a-z]{2} \d{1,2}, \d{4}, \d{2}:\d{2}$/)).toBeInTheDocument()
  })

  it('a reviewed order has no Review; a canceled one says so and has neither', () => {
    show(pastOrder({ id: 52, review: { total: 4 } }))
    expect(screen.queryByText('Review')).toBeNull()
    expect(screen.getByText('Reorder')).toBeInTheDocument()
  })

  it('a canceled order has the status in its color and no Review', () => {
    show(canceledOrder({ id: 53 }))
    expect(screen.getByText('Order canceled')).toBeInTheDocument()
    expect(screen.queryByText('Review')).toBeNull()
  })

  it('the favorite is a toggle that asks the SDK to flip it', () => {
    const { handleFavoriteOrder } = show(pastOrder({ id: 54, favorite: false }))
    const heart = screen.getByRole('button', { name: 'Favorite' })
    expect(heart).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(heart)
    expect(handleFavoriteOrder).toHaveBeenCalledWith(true)
  })

  it('what the theme hides stays hidden: the buttons, the favorite, the total, the number', () => {
    show(pastOrder({ id: 55 }), {}, themeWithValues((values) => {
      ;['orders.reorder_button', 'orders.review_order_button', 'orders.favorite', 'orders.total', 'orders.order_number'].forEach((key) => { values.visibility[key] = false })
      return values
    }))
    expect(screen.queryByText('Reorder')).toBeNull()
    expect(screen.queryByText('Review')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Favorite' })).toBeNull()
    expect(screen.queryByText('$15.5')).toBeNull()
    expect(screen.queryByText(/Order No\./)).toBeNull()
  })

  it('the store\'s name hidden by the theme is still the name of the control that opens the order', () => {
    show(order({ id: 56 }), {}, themeWithValues((values) => { values.visibility['orders.business_name'] = false; return values }))
    expect(within(screen.getByRole('heading', { level: 3 })).getByRole('button', { name: 'Pizza Place' })).toBeInTheDocument()
  })
})
