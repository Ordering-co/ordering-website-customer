import React from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { useEvent } from '~components/contexts/EventContext'
import { whenLoaded } from '../../AddressList/__tests__/loadableNow'
import { CONFIGS, FOR_TERM, mockApi, renderSearch } from './searchHarness'

// the search page, design `classic` (each store once with the dishes that matched under it). Real controllers
// of the submodule, API provider, session and configuration; the network is simulated.

vi.unmock('~components/contexts/ApiContext')
vi.unmock('~components/contexts/SessionContext')
vi.mock('~components/contexts/ConfigContext', async (importOriginal) => await importOriginal())
vi.mock('@loadable/component', async () => ({ default: (await import('../../AddressList/__tests__/loadableNow')).loadableNow }))
beforeAll(() => whenLoaded())

const width = vi.hoisted(() => ({ current: 390 }))
const order = vi.hoisted(() => ({ current: null }))
vi.mock('~ui/hooks/useWindowSize', () => ({ useWindowSize: () => ({ width: width.current, height: 800 }) }))
vi.mock('~components/contexts/OrderContext', () => ({
  OrderContext: { Provider: ({ children }) => children },
  useOrder: () => [order.current, { refreshOrderOptions: vi.fn() }]
}))
vi.mock('~ui/src/components/Locations', () => ({ Locations: ({ businessList }) => <div data-testid='locations' data-count={businessList.length} /> }))
vi.mock('~ui/src/components/HighestRated', () => ({ HighestRated: ({ isFeatured, title, description }) => <div data-testid={isFeatured ? 'featured' : 'highest'}>{title}{description}</div> }))
vi.mock('~ui/src/components/MyOrders', () => ({ MyOrders: () => <div data-testid='previous-orders' /> }))
vi.mock('~ui/src/components/PageBanner', () => ({ PageBanner: () => <div data-testid='page-banner' /> }))
vi.mock('~ui/src/components/OrderProgress', () => ({ OrderProgress: () => <div data-testid='order-progress' /> }))
vi.mock('~ui/src/components/OrderContextUI', () => ({ OrderContextUI: () => <div data-testid='order-context' /> }))

if (!window.PointerEvent) window.PointerEvent = class PointerEvent extends MouseEvent {}

const here = { lat: 40.7, lng: -74 }
beforeEach(() => {
  width.current = 390
  order.current = { loading: false, options: { type: 1, address: { location: here }, moment: null }, carts: {} }
  window.localStorage.clear()
})
afterEach(() => {
  vi.restoreAllMocks()
})

const classic = (options = {}) => renderSearch({ template: 'classic', ...options })
const asked = (api) => api.searches.map((url) => new URL(url).searchParams)
// the page's field only opens the search screen : what is typed goes in the screen's own box
const field = () => screen.getByRole('textbox')
const openScreen = () => {
  fireEvent.click(field())
  return screen.findByRole('searchbox')
}
const type = async (value) => {
  const box = screen.queryByRole('searchbox') || await openScreen()
  fireEvent.change(box, { target: { value } })
  return box
}
const submitScreen = (box) => fireEvent.submit(box.closest('form'))
// a row of the screen by its text (the marked word splits its accessible name)
const rowOf = (group, text) => within(screen.getByRole('region', { name: group })).getAllByRole('button').find((button) => button.textContent.includes(text))
const sections = (values, order) => ({ pages: { business_search: { footer: null, sections: order.map((key) => ({ key, visible: values.includes(key) })) } } })
const ALL = ['order_progress', 'search', 'filters', 'promo_banners', 'highest_rated', 'featured', 'previous_orders', 'results', 'products']

describe('classic: each store once, with its dishes under it', () => {
  it('a term shows every store once and, under it, the dishes whose name has the word, with the word marked', async () => {
    mockApi()
    classic({ props: { defaultTerm: 'pizza' } })
    const dono = await screen.findByRole('link', { name: "Dono's Pies" })
    // one link to the store, not two blocks of it (what main did)
    expect(screen.getAllByRole('link', { name: "Dono's Pies" })).toHaveLength(1)
    const block = dono.closest('section')
    const dishes = within(block).getByRole('group', { name: "Dishes in Dono's Pies" })
    expect(within(dishes).getAllByRole('link').map((link) => link.textContent)).toEqual(['Blazed BBQ Pizza', 'Margherita Pizza', 'Pizza Salad Bowl'])
    // the word is marked, "Garlic Bread" is not a dish of this search
    expect(dishes.querySelectorAll('mark')).toHaveLength(3)
    expect(screen.queryByText('Garlic Bread')).toBeNull()
    // a dish says its price (the offer's, and the regular one struck)
    expect(within(dishes).getByText('$9.5')).toBeInTheDocument()
    expect(within(dishes).getByText('$11')).toBeInTheDocument()
    // four dishes match: three to see and the way to the rest
    fireEvent.click(within(block).getByRole('button', { name: 'See all 4 in the store' }))
    expect(screen.getByTestId('where')).toBeInTheDocument()
  })

  it('what a store has not is not painted: no "0 min", no "$0", no distance of 353', async () => {
    mockApi()
    classic({ props: { defaultTerm: 'pizza' } })
    const wrap = (await screen.findByRole('link', { name: 'Wrap House' })).closest('article')
    expect(wrap.textContent).not.toMatch(/0 min|\$ ?0|353/)
    const dono = screen.getByRole('link', { name: "Dono's Pies" }).closest('article')
    expect(within(dono).getByText('30 min')).toBeInTheDocument()
    expect(within(dono).getByText('Free delivery')).toBeInTheDocument()
    expect(within(dono).getByText('2.1 mi')).toBeInTheDocument()
  })

  it('a closed store goes after the open ones, under its own title, and offers to schedule', async () => {
    mockApi()
    classic({ props: { defaultTerm: 'pizza' } })
    const closed = await screen.findByRole('heading', { name: 'Closed now · 1' })
    const open = screen.getByRole('link', { name: 'Wrap House' })
    expect(open.compareDocumentPosition(closed) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Closed Pizzeria' })).toBeInTheDocument()
  })

  it('a store that matched by its name and has no such dish shows three of its menu, said so', async () => {
    mockApi()
    classic({ props: { defaultTerm: 'subway' } })
    const block = (await screen.findByRole('link', { name: 'Subway' })).closest('section')
    expect(within(block).getByText('From the menu')).toBeInTheDocument()
    expect(within(block).getAllByRole('link').map((link) => link.textContent).filter((text) => text !== 'Subway')).toEqual(['Italian BMT', 'Veggie Delite', 'Meatball Marinara'])
  })

  it('a dish opens its store at that dish (the site\'s product address)', async () => {
    mockApi()
    classic({ props: { defaultTerm: 'pizza' } })
    fireEvent.click(await screen.findByRole('link', { name: 'Blazed BBQ Pizza' }))
    const [events] = useEvent()
    expect(events.emit).toHaveBeenCalledWith('go_to_page', { page: 'product', params: { business_slug: 'donos' }, search: '?category=57&product=590' })
  })
})

describe('classic: the field', () => {
  it('opens the search screen, which suggests from the first letter with what is loaded and asks the API only when it searches', async () => {
    const api = mockApi()
    classic()
    await screen.findByRole('link', { name: "Dono's Pies" })
    const before = api.searches.length
    await type('p')
    const stores = screen.getByRole('region', { name: 'Stores' })
    expect(rowOf('Stores', "Dono's Pies")).toBeTruthy()
    expect(rowOf('Types', 'Pizza')).toBeTruthy()
    expect(within(stores).getAllByText('P', { selector: 'mark' }).length).toBeGreaterThan(0)
    // typing asks nothing: the term goes to the API when the customer searches
    const box = await type('piz')
    await new Promise((resolve) => setTimeout(resolve, 450))
    expect(api.searches).toHaveLength(before)
    expect(screen.getByRole('button', { name: 'Search “piz”' })).toBeInTheDocument()
    submitScreen(box)
    await waitFor(() => expect(asked(api).at(-1).get('term')).toBe('piz'))
    await waitFor(() => expect(screen.queryByRole('searchbox')).toBeNull())
    expect(field()).toHaveValue('piz')
    expect(JSON.parse(window.localStorage.getItem('ordering_recent_searches'))).toEqual(['piz'])
  })

  it('a store suggestion opens its page, a dish searches its name and a type applies the type', async () => {
    const api = mockApi({ searchFor: { ...FOR_TERM, 'blazed bbq pizza': FOR_TERM.pizza } })
    const { props } = classic({ props: { defaultTerm: 'pizza' } })
    await screen.findByRole('group', { name: "Dishes in Dono's Pies" })
    await type('dono')
    fireEvent.click(rowOf('Stores', "Dono's Pies"))
    expect(props.onBusinessClick).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }))
    await waitFor(() => expect(screen.queryByRole('searchbox')).toBeNull())
    await type('blazed')
    fireEvent.click(rowOf('Dishes', 'Blazed BBQ Pizza'))
    await waitFor(() => expect(asked(api).at(-1).get('term')).toBe('blazed bbq pizza'))
    await type('sand')
    fireEvent.click(rowOf('Types', 'Sandwich'))
    await waitFor(() => expect(asked(api).at(-1).get('business_types')).toBe('[2]'))
    expect(field()).toHaveValue('')
  })

  it('empty, the screen brings the last five searches of this browser (the original key), and one repeats itself', async () => {
    const api = mockApi()
    window.localStorage.setItem('ordering_recent_searches', JSON.stringify(['one', 'two', 'three', 'four', 'five', 'six']))
    classic()
    await screen.findByRole('link', { name: "Dono's Pies" })
    await openScreen()
    const group = screen.getByRole('region', { name: 'Recent searches' })
    expect(within(group).getAllByRole('button', { name: /^(one|two|three|four|five|six)$/ }).map((button) => button.textContent)).toEqual(['one', 'two', 'three', 'four', 'five'])
    // the popular types of the project, as chips
    expect(within(screen.getByRole('region', { name: 'Popular' })).getByRole('button', { name: 'Pizza' })).toBeInTheDocument()
    fireEvent.click(within(group).getByRole('button', { name: 'two' }))
    await waitFor(() => expect(asked(api).at(-1).get('term')).toBe('two'))
    expect(field()).toHaveValue('two')
    expect(JSON.parse(window.localStorage.getItem('ordering_recent_searches'))[0]).toBe('two')
  })

  it('the clear button empties the term and the results go back to the stores around', async () => {
    const api = mockApi()
    classic({ props: { defaultTerm: 'pizza' } })
    await screen.findByRole('group', { name: "Dishes in Dono's Pies" })
    fireEvent.click(screen.getByRole('button', { name: 'Remove search' }))
    expect(field()).toHaveValue('')
    await waitFor(() => expect(asked(api).at(-1).get('term')).toBeNull())
    await waitFor(() => expect(screen.queryByRole('group', { name: "Dishes in Dono's Pies" })).toBeNull())
    expect(await screen.findByRole('heading', { name: 'All stores' })).toBeInTheDocument()
  })
})

describe('classic: filters that say their value', () => {
  it('Price opens a sheet; the chip then says "Price: $$", has its own remove and the API gets the level', async () => {
    const api = mockApi()
    classic({ props: { defaultTerm: 'pizza' } })
    await screen.findByRole('link', { name: "Dono's Pies" })
    fireEvent.click(screen.getByRole('button', { name: 'Price' }))
    const sheet = await screen.findByRole('dialog')
    fireEvent.click(within(sheet).getByRole('button', { name: '$$' }))
    expect(screen.getByRole('button', { name: 'Price: $$', hidden: true })).toBeInTheDocument()
    await waitFor(() => expect(asked(api).at(-1).get('price_level')).toBe('2'))
    fireEvent.click(within(sheet).getByRole('button', { name: /^See / }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    fireEvent.click(screen.getByRole('button', { name: 'Remove filter: Price' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Price' })).toBeInTheDocument())
  })

  it('Type says "Type: Pizza +1" with two and takes several (the sheet lists the project\'s types)', async () => {
    const api = mockApi()
    classic({ props: { defaultTerm: 'pizza' } })
    await screen.findByRole('link', { name: "Dono's Pies" })
    fireEvent.click(screen.getByRole('button', { name: 'Type' }))
    const sheet = await screen.findByRole('dialog')
    fireEvent.click(await within(sheet).findByText('Pizza'))
    fireEvent.click(within(sheet).getByText('Sandwich'))
    expect(await screen.findByRole('button', { name: 'Type: Pizza +1', hidden: true })).toBeInTheDocument()
    await waitFor(() => expect(asked(api).at(-1).get('business_types')).toBe('[1,2]'))
  })

  it('"Open now" and "Free delivery" filter at once, with no request; free delivery is for delivery', async () => {
    const api = mockApi()
    classic({ props: { defaultTerm: 'pizza' } })
    await screen.findByRole('link', { name: "Dono's Pies" })
    const requests = api.searches.length
    fireEvent.click(screen.getByRole('button', { name: 'Open now' }))
    expect(screen.queryByRole('link', { name: 'Closed Pizzeria' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Free delivery' }))
    expect(screen.queryByRole('link', { name: 'Wrap House' })).toBeNull()
    expect(screen.getByRole('link', { name: "Dono's Pies" })).toBeInTheDocument()
    expect(api.searches).toHaveLength(requests)
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(await screen.findByRole('link', { name: 'Wrap House' })).toBeInTheDocument()
  })

  it('a pickup has no free delivery', async () => {
    mockApi()
    order.current = { loading: false, options: { type: 2, address: { location: here } }, carts: {} }
    classic({ props: { defaultTerm: 'pizza' } })
    await screen.findByRole('link', { name: "Dono's Pies" })
    expect(screen.getByRole('button', { name: 'Open now' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Free delivery' })).toBeNull()
  })

  it('More filters holds brands and the maximums, counts what is on and the sheet says how many results', async () => {
    mockApi()
    classic({ props: { defaultTerm: 'pizza' } })
    await screen.findByRole('link', { name: "Dono's Pies" })
    fireEvent.click(screen.getByRole('button', { name: 'More filters' }))
    const sheet = await screen.findByRole('dialog')
    fireEvent.click(await within(sheet).findByText('Brand A'))
    expect(await screen.findByRole('button', { name: 'More filters (1)', hidden: true })).toBeInTheDocument()
    expect(within(sheet).getByText('Max delivery time')).toBeInTheDocument()
    expect(within(sheet).getByText('Max distance')).toBeInTheDocument()
    // three stores are loaded and a page is all there is: the number is true
    expect(within(sheet).getByRole('button', { name: /^See \d+ results$/ })).toBeInTheDocument()
  })

  it('a filter the site does not turn on is not there', async () => {
    mockApi()
    classic({ props: { defaultTerm: 'pizza' }, configs: { ...CONFIGS, filter_search_options: { value: 'price_range' } } })
    await screen.findByRole('link', { name: "Dono's Pies" })
    expect(screen.getByRole('button', { name: 'Price' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Type' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'More filters' })).toBeNull()
  })

  it('the order is a menu with the current one in the chip: the time goes to the API (it pages by it)', async () => {
    const api = mockApi()
    classic({ props: { defaultTerm: 'pizza' } })
    await screen.findByRole('link', { name: "Dono's Pies" })
    fireEvent.click(screen.getByRole('button', { name: 'Sort: Recommended' }))
    fireEvent.click(await screen.findByRole('radio', { name: 'Delivery time' }))
    expect(await screen.findByRole('button', { name: 'Sort: Delivery time' })).toBeInTheDocument()
    await waitFor(() => expect(asked(api).at(-1).get('orderBy')).toBe('delivery_time'))
  })

  it('the filters section of the theme hides the chips', async () => {
    mockApi()
    classic({ props: { defaultTerm: 'pizza' }, mutate: (values) => Object.assign(values, sections(['search', 'results', 'products'], ALL)) })
    await screen.findByRole('link', { name: "Dono's Pies" })
    expect(screen.queryByRole('group', { name: 'Filters' })).toBeNull()
  })
})

describe('classic: when there is nothing, or it fails', () => {
  it('says what was searched, never blames the address, and offers to clear the search and the filters', async () => {
    const api = mockApi()
    classic({ props: { defaultTerm: 'lasaña' } })
    expect(await screen.findByRole('heading', { name: 'We couldn’t find “lasaña”' })).toBeInTheDocument()
    expect(screen.queryByText(/address/i)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Open now' }))
    expect(screen.getAllByRole('button', { name: 'Clear filters' }).length).toBeGreaterThan(0)
    // the way on: the types people look for
    expect(await screen.findByRole('button', { name: 'Pizza' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }))
    await waitFor(() => expect(asked(api).at(-1).get('term')).toBeNull())
    expect(await screen.findByRole('heading', { name: 'All stores' })).toBeInTheDocument()
  })

  it('a failed search says it plainly, with Retry in place and none of the network\'s words', async () => {
    mockApi({ failSearch: true })
    classic({ props: { defaultTerm: 'pizza' } })
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('We couldn’t load the results')
    expect(alert.textContent).not.toMatch(/socket|10\.0|443/)
    mockApi()
    fireEvent.click(within(alert).getByRole('button', { name: 'Retry' }))
    expect(await screen.findByRole('link', { name: "Dono's Pies" })).toBeInTheDocument()
  })

  it('while the first answer comes, the page shows a loading state in the final layout', async () => {
    global.fetch = vi.fn(() => new Promise(() => {}))
    classic({ props: { defaultTerm: 'pizza' } })
    expect(await screen.findByRole('status', { name: '' })).toBeInTheDocument()
    expect(document.querySelector('[aria-busy="true"]')).not.toBeNull()
    expect(field()).toBeInTheDocument()
  })

  it('a long page asks for the next one with a button, and says how many it shows', async () => {
    const api = mockApi({ hasMore: true })
    classic({ props: { defaultTerm: 'pizza' } })
    await screen.findByRole('link', { name: "Dono's Pies" })
    expect(screen.getByText('Showing 3 of 8')).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: 'Show more stores' }))
    await waitFor(() => expect(asked(api).at(-1).get('page')).toBe('2'))
  })
})

describe('classic: list and map', () => {
  it('one control with both words; Map puts view=map in the link, and the page paints the stores on the map', async () => {
    mockApi()
    const view = classic({ props: { defaultTerm: 'pizza' } })
    await screen.findByRole('link', { name: "Dono's Pies" })
    fireEvent.click(screen.getByRole('radio', { name: 'Map' }))
    expect(screen.getByTestId('where')).toHaveTextContent('view=map')
    view.unmount()
    mockApi()
    classic({ props: { defaultTerm: 'pizza', isShowMap: true } })
    expect(await screen.findByTestId('locations')).toHaveAttribute('data-count', '3')
    expect(screen.getByRole('radio', { name: 'Map' })).toBeChecked()
  })

  it('on a wide screen the list and the map are side by side', async () => {
    mockApi()
    width.current = 1440
    classic({ props: { defaultTerm: 'pizza', isShowMap: true } })
    expect(await screen.findByTestId('locations')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: "Dono's Pies" })).toBeInTheDocument()
  })
})

describe('classic: before typing, the sections of the theme', () => {
  const onTheme = (...keys) => ({ mutate: (values) => Object.assign(values, sections(keys, ALL)) })

  it('the carousels, banners and previous orders show before anything is typed, in the theme\'s order', async () => {
    mockApi()
    classic({ ...onTheme('order_progress', 'filters', 'promo_banners', 'highest_rated', 'featured', 'previous_orders', 'results', 'products'), session: { auth: true, token: 't', user: { id: 1 } } })
    await screen.findByRole('link', { name: "Dono's Pies" })
    const ids = ['page-banner', 'highest', 'featured', 'previous-orders']
    ids.forEach((id) => expect(screen.getByTestId(id)).toBeInTheDocument())
    ids.slice(1).forEach((id, index) => expect(screen.getByTestId(ids[index]).compareDocumentPosition(screen.getByTestId(id)) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy())
    // the sponsored one says so
    expect(screen.getByTestId('featured')).toHaveTextContent('Sponsored')
    expect(screen.getByTestId('order-progress')).toBeInTheDocument()
  })

  it('once a letter is typed, a filter is on, the map shows or it is a franchise, they are gone and the results start at the top', async () => {
    mockApi()
    const view = classic(onTheme('filters', 'promo_banners', 'highest_rated', 'featured', 'results', 'products'))
    await screen.findByRole('link', { name: "Dono's Pies" })
    expect(screen.getByTestId('highest')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Open now' }))
    expect(screen.queryByTestId('highest')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Open now' }))
    expect(screen.getByTestId('highest')).toBeInTheDocument()
    submitScreen(await type('p'))
    await waitFor(() => expect(screen.queryByTestId('highest')).toBeNull())
    expect(screen.queryByTestId('page-banner')).toBeNull()
    view.unmount()
    mockApi()
    classic({ ...onTheme('filters', 'promo_banners', 'highest_rated', 'featured', 'results', 'products'), props: { franchiseId: 'franchise' } })
    await screen.findByRole('link', { name: "Dono's Pies" })
    expect(screen.queryByTestId('highest')).toBeNull()
    expect(screen.getByTestId('page-banner')).toBeInTheDocument()
  })

  it('the products section of the theme off: no dishes under the stores', async () => {
    mockApi()
    classic({ props: { defaultTerm: 'pizza' }, ...onTheme('order_progress', 'filters', 'results') })
    await screen.findByRole('link', { name: "Dono's Pies" })
    expect(screen.queryByRole('group', { name: "Dishes in Dono's Pies" })).toBeNull()
  })
})

describe('classic: without an address', () => {
  it('asks where the order goes, in the page, keeping the term (no redirect)', async () => {
    mockApi()
    classic({ props: { defaultTerm: 'pizza', noAddress: true } })
    expect(await screen.findByRole('heading', { name: 'Where do you get your order?' })).toBeInTheDocument()
    expect(screen.getByText('We kept your search:')).toBeInTheDocument()
    expect(screen.getByText('“pizza”')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Use my current location' })).toBeInTheDocument()
    expect(screen.getByTestId('where')).toHaveTextContent('/business_search')
  })

  it('a pickup asks where it is picked up from', async () => {
    mockApi()
    order.current = { loading: false, options: { type: 2 }, carts: {} }
    classic({ props: { noAddress: true } })
    expect(await screen.findByRole('heading', { name: 'Where are you picking up from?' })).toBeInTheDocument()
  })
})
