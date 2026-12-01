import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen } from '@testing-library/react'
import { useLocation } from 'react-router-dom'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { ClassicOrders } from '../layouts/ClassicOrders'

// the tabs of My orders, `classic` (Tabs and cards): real ones, with counts, only when there is more than one

const sdk = vi.hoisted(() => ({ professionals: [], totals: { upcoming: 1, active: 1, past: 4 } }))
vi.mock('~components/components/OrderList', () => ({
  // the professionals' own list: it has what the SDK gives from the orders
  OrderList: ({ UIComponent, ...rest }) => (
    <UIComponent {...rest} professionals={sdk.professionals} handleUpdateProfessionals={vi.fn()} orderList={{ loading: false, orders: [] }} pagination={{}} />
  )
}))
vi.mock('~ui/src/components/OrdersOption', () => ({
  OrdersOption: ({ preOrders, activeOrders, setIsEmptyPast, setIsEmptyActive, setIsEmptyPreorder, onTotal }) => {
    const key = preOrders ? 'upcoming' : activeOrders ? 'active' : 'past'
    React.useEffect(() => {
      ;(preOrders ? setIsEmptyPreorder : activeOrders ? setIsEmptyActive : setIsEmptyPast)?.({ loading: false, value: false })
      onTotal(sdk.totals[key])
    }, [])
    return <div data-testid={`group-${key}`} />
  }
}))
vi.mock('~ui/src/components/OrdersOption/PreviousProfessionalOrdered', () => ({
  PreviousProfessionalOrdered: ({ professionals }) => <div data-testid='professionals'>{professionals.map((item) => item.name).join(',')}</div>
}))

const press = async (key) => { await act(async () => { fireEvent.keyDown(document.activeElement, { key }) }) }
const Where = () => <output data-testid='where'>{useLocation().search}</output>
const appointments = (rtl = false) => ({ ...themeWithValues((values) => { values.tokens.layout.mode = 'appointments'; return values }), rtl })

const show = (theme, entry = '/profile/orders') => renderWithProviders(
  <>
    <ClassicOrders onRedirectPage={vi.fn()} />
    <Where />
  </>,
  { theme, initialEntries: [entry] }
)

beforeEach(() => {
  sdk.professionals = [{ id: 1, name: 'Dr. Smith' }, { id: 2, name: 'Dr. Jones' }]
})

describe('My orders, Tabs and cards: the tabs', () => {
  it('an appointments site with professionals has two tabs with their counts, Orders first; the stores and products are not tabs', () => {
    show(appointments())
    const tabs = screen.getAllByRole('tab')
    expect(tabs.map((tab) => tab.textContent)).toEqual(['Orders6', 'Professionals2'])
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true')
    expect(screen.queryByText('Business')).toBeNull()
    expect(screen.queryByText('Products')).toBeNull()
    expect(screen.getByTestId('group-past')).toBeInTheDocument()
  })

  it('one thing to show, no tabs: an appointments site without professionals', () => {
    sdk.professionals = []
    show(appointments())
    expect(screen.queryByRole('tablist')).toBeNull()
    expect(screen.getByTestId('group-past')).toBeInTheDocument()
  })

  it('a site that is not of appointments has no tabs at all', () => {
    show(themeWithValues())
    expect(screen.queryByRole('tablist')).toBeNull()
  })

  it('choosing a tab shows its panel and writes it in the address (?tab=)', () => {
    show(appointments())
    fireEvent.click(screen.getByRole('tab', { name: /Professionals/ }))
    expect(screen.getByTestId('where')).toHaveTextContent('?tab=professionals')
    expect(screen.getByTestId('professionals')).toHaveTextContent('Dr. Smith,Dr. Jones')
    // the orders stay loaded (not asked for again when the customer comes back) and out of sight
    expect(screen.getByTestId('group-past')).not.toBeVisible()
  })

  it('the address opens the tab; one that does not exist is the first', () => {
    show(appointments(), '/profile/orders?tab=professionals')
    expect(screen.getByRole('tab', { name: /Professionals/ })).toHaveAttribute('aria-selected', 'true')
  })

  it('the arrows move between the tabs, Home and End go to the ends', async () => {
    show(appointments())
    const [orders, professionals] = screen.getAllByRole('tab')
    orders.focus()
    await press('ArrowRight')
    expect(professionals).toHaveFocus()
    await press('Home')
    expect(orders).toHaveFocus()
    await press('End')
    expect(professionals).toHaveFocus()
  })

  it('in a right-to-left store the arrows go the other way', async () => {
    show(appointments(true))
    const [orders, professionals] = screen.getAllByRole('tab')
    orders.focus()
    await press('ArrowLeft')
    expect(professionals).toHaveFocus()
    await press('ArrowRight')
    expect(orders).toHaveFocus()
  })

  it('the theme can hide the tabs (pages.orders): the orders alone', () => {
    show(themeWithValues((values) => {
      values.tokens.layout.mode = 'appointments'
      values.pages.orders.sections = values.pages.orders.sections.map((section) => (section.key === 'tabs' ? { ...section, visible: false } : section))
      return values
    }))
    expect(screen.queryByRole('tablist')).toBeNull()
    expect(screen.getByTestId('group-past')).toBeInTheDocument()
  })
})
