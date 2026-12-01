import React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { pastOrder, getOrderStatus } from '../../__tests__/helpers/ordersTestMocks'
import { themeWithValues } from '~ui/src/styles/__tests__/themeTestUtils'
import { SingleOrderCard } from '../index'

// the project's multi_business_checkout_remove_individual_buttons
const state = vi.hoisted(() => ({ configs: {} }))

vi.mock('~components/contexts/ConfigContext', () => ({
  useConfig: () => [{ configs: state.configs }]
}))
vi.mock('~components/components/SingleOrderCard', () => ({
  SingleOrderCard: ({ UIComponent, ...rest }) => (
    <UIComponent
      order={pastOrder}
      getOrderStatus={getOrderStatus}
      handleReorder={vi.fn()}
      onRedirectPage={vi.fn()}
      {...rest}
    />
  )
}))
vi.mock('../../OrderDetails/OrderEta', () => ({ OrderEta: () => 'in 20 min' }))
vi.mock('~ui/src/components/Overlay/overlays', () => ({ DialogOverlay: ({ open, title, children }) => open ? <div>{title}{children}</div> : null }))
vi.mock('~ui/src/components/Confirm', () => ({ Confirm: () => null }))
vi.mock('~ui/src/components/ReviewOrder', () => ({ ReviewOrder: () => null }))
vi.mock('~ui/src/components/ReviewProduct', () => ({ ReviewProduct: () => null }))
vi.mock('~ui/src/components/ReviewDriver', () => ({ ReviewDriver: () => null }))

const setting = (value) => {
  state.configs = value === undefined ? {} : { multi_business_checkout_remove_individual_buttons: { value } }
}
const render = (props = {}) => renderWithProviders(<SingleOrderCard {...props} />, { theme: themeWithValues() })

describe('SingleOrderCard: multi_business_checkout_remove_individual_buttons', () => {
  afterEach(() => setting(undefined))

  it('active in the multi-store order: the title is plain text, nothing opens the order', () => {
    setting('1')
    const onRedirectPage = vi.fn()
    const { container, getByRole, queryByRole } = render({ isMultiOrders: true, onRedirectPage })
    const heading = getByRole('heading', { name: 'Pizza Place' })
    expect(heading).toHaveTextContent('Pizza Place')
    expect(queryByRole('button', { name: 'Pizza Place' })).toBeNull()
    expect(container.querySelector('[data-card-link]')).toBeNull()
    expect(heading.querySelector('button, a, [tabindex]')).toBeNull()
    fireEvent.click(heading)
    fireEvent.click(container.querySelector('#order-card'))
    expect(onRedirectPage).not.toHaveBeenCalled()
  })

  it('active without the business name: the hidden title is plain text too', () => {
    setting('1')
    const theme = themeWithValues()
    const { container, getByText, queryByRole } = renderWithProviders(<SingleOrderCard isMultiOrders />, {
      theme: { ...theme, orders: { components: { business_name: { hidden: true } } } }
    })
    expect(getByText('Pizza Place')).toBeInTheDocument()
    expect(queryByRole('button', { name: 'Pizza Place' })).toBeNull()
    expect(container.querySelector('[data-card-link]')).toBeNull()
  })

  it.each([['0'], [undefined]])('off (%s) in the multi-store order: the title opens the order', (value) => {
    setting(value)
    const onRedirectPage = vi.fn()
    const { getByRole } = render({ isMultiOrders: true, onRedirectPage })
    fireEvent.click(getByRole('button', { name: 'Pizza Place' }))
    expect(onRedirectPage).toHaveBeenCalledWith({ page: 'order_detail', params: { orderId: pastOrder.uuid } })
  })

  it('active in the history (not isMultiOrders): nothing changes', () => {
    setting('1')
    const onRedirectPage = vi.fn()
    const { container, getByRole } = render({ pastOrders: true, onRedirectPage })
    expect(container.querySelectorAll('[data-card-link]')).toHaveLength(1)
    fireEvent.click(getByRole('button', { name: 'Pizza Place' }))
    expect(onRedirectPage).toHaveBeenCalledWith({ page: 'order_detail', params: { orderId: pastOrder.uuid } })
    expect(getByRole('button', { name: 'Reorder' })).toBeInTheDocument()
  })
})
