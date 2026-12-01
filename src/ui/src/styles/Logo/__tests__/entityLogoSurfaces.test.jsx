import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../__tests__/themeTestUtils'
import { activeOrder, orderListFixture } from '../../../components/__tests__/helpers/ordersTestMocks'
import { SearchRow } from '../../../components/SearchScreen/SearchRow'
import { StoreLogos } from '../../../components/MyOrders/layouts/orderParts'
import { ReviewTrigger } from '../../../components/ReviewTrigger'
import { OrderPanelColumn } from '../../../components/MessagesListing/OrderContext'
import { LastOrders } from '../../../components/LastOrders'
import { HelpOrder } from '../../../components/Help/HelpParts'
import { OrderProgress } from '../../../components/OrderProgress'
import { OrderSuccessModal } from '../../../components/OrderSuccessModal'
import { checkoutCartFixture } from '../../../components/__tests__/helpers/checkoutTestMocks'

// the surfaces of the store's logo that are not the stores' lists. Each paints `logo` on a light surface,
// `logo_dark` on a dark one and, without the matching file, the other one on a plate (`data-logo-plate`).
const LOGO = 'https://img.test/logo.png'
const DARK = 'https://img.test/logo-dark.png'

vi.mock('~components/components/OrderList', () => ({
  OrderList: ({ UIComponent, ...rest }) => <UIComponent orderList={{ loading: false, error: null, orders: [globalThis.__lastOrder] }} pagination={{}} {...rest} />
}))

const light = themeWithValues()
const dark = light.dark

// the order of the fixtures with this store's logos
const orderOf = (store) => ({ ...orderListFixture.orders[0], business: { ...orderListFixture.orders[0].business, logo: undefined, logo_dark: undefined, ...store } })
const view = { terminal: false, done: false, steps: [], current: 0 }

// each surface: draws the store and returns the element that carries its logo
const SURFACES = {
  'a search row': (store, theme) => {
    const { container } = renderWithProviders(<SearchRow image={store.logo} imageDark={store.logo_dark} storeLogo label='Store' />, { theme })
    const lead = container.querySelector('.lead')
    return { element: lead, src: lead.style.backgroundImage }
  },
  'the logos of an order (the orders page)': (store, theme) => {
    const { container } = renderWithProviders(<StoreLogos order={{ business: store }} />, { theme })
    const img = container.querySelector('img')
    return { element: img, src: img?.getAttribute('src') ?? '' }
  },
  'the review of an order': (store, theme) => {
    const { container } = renderWithProviders(<ReviewTrigger order={orderOf(store)} handleOpenOrderReview={vi.fn()} />, { theme })
    const box = container.querySelector('[data-logo-plate], [style*="background-image"]')
    return { element: box, src: box?.style.backgroundImage ?? '' }
  },
  'the order panel of the messages': (store, theme) => {
    const { container } = renderWithProviders(<OrderPanelColumn order={orderOf(store)} view={view} onViewOrder={vi.fn()} />, { theme })
    const box = container.querySelector('[style*="background-image"]')
    return { element: box, src: box?.style.backgroundImage ?? '' }
  },
  'the last order of the help page': (store, theme) => {
    globalThis.__lastOrder = orderOf(store)
    const { container } = renderWithProviders(<LastOrders onRedirect={vi.fn()} />, { theme })
    const box = container.querySelector('[style*="background-image"]')
    return { element: box, src: box?.style.backgroundImage ?? '' }
  },
  'the order in progress': (store, theme) => {
    globalThis.__lastOrder = { ...activeOrder, business: { ...activeOrder.business, logo: undefined, logo_dark: undefined, ...store } }
    const { container } = renderWithProviders(<OrderProgress />, { theme })
    const box = container.querySelector('[style*="background-image"]')
    return { element: box, src: box?.style.backgroundImage ?? '' }
  },
  'the order confirmation': (store, theme) => {
    const { container } = renderWithProviders(<OrderSuccessModal isCheckOut cart={checkoutCartFixture} businessData={{ name: 'Demo Store', ...store }} />, { theme })
    const img = container.querySelector('.business-logo img')
    return { element: img, src: img?.getAttribute('src') ?? '' }
  },
  'an order of the help page': (store, theme) => {
    const { container } = renderWithProviders(<HelpOrder order={orderOf(store)} />, { theme })
    const box = container.querySelector('span[aria-hidden="true"]')
    return { element: box, src: window.getComputedStyle(box).backgroundImage }
  }
}

describe.each(Object.entries(SURFACES))('%s', (name, draw) => {
  const paint = (store, theme) => {
    const result = draw(store, theme)
    return { ...result, plate: result.element?.getAttribute('data-logo-plate') ?? null }
  }

  it('light: the logo, never logo_dark', () => {
    const { src, plate } = paint({ logo: LOGO, logo_dark: DARK }, light)
    expect(src).toContain(LOGO)
    expect(plate).toBeNull()
  })

  it('dark: logo_dark, without a plate', () => {
    const { src, plate } = paint({ logo: LOGO, logo_dark: DARK }, dark)
    expect(src).toContain(DARK)
    expect(plate).toBeNull()
  })

  it('dark without logo_dark: the logo on the light plate', () => {
    const { src, plate } = paint({ logo: LOGO }, dark)
    expect(src).toContain(LOGO)
    expect(plate).toBe('light')
  })

  it('light with a dark-only file (logo_dark equal to logo): on a dark plate', () => {
    const { src, plate } = paint({ logo: LOGO, logo_dark: LOGO }, light)
    expect(src).toContain(LOGO)
    expect(plate).toBe('dark')
  })
})
