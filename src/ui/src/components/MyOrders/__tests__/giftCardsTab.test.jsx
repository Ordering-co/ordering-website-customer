import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { pastOrder } from '../../__tests__/helpers/ordersTestMocks'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { schemaDefault } from '~/utils/themeSchema'
import { ClassicOrders } from '../layouts/ClassicOrders'
import { TimelineOrders } from '../layouts/TimelineOrders'

// the gift cards left My orders (they are in the wallet): one link takes there, where their tab was.
// A site with gift cards: the wallet on, the store's gift cards not off
const config = vi.hoisted(() => ({ configs: { cash_wallet: { value: '1' }, wallet_cash_enabled: { value: '1' } } }))
vi.mock('~components/contexts/ConfigContext', () => ({
  useConfig: () => [{ configs: config.configs }]
}))
vi.mock('~components/components/OrderList', () => ({
  OrderList: ({ UIComponent, ...rest }) => (
    <UIComponent
      {...rest}
      orderList={{ loading: false, error: null, orders: [pastOrder] }}
      pagination={{ currentPage: 1, totalPages: 1 }}
      reorderState={{ loading: false, error: null, result: null }}
      businesses={{ loading: false, result: [] }}
      products={[]}
      professionals={[]}
      handleReorder={vi.fn()}
      handleRemoveCart={vi.fn()}
      handleUpdateOrderList={vi.fn()}
      loadMoreOrders={vi.fn()}
      loadOrders={vi.fn()}
      getPage={vi.fn()}
    />
  )
}))
vi.mock('~ui/src/components/SingleOrderCard', () => ({ SingleOrderCard: () => <div data-testid='order-card' /> }))
vi.mock('~ui/src/components/ReviewOrder', () => ({ ReviewOrder: () => null }))
vi.mock('~ui/src/components/ReviewProduct', () => ({ ReviewProduct: () => null }))
vi.mock('~ui/src/components/ReviewDriver', () => ({ ReviewDriver: () => null }))

const renderPage = (Design, theme, onRedirectPage = vi.fn()) => ({
  onRedirectPage,
  ...renderWithProviders(
    <Design onRedirectPage={onRedirectPage} onProductRedirect={vi.fn()} businessesSearchList={{ loading: false, result: [] }} />,
    { theme }
  )
})
const link = (container) => container.querySelector('[data-doc-control="order-history-gift-cards"]')

describe.each([['classic', ClassicOrders], ['timeline', TimelineOrders]])('/profile/orders (%s): the gift cards are in the wallet', (name, Design) => {
  it('the schema shows it by default: a link to the gift cards of the wallet (/wallets?wallet=gift_card), and no gift card tab or list', () => {
    expect(schemaDefault('visibility.orders.gift_cards_tab')).toBe(true)
    const { container, onRedirectPage } = renderPage(Design, themeWithValues())
    expect(link(container)).not.toBeNull()
    expect(link(container)).toHaveAttribute('href', '/wallets?wallet=gift_card')
    expect(container.querySelector('[data-doc-tab="giftCards"]')).toBeNull()
    fireEvent.click(link(container))
    // the wallet, opened at its gift cards
    expect(onRedirectPage).toHaveBeenCalledWith({ page: 'wallets', search: '?wallet=gift_card' })
  })

  it('the theme hides it (orders.gift_cards_tab): no link', () => {
    const { container } = renderPage(Design, themeWithValues((values) => { values.visibility['orders.gift_cards_tab'] = false; return values }))
    expect(link(container)).toBeNull()
  })

  it('a site without gift cards has no link', () => {
    config.configs = { cash_wallet: { value: '1' }, wallet_cash_enabled: { value: '1' }, platform_store_giftcard_enabled: { value: '0' } }
    const { container } = renderPage(Design, themeWithValues())
    expect(link(container)).toBeNull()
    config.configs = { cash_wallet: { value: '1' }, wallet_cash_enabled: { value: '1' } }
  })
})
