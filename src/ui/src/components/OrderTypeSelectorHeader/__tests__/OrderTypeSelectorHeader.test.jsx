import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { OrderTypeSelectorHeader } from '../index'
import { SelectedOption } from '../styles'
import { injectedCss, renderWith, themeWithValues } from '../../../styles/__tests__/themeTestUtils'

const changeOrderType = vi.hoisted(() => vi.fn())
// SEAT_DELIVERY_OFFERED is off (the checkout cannot complete seat delivery): the tests of the 6 turn it on
// through the helper's own option, the others see the real default
const seatFixture = vi.hoisted(() => ({ on: false }))
vi.mock('~/utils/orderTypes', async (importOriginal) => {
  const original = await importOriginal()
  const options = (given) => ({ seatDelivery: seatFixture.on, ...given })
  return {
    ...original,
    parseOrderTypesAllowed: (value, given) => original.parseOrderTypesAllowed(value, options(given)),
    orderTypesAllowedFromConfigs: (configs, given) => original.orderTypesAllowedFromConfigs(configs, options(given)),
    filterAllowedOrderTypes: (list, allowed, given) => original.filterAllowedOrderTypes(list, allowed, options(given))
  }
})

// the site's configs and the order of the contexts: each test sets what it needs
const contextFixture = vi.hoisted(() => ({
  configs: { order_types_allowed: { value: '1|2|3|4|5' } },
  order: { options: { type: 1 } }
}))
vi.mock('~components/contexts/ConfigContext', () => ({
  useConfig: () => [{ configs: contextFixture.configs }]
}))
vi.mock('~components/contexts/OrderContext', () => ({
  useOrder: () => [contextFixture.order]
}))

// (jsdom has no PointerEvent: a mouse event that carries the pointer's fields)
class FakePointerEvent extends MouseEvent {
  constructor (type, init = {}) {
    super(type, init)
    this.pointerType = init.pointerType
  }
}
beforeEach(() => vi.stubGlobal('PointerEvent', FakePointerEvent))
afterEach(() => vi.unstubAllGlobals())

vi.mock('~components/components/OrderTypeControl', () => ({
  OrderTypeControl: ({ UIComponent, ...rest }) => (
    <UIComponent
      handleChangeOrderType={changeOrderType}
      typeSelected={1}
      configTypes={[1, 2]}
      orderTypes={[
        { value: 1, content: 'Delivery', showOnSelected: 'Delivery' },
        { value: 2, content: 'Pickup', showOnSelected: 'Pickup' }
      ]}
      orderTypeList={['delivery', 'pickup']}
      customView
      {...rest}
    />
  )
}))

describe('OrderTypeSelectorHeader', () => {
  it('the selector is the base Select: capped below 380px by narrowCap, and picking a type reports it', async () => {
    const { getByRole } = renderWithProviders(<OrderTypeSelectorHeader />, { theme: themeWithValues() })
    const trigger = getByRole('combobox')
    expect(trigger.getAttribute('data-slot')).toBe('select-trigger')
    expect(trigger.className).toContain('ui:max-narrow:max-w-[37.5vw]')
    trigger.focus()
    fireEvent.keyDown(trigger, { key: 'ArrowDown' })
    await screen.findByRole('listbox')
    await waitFor(() => expect(document.activeElement.getAttribute('role')).toBe('option'))
    fireEvent.keyDown(document.activeElement, { key: 'ArrowDown' })
    await waitFor(() => expect(screen.getByRole('option', { name: 'Pickup' }).hasAttribute('data-highlighted')).toBe(true))
    fireEvent.keyDown(document.activeElement, { key: 'Enter' })
    await waitFor(() => expect(changeOrderType).toHaveBeenCalledWith(2))
  })

  // The pilot's map (AddressOrderType ORDER_TYPE_ICONS) over OrderIcon's Lucide glyphs; Reservation keeps
  // the Store it had (shopFilled), not the pilot's calendar.
  const EXPECTED = { 1: 'truck', 2: 'shopping-bag', 3: 'store', 4: 'car-front', 5: 'car', 9: 'store' }

  it('each order type draws its Lucide glyph through OrderIcon (decorative), none from react-icons', async () => {
    const { getByRole, container } = renderWithProviders(<OrderTypeSelectorHeader configTypes={Object.keys(EXPECTED).map(Number)} />, { theme: themeWithValues() })
    const trigger = getByRole('combobox')
    trigger.focus()
    fireEvent.keyDown(trigger, { key: 'ArrowDown' })
    const options = await screen.findAllByRole('option')
    expect(options).toHaveLength(Object.keys(EXPECTED).length)
    options.forEach((option, i) => {
      const glyph = Object.values(EXPECTED)[i]
      const svg = option.querySelector('svg')
      expect(svg.classList.contains(`lucide-${glyph}`), `option ${i}: lucide-${glyph}, got "${svg.getAttribute('class')}"`).toBe(true)
      expect(svg.getAttribute('aria-hidden')).toBe('true')
    })
    expect(container.querySelector('img')).toBeNull()
    expect(() => screen.getAllByTestId('icon-shoppingBag')).toThrow()
  })
})

// the service type select offers exactly the types of `order_types_allowed`, with the shared translated names
describe('OrderTypeSelectorHeader: the types the site allows', () => {
  beforeEach(() => { seatFixture.on = true })
  afterEach(() => {
    seatFixture.on = false
    contextFixture.configs = { order_types_allowed: { value: '1|2|3|4|5' } }
    contextFixture.order = { options: { type: 1 } }
  })
  const allow = (value) => { contextFixture.configs = { order_types_allowed: { value } } }
  const openOptions = async () => {
    const trigger = screen.getByRole('combobox')
    trigger.focus()
    fireEvent.keyDown(trigger, { key: 'ArrowDown' })
    return (await screen.findAllByRole('option')).map((option) => option.textContent)
  }

  it('1|2|6|7|8: those five, in the list order, seat delivery and the catering ones with their name and icon', async () => {
    allow('1|2|6|7|8')
    renderWithProviders(<OrderTypeSelectorHeader />, { theme: themeWithValues() })
    expect(await openOptions()).toEqual(['Delivery', 'Pickup', 'Seat delivery', 'Catering Delivery', 'Catering Pickup'])
    expect(screen.getByRole('option', { name: 'Seat delivery' }).querySelector('svg.lucide-armchair')).toHaveAttribute('aria-hidden', 'true')
  })

  it('2 alone is one option; a type that is not allowed (3) is not in the list', async () => {
    allow('2')
    renderWithProviders(<OrderTypeSelectorHeader />, { theme: themeWithValues() })
    expect(await openOptions()).toEqual(['Pickup'])
  })

  it('a configTypes of the caller wins over the config, and null is the site\'s own', async () => {
    allow('1|2|6|7|8')
    const { unmount } = renderWithProviders(<OrderTypeSelectorHeader configTypes={[3, 8]} />, { theme: themeWithValues() })
    expect(await openOptions()).toEqual(['Eat in', 'Catering Pickup'])
    fireEvent.keyDown(document.activeElement, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
    unmount()
    renderWithProviders(<OrderTypeSelectorHeader configTypes={null} />, { theme: themeWithValues() })
    expect(await openOptions()).toEqual(['Delivery', 'Pickup', 'Seat delivery', 'Catering Delivery', 'Catering Pickup'])
  })

  // AppointmentsBusinessListing passes `configTypes={null}` while its configs load: no type that is not allowed (the catering ones) may show
  it('null or no configTypes while the configs have not loaded, or without catering allowed: no 7 nor 8 in the default list', async () => {
    for (const [configs, expected] of [
      [{}, []],
      [{ order_types_allowed: { value: '1|2' } }, ['Delivery', 'Pickup']]
    ]) {
      contextFixture.configs = configs
      for (const props of [{ configTypes: null }, {}]) {
        const { unmount } = renderWithProviders(<OrderTypeSelectorHeader {...props} defaultValue={1} />, { theme: themeWithValues() })
        fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' })
        const names = screen.queryAllByRole('option').map((option) => option.textContent)
        expect(names).toEqual(expected)
        expect(names).not.toContain('Catering Delivery')
        expect(names).not.toContain('Catering Pickup')
        unmount()
      }
    }
  })

  it('no order_types_allowed: no option, and no error', async () => {
    for (const configs of [{}, { order_types_allowed: {} }]) {
      contextFixture.configs = configs
      const { unmount } = renderWithProviders(<OrderTypeSelectorHeader />, { theme: themeWithValues() })
      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' })
      expect(screen.queryAllByRole('option')).toHaveLength(0)
      unmount()
    }
  })

  it('the label of the order type (no select): the shared translated name, Delivery only for a type nobody names', () => {
    for (const [type, name] of [[2, 'Pickup'], [6, 'Seat delivery'], [7, 'Catering Delivery'], [8, 'Catering Pickup'], [undefined, 'Delivery'], [99, 'Delivery']]) {
      contextFixture.order = { options: { type } }
      const { unmount } = renderWithProviders(<OrderTypeSelectorHeader customView={false} />, { theme: themeWithValues() })
      expect(screen.getByText(name)).toBeInTheDocument()
      expect(screen.queryByRole('combobox')).toBeNull()
      unmount()
    }
  })
})

describe('OrderTypeSelectorHeader: seat delivery while it is not offered', () => {
  afterEach(() => { contextFixture.configs = { order_types_allowed: { value: '1|2|3|4|5' } } })

  it('1|2|6|7|8 lists the other four; a caller\'s configTypes with the 6, or none (null), does not list it either', async () => {
    contextFixture.configs = { order_types_allowed: { value: '1|2|6|7|8' } }
    const names = async () => {
      const trigger = screen.getByRole('combobox')
      trigger.focus()
      fireEvent.keyDown(trigger, { key: 'ArrowDown' })
      return (await screen.findAllByRole('option')).map((option) => option.textContent)
    }
    const first = renderWithProviders(<OrderTypeSelectorHeader />, { theme: themeWithValues() })
    expect(await names()).toEqual(['Delivery', 'Pickup', 'Catering Delivery', 'Catering Pickup'])
    first.unmount()
    const second = renderWithProviders(<OrderTypeSelectorHeader configTypes={[2, 6]} />, { theme: themeWithValues() })
    expect(await names()).toEqual(['Pickup'])
    second.unmount()
    renderWithProviders(<OrderTypeSelectorHeader configTypes={null} />, { theme: themeWithValues() })
    expect(await names()).not.toContain('Seat delivery')
  })
})

describe('SelectedOption (the order type shown as selected)', () => {
  it('gets its text as the title, with no fixed max-width below 380px (no real caller leaves it that tight)', () => {
    const { getByText } = renderWith(themeWithValues(), <SelectedOption>Drive thru</SelectedOption>)
    const el = getByText('Drive thru')
    expect(el.getAttribute('title')).toBe('Drive thru')
    const css = injectedCss().replace(/\s+/g, '')
    const cls = [...el.classList].pop()
    expect(css).not.toMatch(new RegExp(`\\.${cls}\\{[^}]*max-width`))
  })
})
