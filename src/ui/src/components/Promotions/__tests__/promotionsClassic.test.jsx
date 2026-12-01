import React, { useState } from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { cssFor, themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { cssShadow } from '../../../../../utils/themeCss'
import { componentVars } from '~ui/src/design-system/lib/componentVars'
import { whenLoaded } from '../../AddressList/__tests__/loadableNow'
import { openSearchScreen, searchOnScreen } from '../../../../../__tests__/helpers/searchScreen'
import { Promotions } from '../index'
import { FIVE_OFF, NOW, OFFERS, SUMMER } from './helpers/promotionsFixtures'

// "Offer cards" (`classic`): the list of cards of today, refined . The controller is replaced by a stand-in that
// keeps the search the way the real one does; the design, its chunk and the pieces are the real ones.

const mocks = vi.hoisted(() => ({
  offersState: { loading: false, error: null, offers: [] },
  emit: vi.fn(),
  loadOffers: vi.fn()
}))

vi.mock('@loadable/component', async () => ({ default: (await import('../../AddressList/__tests__/loadableNow')).loadableNow }))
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

const classic = (mutate = (values) => values) => themeWithValues((values) => {
  values.components.promotions = { ...values.components.promotions, base: { ...values.components.promotions?.base, template: 'classic' } }
  return mutate(values)
})

const show = async (offers = OFFERS, theme = classic(), props = {}) => {
  mocks.offersState = { loading: false, error: null, offers }
  const view = renderWithProviders(<Promotions {...props} />, { theme })
  await view.findByRole('heading', { level: 1, name: 'Offers' })
  if (offers.length) await view.findAllByRole('article', {}, { timeout: 15000 })
  return view
}
const cardOf = (view, name) => view.getByRole('article', { name })

const clipboard = { writeText: vi.fn() }

// the design loads on demand (React.lazy): under load its first import can outlast the 1 s of `findBy`, so it is loaded
// before the tests and each one finds it ready
beforeAll(async () => { await Promise.all([whenLoaded(), import('../layouts/ClassicPromotions')]) }, 60000)

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  clipboard.writeText = vi.fn().mockResolvedValue(undefined)
  Object.defineProperty(navigator, 'clipboard', { value: clipboard, configurable: true })
  mocks.emit.mockClear()
  mocks.loadOffers.mockClear()
})

afterEach(() => {
  vi.useRealTimers()
  Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true })
  delete document.execCommand
})

describe('classic: the card says what the offer is worth first, and only what is true', () => {
  it('value, name, conditions, stores and when it ends', async () => {
    const view = await show()
    const card = cardOf(view, 'Summer Deal')
    const headings = within(card).getAllByText(/./).map((node) => node.textContent)
    expect(headings.indexOf('30%')).toBeLessThan(headings.indexOf('Summer Deal'))
    expect(within(card).getByRole('heading', { level: 2, name: 'Summer Deal' })).toBeInTheDocument()
    expect(within(card).getByText('Applies to: Subtotal · Minimum order: $20 · Max discount allowed: $10')).toBeInTheDocument()
    expect(within(card).getByText('Cafe Central and Pizza Hut')).toBeInTheDocument()
    expect(within(card).getByText('Ends in 3 days')).toBeInTheDocument()
    expect(within(card).getByText('SUMMER')).toBeInTheDocument()
  })

  it('"$5.00 off", "Free delivery", and a pile of three logos with "and N more stores"', async () => {
    const view = await show()
    expect(within(cardOf(view, 'Free Delivery')).getByText('Free delivery')).toBeInTheDocument()
    expect(within(cardOf(view, 'Free Delivery')).getByText('Applied automatically at checkout')).toBeInTheDocument()
    const five = cardOf(view, 'Five Off')
    expect(within(five).getByText('$5')).toBeInTheDocument()
    expect(within(five).getByText('Pizza Hut and 2 more stores')).toBeInTheDocument()
    expect(five.querySelectorAll('[data-slot="avatar"]')).toHaveLength(3)
  })

  it('never says "or while stocks last", and an offer with no end date has no end line', async () => {
    const view = await show()
    expect(view.container.textContent).not.toMatch(/stock/i)
    expect(within(cardOf(view, 'Five Off')).queryByText(/Ends|Until/)).toBeNull()
  })

  it('the card is not a control: only its buttons are', async () => {
    const view = await show()
    const card = cardOf(view, 'Summer Deal')
    expect(card).not.toHaveAttribute('tabindex')
    expect(card).not.toHaveAttribute('role')
    expect(within(card).getAllByRole('button').map((button) => button.textContent)).toEqual(['Copy', 'View details'])
  })
})

describe('classic: Copy', () => {
  it('puts the code on the clipboard, says "Copied" and says it to a screen reader', async () => {
    const view = await show()
    const button = within(cardOf(view, 'Summer Deal')).getByRole('button', { name: 'Copy code SUMMER' })
    await act(async () => { fireEvent.click(button) })
    expect(clipboard.writeText).toHaveBeenCalledWith('SUMMER')
    expect(within(cardOf(view, 'Summer Deal')).getByRole('button', { name: 'Code SUMMER copied' })).toHaveTextContent('Copied')
    expect(view.getAllByRole('status').map((node) => node.textContent)).toContain('Code SUMMER copied')
  })

  it('without the Clipboard API it selects and copies the old way', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true })
    document.execCommand = vi.fn(() => true)
    const view = await show()
    await act(async () => { fireEvent.click(within(cardOf(view, 'Summer Deal')).getByRole('button', { name: 'Copy code SUMMER' })) })
    expect(document.execCommand).toHaveBeenCalledWith('copy')
    expect(within(cardOf(view, 'Summer Deal')).getByRole('button', { name: 'Code SUMMER copied' })).toBeInTheDocument()
    expect(document.querySelector('textarea')).toBeNull()
  })

  it('when the browser refuses both, it does not claim the code is copied', async () => {
    clipboard.writeText = vi.fn().mockRejectedValue(new Error('denied'))
    document.execCommand = vi.fn(() => false)
    const view = await show()
    await act(async () => { fireEvent.click(within(cardOf(view, 'Summer Deal')).getByRole('button', { name: 'Copy code SUMMER' })) })
    expect(within(cardOf(view, 'Summer Deal')).getByRole('button', { name: 'Copy code SUMMER' })).toHaveTextContent("Couldn't copy")
    expect(view.getAllByRole('status').map((node) => node.textContent).join(' ')).toContain("Couldn't copy. Select the code and copy it by hand.")
    expect(view.container.textContent).not.toContain('Copied')
  })
})

describe('classic: the detail', () => {
  const open = async (view, name = 'Summer Deal') => {
    fireEvent.click(within(cardOf(view, name)).getByRole('button', { name: `View details of ${name}` }))
    return view.findByRole('dialog', { name })
  }

  it('its name is the dialog\'s title; the conditions are a list; the stores have "Order here"', async () => {
    const view = await show()
    const dialog = await open(view)
    expect(dialog).toHaveAttribute('data-doc-section', 'promotion-details-dialog')
    expect(within(dialog).getByText('Thirty percent off your order')).toBeInTheDocument()
    const conditions = within(dialog).getAllByRole('list').find((list) => list.textContent.includes('Applies to'))
    expect(within(conditions).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Applies to: Subtotal',
      'Minimum order: $20',
      'Max discount allowed: $10',
      '1 use per customer'
    ])
    expect(within(dialog).getByText(`Valid until ${SUMMER.end}`)).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Order here at Cafe Central' })).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Order here at Pizza Hut' })).toBeInTheDocument()
  })

  it('"Order here" copies the code and goes to that store', async () => {
    const view = await show()
    const dialog = await open(view)
    await act(async () => { fireEvent.click(within(dialog).getByRole('button', { name: 'Order here at Pizza Hut' })) })
    expect(clipboard.writeText).toHaveBeenCalledWith('SUMMER')
    expect(mocks.emit).toHaveBeenCalledWith('go_to_page', { page: 'business', params: { business_slug: 'pizza' } })
  })

  it('an offer with no code only goes to the store, and Esc closes the dialog', async () => {
    const view = await show()
    const dialog = await open(view, 'Free Delivery')
    expect(within(dialog).getByText('Applied automatically at checkout when your order meets the conditions.')).toBeInTheDocument()
    await act(async () => { fireEvent.click(within(dialog).getByRole('button', { name: 'Order here at Cafe Central' })) })
    expect(clipboard.writeText).not.toHaveBeenCalled()
    expect(mocks.emit).toHaveBeenCalledWith('go_to_page', { page: 'business', params: { business_slug: 'cafe' } })
    fireEvent.keyDown(dialog, { key: 'Escape' })
    await waitFor(() => expect(view.queryByRole('dialog')).toBeNull())
  })
})

describe('classic: search by offer and by store', () => {
  // the field opens the search screen: typing narrows nothing until Enter
  const type = (view, value, placeholder = 'Search by offer or store') => searchOnScreen(view.getByPlaceholderText(placeholder), value)

  it('finds an offer by the name of one of its stores', async () => {
    const view = await show()
    await type(view, 'burger')
    await waitFor(() => expect(view.getAllByRole('article')).toHaveLength(1))
    expect(cardOf(view, 'Five Off')).toBeInTheDocument()
    expect(view.getByText('1 offer')).toBeInTheDocument()
    await type(view, 'free')
    await waitFor(() => expect(view.getAllByRole('article')).toHaveLength(1))
    expect(cardOf(view, 'Free Delivery')).toBeInTheDocument()
  })

  it('the screen suggests the offers and stores that match and counts the offers it would show; the X takes the search away', async () => {
    const view = await show()
    const input = await openSearchScreen(view.getByPlaceholderText('Search by offer or store'))
    fireEvent.change(input, { target: { value: 'burger' } })
    expect(view.getByRole('heading', { name: 'Stores' })).toBeInTheDocument()
    expect(view.getByRole('button', { name: /See results \(1\)/ })).toBeInTheDocument()
    // nothing narrows until it is sent (the page is behind the screen: hidden to the roles)
    expect(view.getAllByRole('article', { hidden: true })).toHaveLength(3)
    fireEvent.submit(input.closest('form'))
    await waitFor(() => expect(view.getAllByRole('article')).toHaveLength(1))
    fireEvent.click(view.getByRole('button', { name: 'Remove search' }))
    await waitFor(() => expect(view.getAllByRole('article')).toHaveLength(3))
  })

  it('nothing matches: it says so, names the way out and "Clear search" brings them back', async () => {
    const view = await show()
    await type(view, 'zzz')
    expect(await view.findByRole('heading', { name: 'No promotions match your search' })).toBeInTheDocument()
    expect(view.getByText('Try another offer or store name.')).toBeInTheDocument()
    fireEvent.click(view.getByRole('button', { name: 'Clear search' }))
    await waitFor(() => expect(view.getAllByRole('article')).toHaveLength(3))
    expect(view.getByPlaceholderText('Search by offer or store')).toHaveValue('')
  })

  it('a page of one store searches only the offers\' names and has no stores', async () => {
    const view = await show(OFFERS, classic(), { businessSlug: 'cafe' })
    expect(view.getByPlaceholderText('Search promotion')).toBeInTheDocument()
    expect(view.container.querySelector('[data-doc-section="promotion-stores"]')).toBeNull()
    await type(view, 'burger', 'Search promotion')
    expect(await view.findByRole('heading', { name: 'No promotions match your search' })).toBeInTheDocument()
    expect(view.getByText('Try another offer name.')).toBeInTheDocument()
    fireEvent.click(view.getByRole('button', { name: 'Clear search' }))
    await waitFor(() => expect(view.getAllByRole('article')).toHaveLength(3))
    fireEvent.click(within(cardOf(view, 'Summer Deal')).getByRole('button', { name: 'View details of Summer Deal' }))
    const dialog = await view.findByRole('dialog')
    expect(within(dialog).queryByRole('button', { name: /Order here/ })).toBeNull()
  })

  it('the search is a section of the page: the theme can hide it', async () => {
    const view = await show(OFFERS, classic((values) => {
      values.pages.promotions = { footer: null, sections: [{ key: 'search', visible: false }] }
      return values
    }))
    expect(view.queryByPlaceholderText('Search by offer or store')).toBeNull()
    expect(view.getAllByRole('article')).toHaveLength(3)
  })
})

describe('classic: 0, 1 and many offers; loading and error', () => {
  it('none: a way out to the stores', async () => {
    const view = await show([])
    expect(view.getByRole('heading', { name: 'No promotions available right now' })).toBeInTheDocument()
    fireEvent.click(view.getByRole('button', { name: 'Browse stores' }))
    expect(mocks.emit).toHaveBeenCalledWith('go_to_page', { page: 'search' })
    expect(view.queryByPlaceholderText('Search by offer or store')).toBeNull()
  })

  it('one', async () => {
    const view = await show([FIVE_OFF])
    expect(view.getAllByRole('article')).toHaveLength(1)
    expect(view.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Five Off'])
  })

  it('many: one h2 each', async () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ ...FIVE_OFF, id: 100 + i, name: `Offer ${i + 1}`, coupon: `CODE${i + 1}` }))
    const view = await show(many)
    expect(view.getAllByRole('article')).toHaveLength(12)
    expect(view.getAllByRole('heading', { level: 2 })).toHaveLength(12)
  })

  it('loading: the list\'s skeleton, no offers', async () => {
    mocks.offersState = { loading: true, error: null, offers: [] }
    const view = renderWithProviders(<Promotions />, { theme: classic() })
    expect(await view.findAllByTestId('skeleton')).not.toHaveLength(0)
    expect(view.container.querySelector('[data-doc-state="loading"]')).not.toBeNull()
    expect(view.queryAllByRole('article')).toHaveLength(0)
  })

  it('error: its own words, what the server said and "Retry" in place', async () => {
    mocks.offersState = { loading: false, error: ['Server Error, please wait'], offers: [] }
    const view = renderWithProviders(<Promotions />, { theme: classic() })
    expect(await view.findByRole('heading', { name: "We couldn't load the offers" })).toBeInTheDocument()
    // what the server said stays under it
    expect(view.getByText('Server Error, please wait')).toBeInTheDocument()
    fireEvent.click(view.getByRole('button', { name: 'Retry' }))
    expect(mocks.loadOffers).toHaveBeenCalledOnce()
  })
})

describe('classic: what the theme hides stays hidden (visibility promotions.offer.*)', () => {
  const hide = (...keys) => classic((values) => {
    keys.forEach((key) => { values.visibility[`promotions.offer.${key}`] = false })
    return values
  })

  it('by default the image, the description, the end and the stores show', async () => {
    const view = await show()
    const card = cardOf(view, 'Summer Deal')
    expect(card.querySelector('[style*="summer.png"]')).not.toBeNull()
    expect(within(card).getByText('Ends in 3 days')).toBeInTheDocument()
    expect(within(card).getByText('Cafe Central and Pizza Hut')).toBeInTheDocument()
    fireEvent.click(within(card).getByRole('button', { name: 'View details of Summer Deal' }))
    const dialog = await view.findByRole('dialog')
    expect(within(dialog).getByText('Thirty percent off your order')).toBeInTheDocument()
    expect(dialog.querySelector('[style*="summer.png"]')).not.toBeNull()
  })

  it('image, expiry and stores are gone from the card, and the image, description and validity from the detail', async () => {
    const view = await show(OFFERS, hide('image', 'description', 'expires', 'apply_for'))
    const card = cardOf(view, 'Summer Deal')
    expect(card.querySelector('[style*="summer.png"]')).toBeNull()
    expect(within(card).queryByText(/Ends/)).toBeNull()
    expect(within(card).queryByText('Cafe Central and Pizza Hut')).toBeNull()
    fireEvent.click(within(card).getByRole('button', { name: 'View details of Summer Deal' }))
    const dialog = await view.findByRole('dialog')
    expect(within(dialog).queryByText('Thirty percent off your order')).toBeNull()
    expect(dialog.querySelector('[style*="summer.png"]')).toBeNull()
    expect(within(dialog).queryByText(/Valid until/)).toBeNull()
    // the offer itself stays: its code and conditions
    expect(within(dialog).getByText('Minimum order: $20')).toBeInTheDocument()
  })
})

describe('classic: the theme\'s own look', () => {
  it('the card is components.offer_card: its background, radius, padding and shadow, with no hover', async () => {
    const shadow = { x: 0, y: 3, blur: 7, spread: 1, color: '#123456', opacity: 0.3 }
    const theme = classic((values) => {
      values.components.offer_card.base = { ...values.components.offer_card.base, background: '#FAFAFA', radius: 7, padding: 28, shadow }
      return values
    })
    const view = await show(OFFERS, theme)
    const css = cssFor(cardOf(view, 'Summer Deal')).replace(/\s+/g, '')
    expect(css).toContain('background:#FAFAFA;')
    expect(css).toContain('border-radius:7px;')
    expect(css).toMatch(/@media\(min-width:576px\)\{[^}]*padding:28px;/)
    expect(css).toContain(`box-shadow:${cssShadow(shadow).replace(/\s+/g, '')}`)
    expect(css).toMatch(/:hover[^}]*transform:none/)
  })

  it('"View details" takes offer_card.slots.action, the Copy button stays an outline of the primary', async () => {
    const theme = classic((values) => {
      values.components.offer_card.slots.action = { ...values.components.offer_card.slots.action, color: 'secondary' }
      return values
    })
    const view = await show(OFFERS, theme)
    const card = cardOf(view, 'Summer Deal')
    const slot = theme.values.components.offer_card.slots.action
    const secondary = componentVars(theme, 'button', { size: slot.size ?? 'md', color: 'secondary', appearance: slot.appearance ?? 'solid' })['--ui-button-background']
    const details = within(card).getByRole('button', { name: 'View details of Summer Deal' })
    expect(details.style.getPropertyValue('--ui-button-background')).toBe(secondary)
    const outline = componentVars(theme, 'button', { size: 'sm', color: 'primary', appearance: 'outline' })
    expect(within(card).getByRole('button', { name: 'Copy code SUMMER' }).style.getPropertyValue('--ui-button-background')).toBe(outline['--ui-button-background'])
  })

  it('the name carries the theme\'s heading and offer_card\'s name color', async () => {
    const theme = classic((values) => {
      values.components.offer_card.base = { ...values.components.offer_card.base, name_color: '#202020' }
      return values
    })
    const view = await show(OFFERS, theme)
    expect(within(cardOf(view, 'Summer Deal')).getByRole('heading', { level: 2 })).toHaveStyle({ color: '#202020', fontSize: `${theme.values.tokens.typography.h4.size}px` })
  })
})
