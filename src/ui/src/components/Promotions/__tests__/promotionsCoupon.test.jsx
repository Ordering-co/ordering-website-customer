import React, { useState } from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { cssFor, themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { whenLoaded } from '../../AddressList/__tests__/loadableNow'
import { searchOnScreen } from '../../../../../__tests__/helpers/searchScreen'
import { Promotions } from '../index'
import { FIVE_OFF, NOW, OFFERS, SUMMER } from './helpers/promotionsFixtures'

// "Coupons" (`coupon`, the default design) without a cart : the chips, the sections, the detail in place on a
// phone and in a panel on a computer, the store menu, and only "Copy" where there is no cart to apply to.

const mocks = vi.hoisted(() => ({
  offersState: { loading: false, error: null, offers: [] },
  emit: vi.fn(),
  loadOffers: vi.fn(),
  width: 1024
}))

vi.mock('@loadable/component', async () => ({ default: (await import('../../AddressList/__tests__/loadableNow')).loadableNow }))
vi.mock('~ui/hooks/useWindowSize', () => ({ useWindowSize: () => ({ width: mocks.width, height: 800 }) }))
vi.mock('~components/contexts/EventContext', () => ({
  useEvent: () => [{ emit: mocks.emit, on: vi.fn(), off: vi.fn() }]
}))
vi.mock('~components/components/PromotionsController', () => ({
  PromotionsController: ({ UIComponent, ...rest }) => {
    const [searchValue, setSearchValue] = useState('')
    return (
      <UIComponent
        {...rest}
        offersState={mocks.offersState}
        searchValue={searchValue}
        handleSearchValue={setSearchValue}
        loadOffers={mocks.loadOffers}
        offerSelected={null}
        setOfferSelected={vi.fn()}
      />
    )
  }
}))

const show = async (offers = OFFERS, theme = themeWithValues(), props = {}) => {
  mocks.offersState = { loading: false, error: null, offers }
  const view = renderWithProviders(<Promotions {...props} />, { theme })
  await view.findByRole('heading', { level: 1, name: 'Offers' })
  if (offers.length) await view.findAllByText(offers[0].name, {}, { timeout: 15000 })
  return view
}
// the coupon's control: the button inside the offer's name
// the offers listed, by name (the panel's own heading is not one of them)
const names = (view) => Array.from(view.container.querySelectorAll('[data-doc-text="promotion-name"]')).map((node) => node.textContent)
const coupon = (view, name) => view.getByRole('button', { name: new RegExp(name) })
const chip = (view, label) => view.getByRole('button', { name: new RegExp(`^${label}`) })

// (jsdom has no PointerEvent: a mouse event that carries the pointer's fields, as the select's own tests do)
class FakePointerEvent extends MouseEvent {
  constructor (type, init = {}) {
    super(type, init)
    this.pointerType = init.pointerType
  }
}

// the design loads on demand (React.lazy): under load its first import can outlast the 1 s of `findBy`, so it is loaded
// before the tests and each one finds it ready
beforeAll(async () => { await Promise.all([whenLoaded(), import('../layouts/CouponPromotions')]) }, 60000)

beforeEach(() => {
  vi.stubGlobal('PointerEvent', FakePointerEvent)
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  mocks.width = 1024
  mocks.emit.mockClear()
  mocks.loadOffers.mockClear()
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn().mockResolvedValue(undefined) }, configurable: true })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
  Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true })
})

describe('the design is the schema\'s default when the theme chose none', () => {
  it('a theme that saved nothing draws coupons; classic draws cards', async () => {
    const view = await show()
    expect(view.container.querySelector('[data-doc-template="coupon"]')).not.toBeNull()
    expect(view.queryAllByRole('article')).toHaveLength(0)
    view.unmount()
    const classic = await show(OFFERS, themeWithValues((values) => {
      values.components.promotions = { ...values.components.promotions, base: { template: 'classic' } }
      return values
    }))
    expect(classic.container.querySelector('[data-doc-template="classic"]')).not.toBeNull()
    expect(classic.getAllByRole('article')).toHaveLength(3)
  })
})

describe('coupon: the stub says what it is worth; the rest says what it is', () => {
  it('value, name, where, when, and its code or "Applied automatically"', async () => {
    const view = await show()
    const summer = coupon(view, 'Summer Deal')
    expect(within(summer).getByText('30%')).toBeInTheDocument()
    expect(within(summer).getByText('Cafe Central and Pizza Hut')).toBeInTheDocument()
    expect(within(summer).getByText('Ends in 3 days')).toBeInTheDocument()
    expect(within(summer).getByText('SUMMER')).toBeInTheDocument()
    expect(within(coupon(view, 'Free Delivery')).getByText('Free delivery')).toBeInTheDocument()
    expect(within(coupon(view, 'Free Delivery')).getByText('Applied automatically')).toBeInTheDocument()
    expect(within(coupon(view, 'Five Off')).getByText('$5')).toBeInTheDocument()
    expect(view.container.textContent).not.toMatch(/stock/i)
  })

  it('the offers that end this week come first, under their own heading', async () => {
    const view = await show()
    expect(view.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Ending this week', 'More offers', 'Summer Deal'])
    // Summer Deal (3 days) is the one that ends this week; the panel's own h2 is the last
    const soon = view.getByRole('region', { name: 'Ending this week' })
    expect(names({ container: soon })).toEqual(['Summer Deal'])
  })
})

describe('coupon: the theme\'s own look, mirrored in right-to-left', () => {
  it('the coupon is components.offer_card; its stub is the theme\'s subtle primary and takes the coupon\'s corners', async () => {
    const theme = themeWithValues((values) => {
      values.components.offer_card.base = { ...values.components.offer_card.base, background: '#FAFAFA', radius: 9 }
      return values
    })
    const view = await show(OFFERS, theme)
    const box = coupon(view, 'Summer Deal').closest('[data-doc-section="promotion-card"]')
    const css = cssFor(box).replace(/\s+/g, '')
    expect(css).toContain('background:#FAFAFA;')
    expect(css).toContain('border-radius:9px;')
    expect(css).toContain('--promotion-radius:9px;')
    expect(css).not.toContain('overflow:hidden')
    const stub = within(coupon(view, 'Summer Deal')).getByText('30%').parentElement.parentElement
    const stubCss = cssFor(stub).replace(/\s+/g, '')
    expect(stubCss).toContain(`background:${theme.values.tokens.color.primary_subtle};`)
    // sides are logical: the tear line and the corners follow the reading direction
    expect(stubCss).toContain('border-inline-end:')
    expect(stubCss).toContain('border-start-start-radius:var(--promotion-radius);')
    expect(stubCss).not.toMatch(/border-(left|right)/)
  })
})

describe('coupon: chips with their counts', () => {
  it('"All (3)", "Applied automatically (1)", "With code (2)", and the pressed one filters', async () => {
    const view = await show()
    expect(chip(view, 'All')).toHaveTextContent('All (3)')
    expect(chip(view, 'Applied automatically')).toHaveTextContent('Applied automatically (1)')
    expect(chip(view, 'With code')).toHaveTextContent('With code (2)')
    expect(chip(view, 'All')).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(chip(view, 'With code'))
    expect(chip(view, 'With code')).toHaveAttribute('aria-pressed', 'true')
    expect(chip(view, 'All')).toHaveAttribute('aria-pressed', 'false')
    expect(names(view)).toEqual(['Summer Deal', 'Five Off'])
    fireEvent.click(chip(view, 'Applied automatically'))
    expect(names(view)).toEqual(['Free Delivery'])
  })

  it('the counts follow the search; a chip with none is off unless it is the pressed one', async () => {
    const view = await show()
    await searchOnScreen(view.getByPlaceholderText('Search by offer or store'), 'free')
    await waitFor(() => expect(chip(view, 'All')).toHaveTextContent('All (1)'))
    expect(chip(view, 'With code')).toHaveTextContent('With code (0)')
    expect(chip(view, 'With code')).toBeDisabled()
    expect(chip(view, 'Applied automatically')).not.toBeDisabled()
  })

  it('a pressed chip that runs out of offers says so and "See all" goes back', async () => {
    const view = await show()
    fireEvent.click(chip(view, 'With code'))
    await searchOnScreen(view.getByPlaceholderText('Search by offer or store'), 'free')
    expect(await view.findByRole('heading', { name: 'No offer has a code right now' })).toBeInTheDocument()
    fireEvent.click(view.getByRole('button', { name: 'See all' }))
    expect(chip(view, 'All')).toHaveAttribute('aria-pressed', 'true')
    expect(names(view)).toHaveLength(1)
  })
})

describe('coupon: search by offer and by store', () => {
  it('finds an offer by one of its stores', async () => {
    const view = await show()
    await searchOnScreen(view.getByPlaceholderText('Search by offer or store'), 'sushi')
    await waitFor(() => expect(names(view)).toEqual(['Five Off']))
  })

  it('nothing found: the way out is "Clear search"', async () => {
    const view = await show()
    await searchOnScreen(view.getByPlaceholderText('Search by offer or store'), 'zzz')
    expect(await view.findByRole('heading', { name: 'No promotions match your search' })).toBeInTheDocument()
    fireEvent.click(view.getByRole('button', { name: 'Clear search' }))
    await waitFor(() => expect(names(view)).toHaveLength(3))
  })
})

describe('coupon: the detail on a computer is a panel beside the list', () => {
  it('shows the first coupon by default and the one you pick, with its code, conditions and stores', async () => {
    const view = await show()
    const panel = view.container.querySelector('#promotion-panel')
    expect(within(panel).getByRole('heading', { level: 2, name: 'Summer Deal' })).toBeInTheDocument()
    expect(coupon(view, 'Summer Deal')).toHaveAttribute('aria-current', 'true')
    expect(within(panel).getByText('Minimum order: $20')).toBeInTheDocument()
    expect(within(panel).getByRole('button', { name: 'Order here at Pizza Hut' })).toBeInTheDocument()
    fireEvent.click(coupon(view, 'Five Off'))
    expect(coupon(view, 'Five Off')).toHaveAttribute('aria-current', 'true')
    expect(coupon(view, 'Summer Deal')).toHaveAttribute('aria-current', 'false')
    expect(within(view.container.querySelector('#promotion-panel')).getByRole('heading', { level: 2, name: 'Five Off' })).toBeInTheDocument()
    expect(coupon(view, 'Five Off')).not.toHaveAttribute('aria-expanded')
  })

  it('copies the code from the panel (one touch) and says so', async () => {
    const view = await show()
    const panel = view.container.querySelector('#promotion-panel')
    await act(async () => { fireEvent.click(within(panel).getByRole('button', { name: 'Copy code SUMMER' })) })
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('SUMMER')
    expect(within(panel).getByRole('button', { name: 'Code SUMMER copied' })).toHaveTextContent('Copied')
  })

  it('has the store menu on a computer, for a page of several stores', async () => {
    const view = await show()
    expect(view.getByRole('combobox', { name: 'Store' })).toHaveTextContent('Store: All stores')
    view.unmount()
    const one = await show(OFFERS, themeWithValues(), { businessSlug: 'cafe' })
    expect(one.queryByRole('combobox', { name: 'Store' })).toBeNull()
  })

  it('the menu filters the list by the store', async () => {
    const view = await show()
    const menu = view.getByRole('combobox', { name: 'Store' })
    menu.focus()
    fireEvent.keyDown(menu, { key: 'ArrowDown' })
    await view.findByRole('listbox')
    await waitFor(() => expect(document.activeElement.getAttribute('role')).toBe('option'))
    // the stores in alphabetical order after "All stores": the next one is Burger Barn
    fireEvent.keyDown(document.activeElement, { key: 'ArrowDown' })
    await waitFor(() => expect(view.getByRole('option', { name: 'Burger Barn' })).toHaveAttribute('data-highlighted'))
    fireEvent.keyDown(document.activeElement, { key: 'Enter' })
    expect(menu).toHaveTextContent('Store: Burger Barn')
    await waitFor(() => expect(names(view)).toEqual(['Five Off']))
    expect(chip(view, 'All')).toHaveTextContent('All (1)')
  })
})

describe('coupon: the detail on a phone opens in its place', () => {
  beforeEach(() => { mocks.width = 390 })

  it('one at a time, with aria-expanded; no panel and no store menu', async () => {
    const view = await show()
    expect(view.container.querySelector('#promotion-panel')).toBeNull()
    expect(view.queryByRole('combobox', { name: 'Store' })).toBeNull()
    expect(coupon(view, 'Summer Deal')).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(coupon(view, 'Summer Deal'))
    expect(coupon(view, 'Summer Deal')).toHaveAttribute('aria-expanded', 'true')
    const detail = view.getByRole('region', { name: 'Details of Summer Deal' })
    expect(within(detail).getByText('Applies to: Subtotal')).toBeInTheDocument()
    expect(within(detail).getByRole('button', { name: 'Copy code SUMMER' })).toBeInTheDocument()
    fireEvent.click(coupon(view, 'Five Off'))
    expect(coupon(view, 'Summer Deal')).toHaveAttribute('aria-expanded', 'false')
    expect(view.queryByRole('region', { name: 'Details of Summer Deal' })).toBeNull()
    expect(view.getByRole('region', { name: 'Details of Five Off' })).toBeInTheDocument()
    fireEvent.click(coupon(view, 'Five Off'))
    expect(view.queryByRole('region', { name: /^Details of/ })).toBeNull()
  })

  it('"Order here" copies the code and goes to the store', async () => {
    const view = await show()
    fireEvent.click(coupon(view, 'Five Off'))
    const detail = view.getByRole('region', { name: 'Details of Five Off' })
    await act(async () => { fireEvent.click(within(detail).getByRole('button', { name: 'Order here at Burger Barn' })) })
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('FIVE')
    expect(mocks.emit).toHaveBeenCalledWith('go_to_page', { page: 'business', params: { business_slug: 'burger' } })
  })
})

describe('coupon: without a cart there is only "Copy"', () => {
  it('no cart section, no Apply / Replace / Remove anywhere', async () => {
    const view = await show()
    fireEvent.click(coupon(view, 'Five Off'))
    expect(view.container.querySelector('[data-doc-section="promotion-cart"]')).toBeNull()
    expect(view.queryByRole('button', { name: /Apply|Replace|Remove/ })).toBeNull()
    expect(view.getAllByRole('button', { name: /Copy code/ }).length).toBeGreaterThan(0)
  })
})

describe('coupon: 0, 1 and many offers; loading and error', () => {
  it('none: the empty state with its way out and no tools', async () => {
    const view = await show([])
    expect(view.getByRole('heading', { name: 'No promotions available right now' })).toBeInTheDocument()
    fireEvent.click(view.getByRole('button', { name: 'Browse stores' }))
    expect(mocks.emit).toHaveBeenCalledWith('go_to_page', { page: 'search' })
    expect(view.queryByRole('group', { name: 'Filter offers' })).toBeNull()
  })

  it('one: a list of one, no section headings', async () => {
    const view = await show([FIVE_OFF])
    expect(names(view)).toHaveLength(1)
    expect(view.queryByRole('heading', { name: 'More offers' })).toBeNull()
  })

  it('many', async () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ ...SUMMER, id: 200 + i, name: `Offer ${i + 1}`, coupon: `C${i + 1}`, end: null }))
    const view = await show(many)
    expect(names(view)).toHaveLength(12)
    expect(chip(view, 'With code')).toHaveTextContent('With code (12)')
  })

  it('loading has the final shape; the error has its own words and "Retry"', async () => {
    mocks.offersState = { loading: true, error: null, offers: [] }
    const loading = renderWithProviders(<Promotions />, { theme: themeWithValues() })
    expect(await loading.findAllByTestId('skeleton')).not.toHaveLength(0)
    loading.unmount()
    mocks.offersState = { loading: false, error: 'boom', offers: [] }
    const view = renderWithProviders(<Promotions />, { theme: themeWithValues() })
    expect(await view.findByRole('heading', { name: "We couldn't load the offers" })).toBeInTheDocument()
    fireEvent.click(view.getByRole('button', { name: 'Retry' }))
    expect(mocks.loadOffers).toHaveBeenCalledOnce()
  })
})

describe('coupon: what the theme hides stays hidden', () => {
  it('the search section, and the stores and the end of each offer', async () => {
    const theme = themeWithValues((values) => {
      values.pages.promotions = { footer: null, sections: [{ key: 'search', visible: false }] }
      values.visibility['promotions.offer.expires'] = false
      values.visibility['promotions.offer.apply_for'] = false
      values.visibility['promotions.offer.description'] = false
      values.visibility['promotions.offer.image'] = false
      return values
    })
    const view = await show(OFFERS, theme)
    expect(view.queryByPlaceholderText('Search by offer or store')).toBeNull()
    const summer = coupon(view, 'Summer Deal')
    expect(within(summer).queryByText(/Ends/)).toBeNull()
    expect(within(summer).queryByText('Cafe Central and Pizza Hut')).toBeNull()
    const panel = view.container.querySelector('#promotion-panel')
    expect(within(panel).queryByText('Thirty percent off your order')).toBeNull()
    expect(panel.querySelector('[style*="summer.png"]')).toBeNull()
    expect(within(panel).queryByText(/Valid until/)).toBeNull()
    // the chips stay: they filter, they are not the search
    expect(chip(view, 'All')).toBeInTheDocument()
  })
})
