import React from 'react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { whenLoaded } from '../../AddressList/__tests__/loadableNow'
import { MyOrders } from '../index'

// the page loads the design the theme chose (components.orders_page.base.template), and "Previously ordered" is neither

vi.mock('@loadable/component', async () => ({ default: (await import('../../AddressList/__tests__/loadableNow')).loadableNow }))
vi.mock('~components/components/OrderList', async () => {
  const { makeOrderList: make, newState: fresh, activeOrder: going, pastOrder: ended } = await import('./ordersFixtures')
  const state = fresh([going({ id: 1 }), ended({ id: 2 })])
  return { OrderList: (props) => make(state)(props) }
})
vi.mock('~ui/src/components/SingleOrderCard', () => ({ SingleOrderCard: ({ order }) => <div data-testid='card'>{String(order.id)}</div> }))
vi.mock('~ui/src/components/OrdersOption', () => ({
  OrdersOption: ({ isBusiness, isProfessionals, setBusinessOrderIds }) => {
    // the stores the customer ordered from, as OrderList tells the page (without them the tabs are not drawn)
    React.useEffect(() => { setBusinessOrderIds && setBusinessOrderIds([1]) }, [])
    return <div data-testid={isBusiness ? 'previously-business' : 'orders-option'} data-professionals={isProfessionals ? 'true' : undefined} />
  }
}))

beforeAll(() => whenLoaded())
afterEach(() => window.history.pushState({}, '', '/'))

const withTemplate = (template) => themeWithValues((values) => { values.components.orders_page.base.template = template; return values })
const show = (props, theme) => renderWithProviders(<MyOrders onRedirectPage={vi.fn()} {...props} />, { theme })

describe('My orders loads the design the theme chose', () => {
  it('a theme without a choice has Now and history', async () => {
    show({}, themeWithValues())
    expect(await screen.findByRole('heading', { level: 2, name: /^Now/ })).toBeInTheDocument()
    expect(screen.queryByTestId('orders-option')).toBeNull()
  })

  it('classic is the cards by group', async () => {
    show({}, withTemplate('classic'))
    expect((await screen.findAllByTestId('orders-option')).length).toBeGreaterThan(0)
    expect(screen.queryByRole('heading', { level: 2, name: /^Now/ })).toBeNull()
  })

  it('a value it does not know is Now and history', async () => {
    show({}, withTemplate('grid'))
    expect(await screen.findByRole('heading', { level: 2, name: /^Now/ })).toBeInTheDocument()
  })

  it('in development ?orders_page_template= forces one without publishing a theme', async () => {
    window.history.pushState({}, '', '/profile/orders?orders_page_template=classic')
    show({}, themeWithValues())
    expect((await screen.findAllByTestId('orders-option')).length).toBeGreaterThan(0)
  })

  it('"Previously ordered" of the search (hideOrders) is neither design', async () => {
    show({ hideOrders: true, isFromBusinessListingSearch: true }, withTemplate('classic'))
    expect(await screen.findByTestId('previously-business')).toBeInTheDocument()
    expect(screen.queryByTestId('orders-option')).toBeNull()
    // not an appointments site: no professionals
    expect(screen.queryByText('Professionals')).toBeNull()
  })

  it('"Previously ordered" of an appointments site also offers the professionals', async () => {
    show({ hideOrders: true, isFromBusinessListingSearch: true }, themeWithValues((values) => { values.tokens.layout.mode = 'appointments'; return values }))
    expect(await screen.findByTestId('previously-business')).toBeInTheDocument()
    fireEvent.click(screen.getByText('Professionals'))
    expect(screen.getByTestId('orders-option')).toHaveAttribute('data-professionals', 'true')
  })
})
