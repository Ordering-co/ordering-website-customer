import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { TimelineOrders } from '../layouts/TimelineOrders'

// My orders, Now and history, on a phone and in a right-to-left store

vi.mock('~ui/hooks/useWindowSize', () => ({ useWindowSize: () => ({ width: 390, height: 800 }) }))
vi.mock('~components/components/OrderList', async () => {
  const { makeOrderList: make, newState: fresh, MANY: many } = await import('./ordersFixtures')
  const state = fresh(many())
  return { OrderList: (props) => make(state)(props) }
})
vi.mock('~ui/src/components/ReviewOrder', () => ({ ReviewOrder: () => <div data-testid='review-order' /> }))
vi.mock('~ui/src/components/ReviewProduct', () => ({ ReviewProduct: () => null }))
vi.mock('~ui/src/components/ReviewDriver', () => ({ ReviewDriver: () => null }))
vi.mock('~ui/src/components/Overlay/overlays', () => ({ DialogOverlay: ({ open, children }) => (open ? <div role='dialog'>{children}</div> : null) }))
vi.mock('../reorderAgain', () => ({ ReorderAgain: () => <div data-testid='reorder-again' /> }))

const rows = () => Array.from(document.querySelectorAll('[data-doc-group="past"] li[data-id]'))
const show = (theme = themeWithValues()) => {
  const onRedirectPage = vi.fn()
  renderWithProviders(<TimelineOrders onRedirectPage={onRedirectPage} />, { theme })
  return { onRedirectPage }
}

describe('My orders, Now and history, on a phone', () => {
  it('no preview: a row opens its order, and the row has Reorder and Review', () => {
    const { onRedirectPage } = show()
    expect(document.querySelector('[data-doc-section="order-history-preview"]')).toBeNull()
    const first = rows()[0]
    expect(within(first).getByText('Reorder')).toBeInTheDocument()
    expect(within(first).getByText('Review')).toBeInTheDocument()
    fireEvent.click(first.querySelector('[data-card-link]'))
    expect(onRedirectPage).toHaveBeenCalledWith({ page: 'order_detail', params: { orderId: 'uuid-3' } })
  })

  it('a row has a name for its control: the store, the order and the day', () => {
    show()
    expect(rows()[0].querySelector('[data-card-link]').getAttribute('aria-label')).toMatch(/^Pizza Place · Order #3 · /)
  })

  it('a right-to-left store draws the same page', () => {
    show({ ...themeWithValues(), rtl: true })
    expect(rows()).toHaveLength(4)
    expect(screen.getByTestId('reorder-again')).toBeInTheDocument()
  })
})
