import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { ClassicOrders as MyOrders } from '../layouts/ClassicOrders'

vi.mock('~ui/src/components/OrdersOption', () => ({
  OrdersOption: ({ setIsEmptyPast, setIsEmptyActive, setIsEmptyPreorder }) => {
    React.useEffect(() => {
      setIsEmptyPast?.({ loading: false, value: false })
      setIsEmptyActive?.({ loading: false, value: false })
      setIsEmptyPreorder?.({ loading: false, value: false })
    }, [setIsEmptyPast, setIsEmptyActive, setIsEmptyPreorder])
    return <div data-testid='orders-option-stub' />
  }
}))

describe('MyOrders', () => {
  it('renders my orders title and its groups, with no tabs when there is one thing to show', () => {
    const { getByText, queryByRole, getAllByTestId } = renderWithProviders(
      <MyOrders onRedirectPage={vi.fn()} onProductRedirect={vi.fn()} businessesSearchList={{ loading: false, result: [] }} />
    )
    expect(getByText('My Orders')).toBeInTheDocument()
    expect(getAllByTestId('orders-option-stub')).toHaveLength(3)
    expect(queryByRole('tablist')).toBeNull()
  })
})
