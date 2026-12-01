import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { useOrderReview } from '../orderActions'
import { pastOrder } from './ordersFixtures'

// the review of an order in My orders, in both designs: what was sent is remembered by order (it is not asked
// again), "Review" leaves when there is nothing left, and the list is read again when the window ends or is closed

vi.mock('~ui/src/components/ReviewOrder', () => ({
  ReviewOrder: ({ closeReviewOrder, setIsReviewed }) => <button onClick={() => { setIsReviewed(true); closeReviewOrder() }}>send order review</button>
}))
vi.mock('~ui/src/components/ReviewProduct', () => ({
  ReviewProduct: ({ closeReviewProduct, setIsProductReviewed }) => <button onClick={() => { setIsProductReviewed(true); closeReviewProduct() }}>send product review</button>
}))
vi.mock('~ui/src/components/ReviewDriver', () => ({
  ReviewDriver: ({ closeReviewDriver, setIsDriverReviewed }) => <button onClick={() => { setIsDriverReviewed(true); closeReviewDriver() }}>send driver review</button>
}))
vi.mock('~ui/src/components/Overlay/overlays', () => ({
  DialogOverlay: ({ open, title, onClose, children }) => (open ? <div role='dialog' aria-label={title}><button onClick={onClose}>close window</button>{children}</div> : null)
}))

const Harness = ({ order, onRefresh }) => {
  const { open, dialog, pending } = useOrderReview({ handleUpdateOrderList: vi.fn(), onRefresh })
  return (
    <>
      {pending(order) && <button onClick={() => open(order)}>Review</button>}
      {dialog}
    </>
  )
}

const show = (order, onRefresh = vi.fn()) => {
  renderWithProviders(<Harness order={order} onRefresh={onRefresh} />, { theme: themeWithValues() })
  return onRefresh
}
const press = (name) => fireEvent.click(screen.getByText(name))

beforeEach(() => vi.clearAllMocks())

describe('the review of an order of My orders', () => {
  it('asks for the order, its products and its driver, and reads the list again at the end', () => {
    const onRefresh = show(pastOrder({ id: 61, review: false, driver: { id: 1 }, user_review: false }))
    press('Review')
    expect(screen.getByRole('dialog', { name: 'Review order' })).toBeInTheDocument()
    press('send order review')
    expect(screen.getByRole('dialog', { name: 'Review Product' })).toBeInTheDocument()
    press('send product review')
    expect(screen.getByRole('dialog', { name: 'Review Driver' })).toBeInTheDocument()
    expect(onRefresh).not.toHaveBeenCalled()
    press('send driver review')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(onRefresh).toHaveBeenCalledTimes(1)
  })

  it('what was sent is not asked again, and with nothing left Review is gone before the list is read again', () => {
    show(pastOrder({ id: 62, review: false, driver: { id: 1 }, user_review: false }))
    press('Review')
    press('send order review')
    press('send product review')
    // the customer closes the window on the driver's step: the order and its products were sent
    press('close window')
    press('Review')
    expect(screen.getByRole('dialog', { name: 'Review Driver' })).toBeInTheDocument()
    press('send driver review')
    // the order still says `user_review: false` (the list is not read yet), but it was sent: nothing to review
    expect(screen.queryByText('Review')).toBeNull()
  })

  it('closing the window reads the list again', () => {
    const onRefresh = show(pastOrder({ id: 63, review: false }))
    press('Review')
    press('close window')
    expect(onRefresh).toHaveBeenCalledTimes(1)
    // nothing was sent: it can be reviewed again
    expect(screen.getByText('Review')).toBeInTheDocument()
  })

  it('an order with nothing to review has no Review', () => {
    show(pastOrder({ id: 64, review: { total: 5 } }))
    expect(screen.queryByText('Review')).toBeNull()
  })
})
