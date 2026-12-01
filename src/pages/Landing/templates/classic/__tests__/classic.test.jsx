import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { cssFor, themeWithValues } from '../../../../../ui/src/styles/__tests__/themeTestUtils'
import { resetStoreLandingCache } from '../../../useStoreLanding'
import { resetFranchiseStoresCache } from '../../../useFranchiseStores'
import { business, franchiseFetch, landingFetch, products, reviews, urlsOf } from '../../../__tests__/landingFixtures'
import classic from '../index'
import { classicSectionSpace, classicTitleSize } from '../theme'

vi.mock('~components/contexts/ApiContext', async () => {
  const { api } = await import('../../../__tests__/landingFixtures')
  return { useApi: () => [api] }
})
const configState = vi.hoisted(() => ({ configs: {} }))
vi.mock('~components/contexts/ConfigContext', () => ({ useConfig: () => [configState] }))

const oneStore = () => themeWithValues((values) => {
  values.site = { ...values.site, experience: 'full_website', mode: 'single_store', business_slug: 'casa-lupita' }
  values.components.landing.base.template = 'classic'
})

// eight main dishes of one price each, so the page's lead is the first with a price at the median
const dish = (id, name, price) => ({ id, name, price, featured: true, images: `https://img.test/d${id}.jpg`, slug: `d${id}`, category_id: 1 })
const eight = [dish(1, 'Salt Corn', 4), dish(2, 'Fries', 5), dish(3, 'Birria', 15), dish(4, 'Tacos', 12), dish(5, 'Rice', 3), dish(6, 'Soup', 8), dish(7, 'Flan', 6), dish(8, 'Tea', 3)]

const Part = ({ name }) => {
  const Section = classic.single_store[name]
  return <Section />
}

describe('the classic design', () => {
  beforeEach(() => {
    resetStoreLandingCache()
    resetFranchiseStoresCache()
    global.fetch = landingFetch()
  })

  it('has the page\'s contract for both site types: the sections, the header, the footer and the order bar', () => {
    expect(Object.keys(classic.single_store).sort()).toEqual(['Footer', 'Header', 'OrderBar', 'about', 'app', 'faq', 'featured', 'gallery', 'hero', 'reviews', 'visit'])
    expect(Object.keys(classic.franchise).sort()).toEqual(['Footer', 'Header', 'OrderBar', 'about', 'app', 'faq', 'featured', 'gallery', 'hero', 'locations', 'reviews'])
  })

  it('the hero: the state, the name as the only h1, the description and the photo in a block of its own with no text over it', async () => {
    const { container } = renderWithProviders(<Part name='hero' />, { theme: oneStore() })
    expect(await screen.findByRole('heading', { level: 1, name: 'Casa Lupita' })).toBeInTheDocument()
    expect(container.querySelectorAll('h1')).toHaveLength(1)
    expect(screen.getByText('Street tacos and bold Mexican plates, made daily')).toBeInTheDocument()
    expect(screen.getByText(/^(Open now|Closed)$/)).toBeInTheDocument()
    const photo = container.querySelector('img[src="https://img.test/header.jpg"]')
    expect(photo).toHaveAttribute('alt', '')
    expect(photo.parentElement.textContent).toBe('')
    expect(photo.parentElement.contains(screen.getByRole('heading', { level: 1 }))).toBe(false)
    const links = within(container.querySelector('#landing-hero')).getAllByRole('link')
    expect(links.map((link) => link.textContent)).toEqual(['Order now', 'See the menu'])
    links.forEach((link) => expect(link).toHaveAttribute('href', '/order'))
    expect(container.querySelector('section')).toHaveAttribute('id', 'landing-hero')
  })

  it('a failed read of the store shows the message with a retry, under the site\'s name', async () => {
    global.fetch = landingFetch({ business: new Error('boom') })
    const theme = themeWithValues((values) => {
      values.site = { ...values.site, experience: 'full_website', mode: 'single_store', business_slug: 'casa-lupita', name: 'Lupita Group' }
    })
    renderWithProviders(<Part name='hero' />, { theme })
    const alert = await screen.findByRole('alert')
    expect(within(alert).getByText('We could not load this restaurant.')).toBeInTheDocument()
    expect(within(alert).getByRole('button', { name: 'Retry' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Lupita Group' })).toBeInTheDocument()
  })

  it('the services strip: the modes the store has, with their time, and today\'s hours', async () => {
    const { container } = renderWithProviders(<Part name='hero' />, { theme: oneStore() })
    const strip = await waitFor(() => {
      const found = container.querySelector('#landing-services')
      expect(found).not.toBeNull()
      expect(found).not.toHaveAttribute('aria-busy')
      return found
    })
    expect(strip).toHaveAttribute('aria-label', 'How you can enjoy us')
    expect(within(strip).getByText('Delivery')).toBeInTheDocument()
    expect(within(strip).getByText('About 30 min')).toBeInTheDocument()
    expect(within(strip).getByText('Pickup')).toBeInTheDocument()
    expect(within(strip).getByText('About 15 min')).toBeInTheDocument()
    expect(within(strip).queryByText('Eat in')).toBeNull()
    expect(within(strip).getByText('Today 07:00 – 21:00')).toBeInTheDocument()
  })

  it('a store without a schedule has no hours of today in the strip, and without an address the hours do not link to "Visit us"', async () => {
    global.fetch = landingFetch({ business: { ...business, schedule: null, open: undefined } })
    const { container } = renderWithProviders(<Part name='hero' />, { theme: oneStore() })
    const strip = await waitFor(() => {
      const found = container.querySelector('#landing-services')
      expect(found).not.toBeNull()
      expect(found).not.toHaveAttribute('aria-busy')
      return found
    })
    expect(within(strip).getByText('Delivery')).toBeInTheDocument()
    expect(strip).not.toHaveTextContent('Today')
    expect(within(strip).queryByRole('link')).toBeNull()
  })

  it('today\'s hours link to "Visit us" when it paints, and are plain text without an address', async () => {
    const { container, unmount } = renderWithProviders(<Part name='hero' />, { theme: oneStore() })
    const link = await waitFor(() => within(container.querySelector('#landing-services')).getByRole('link', { name: /Today/ }))
    expect(link).toHaveAttribute('href', '#landing-visit')
    unmount()

    resetStoreLandingCache()
    global.fetch = landingFetch({ business: { ...business, address: '' } })
    const bare = renderWithProviders(<Part name='hero' />, { theme: oneStore() })
    const strip = await waitFor(() => {
      const found = bare.container.querySelector('#landing-services')
      expect(found).not.toBeNull()
      expect(found).not.toHaveAttribute('aria-busy')
      return found
    })
    expect(strip).toHaveTextContent('Today 07:00 – 21:00')
    expect(within(strip).queryByRole('link')).toBeNull()
  })

  it('a header photo that does not load leaves no column: the block goes and the text keeps the page', async () => {
    const { container } = renderWithProviders(<Part name='hero' />, { theme: oneStore() })
    await screen.findByRole('heading', { level: 1, name: 'Casa Lupita' })
    fireEvent.error(container.querySelector('img[src="https://img.test/header.jpg"]'))
    expect(container.querySelector('img[src="https://img.test/header.jpg"]')).toBeNull()
    expect(screen.getByRole('heading', { level: 1, name: 'Casa Lupita' })).toBeInTheDocument()
  })

  it('the strip follows the visibility of the services section', async () => {
    const theme = themeWithValues((values) => {
      values.site = { ...values.site, experience: 'full_website', mode: 'single_store', business_slug: 'casa-lupita' }
      values.pages = { ...values.pages, landing: { sections: [{ key: 'services', visible: false }] } }
    })
    const { container } = renderWithProviders(<Part name='hero' />, { theme })
    await screen.findByRole('heading', { level: 1 })
    expect(container.querySelector('#landing-services')).toBeNull()
  })

  it('the featured dishes the page picks: the lead (price at or above the median) first and large, the others and a card to the whole menu', async () => {
    // none flagged by the store: the page picks them, and then the lead goes first
    global.fetch = landingFetch({ products: eight.map((product) => ({ ...product, featured: false })) })
    const { container } = renderWithProviders(<Part name='featured' />, { theme: oneStore() })
    expect(await screen.findByRole('heading', { level: 2, name: 'Featured dishes' })).toBeInTheDocument()
    const items = within(container.querySelector('ul')).getAllByRole('listitem')
    // eight dishes and the card of the menu
    expect(items).toHaveLength(9)
    // the first dish of the page ("Salt Corn", 4) is a side: the lead is the first at or above the median (Birria, 15)
    expect(within(items[0]).getByRole('heading', { level: 3 })).toHaveTextContent('Birria')
    expect(within(items[1]).getByRole('heading', { level: 3 })).toHaveTextContent('Salt Corn')
    const tile = within(items[8]).getByRole('link', { name: /See the full menu/ })
    expect(tile).toHaveAttribute('href', '/order')
    // the card counts the menu's dishes once it is read (the eight products are the menu)
    await waitFor(() => expect(tile).toHaveTextContent('See all 8 dishes'))
    expect(screen.getAllByRole('link', { name: /See the full menu/ })).toHaveLength(2)
  })

  it('the dishes the store flagged keep the store\'s order (no lead first); the ones the page picks put the lead first', async () => {
    global.fetch = landingFetch({ products: eight })
    const flagged = renderWithProviders(<Part name='featured' />, { theme: oneStore() })
    await screen.findByRole('heading', { level: 2, name: 'Featured dishes' })
    const names = (container) => within(container.querySelector('ul')).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)
    expect(names(flagged.container).slice(0, 3)).toEqual(['Salt Corn', 'Fries', 'Birria'])
    flagged.unmount()

    resetStoreLandingCache()
    global.fetch = landingFetch({ products: eight.map((product) => ({ ...product, featured: false })) })
    const picked = renderWithProviders(<Part name='featured' />, { theme: oneStore() })
    await screen.findByRole('heading', { level: 2, name: 'Featured dishes' })
    expect(names(picked.container)[0]).toBe('Birria')
  })

  it.each([1, 2, 3, 4, 5, 6, 7, 8])('%i featured dishes: every one is shown, and the card to the menu is the last cell', async (count) => {
    global.fetch = landingFetch({ products: eight.slice(0, count).map(({ category_id: withoutCategory, ...product }) => product) })
    const { container } = renderWithProviders(<Part name='featured' />, { theme: oneStore() })
    await screen.findByRole('heading', { level: 2, name: 'Featured dishes' })
    const items = within(container.querySelector('ul')).getAllByRole('listitem')
    expect(items).toHaveLength(count + 1)
    expect(within(container.querySelector('ul')).getAllByRole('heading', { level: 3 })).toHaveLength(count)
    // a menu with no category to count by: the card does not say a number
    expect(within(items[count]).getByRole('link', { name: /See the full menu/ })).toHaveTextContent('View menu')
  })

  it('without a featured dish of the store the page still has a window (the dishes it picks)', async () => {
    global.fetch = landingFetch({ products: products.map((product) => ({ ...product, featured: false })) })
    renderWithProviders(<Part name='featured' />, { theme: oneStore() })
    expect(await screen.findByRole('heading', { level: 2, name: 'Featured dishes' })).toBeInTheDocument()
  })

  it('the story is the about text only: with none there is no section', async () => {
    global.fetch = landingFetch({ business: { ...business, about: '' } })
    const { container } = renderWithProviders(<Part name='about' />, { theme: oneStore() })
    await waitFor(() => expect(container.querySelector('[aria-busy]')).toBeNull())
    expect(container).toBeEmptyDOMElement()
  })

  it('the story: its paragraphs under "Our story"', async () => {
    renderWithProviders(<Part name='about' />, { theme: oneStore() })
    expect(await screen.findByRole('heading', { level: 2, name: 'Our story' })).toBeInTheDocument()
    expect(screen.getByText('Handmade corn tortillas and slow-cooked birria.')).toBeInTheDocument()
    expect(screen.getByText('Casual and welcoming.')).toBeInTheDocument()
  })

  it('the photos: images only, one large when the count lets it, and no section without any', async () => {
    const files = (count) => Array.from({ length: count }, (_, index) => ({ id: index + 1, file: `https://img.test/g${index + 1}.jpg` }))
    global.fetch = landingFetch({ business: { ...business, gallery: files(7) } })
    const { container, unmount } = renderWithProviders(<Part name='gallery' />, { theme: oneStore() })
    expect(await screen.findByRole('heading', { level: 2, name: 'Photos' })).toBeInTheDocument()
    expect(container.querySelectorAll('li')).toHaveLength(7)
    expect(screen.getByAltText('Photo 1 of Casa Lupita')).toBeInTheDocument()
    unmount()

    resetStoreLandingCache()
    global.fetch = landingFetch({ business: { ...business, gallery: [] } })
    const empty = renderWithProviders(<Part name='gallery' />, { theme: oneStore() })
    await waitFor(() => expect(empty.container.querySelector('[aria-busy]')).toBeNull())
    expect(empty.container).toBeEmptyDOMElement()
  })

  // the API marks `site_hidden` the photos the owner hid or the model found are not food or the venue
  it.each([
    ['one photo left of one', 1, [], 1],
    ['3 of 5 hidden', 5, [1, 2, 4], 2],
    ['every photo hidden: no section', 3, [1, 2, 3], 0]
  ])('the photos hide what the API marks hidden and leave no gap: %s', async (_, count, hidden, shown) => {
    const gallery = Array.from({ length: count }, (__, index) => ({ id: index + 1, file: `https://img.test/g${index + 1}.jpg`, site_hidden: hidden.includes(index + 1) }))
    global.fetch = landingFetch({ business: { ...business, gallery } })
    const { container } = renderWithProviders(<Part name='gallery' />, { theme: oneStore() })
    if (shown === 0) {
      await waitFor(() => expect(container.querySelector('[aria-busy]')).toBeNull())
      expect(container).toBeEmptyDOMElement()
      return
    }
    expect(await screen.findByRole('heading', { level: 2, name: 'Photos' })).toBeInTheDocument()
    expect(container.querySelectorAll('li')).toHaveLength(shown)
    expect(container.querySelectorAll('img')).toHaveLength(shown)
    hidden.forEach((id) => expect(container.querySelector(`img[src="https://img.test/g${id}.jpg"]`)).toBeNull())
  })

  it('the reviews: the average, how many, and each quote with who and when', async () => {
    renderWithProviders(<Part name='reviews' />, { theme: oneStore() })
    expect(await screen.findByRole('heading', { level: 2, name: 'What guests say' })).toBeInTheDocument()
    expect(screen.getByText('4.8')).toBeInTheDocument()
    expect(screen.getByText('212 reviews')).toBeInTheDocument()
    expect(screen.getByText('Handmade tortillas and great salsa.')).toBeInTheDocument()
    expect(screen.getAllByText('Laura S.').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Nov \d+, 2026/).length).toBeGreaterThan(0)
  })

  it('the theme hiding the customer comments: only the rating and the count, no quote', async () => {
    const theme = themeWithValues((values) => {
      values.site = { ...values.site, experience: 'full_website', mode: 'single_store', business_slug: 'casa-lupita' }
      values.components.landing.base.template = 'classic'
      values.visibility['business.reviews.customer_comments'] = false
    })
    renderWithProviders(<Part name='reviews' />, { theme })
    expect(await screen.findByText('212 reviews')).toBeInTheDocument()
    expect(screen.queryByText('Handmade tortillas and great salsa.')).toBeNull()
  })

  it('a reviewer the API does not name has no author: never a made-up "Guest" ; the read asks for author_name only', async () => {
    const fetchMock = landingFetch({ reviews: reviews.map((review) => ({ ...review, user: null, author_name: null })) })
    global.fetch = fetchMock
    renderWithProviders(<Part name='reviews' />, { theme: oneStore() })
    expect(await screen.findByText('Handmade tortillas and great salsa.')).toBeInTheDocument()
    expect(screen.queryByText('Guest')).toBeNull()
    expect(urlsOf(fetchMock, 'reviews')[0]).toContain('author_name')
    expect(urlsOf(fetchMock, 'reviews')[0]).not.toContain('user_id')
  })

  it('visit us: address, phone, the week with today marked, and the ways to order and to get there', async () => {
    const { container } = renderWithProviders(<Part name='visit' />, { theme: oneStore() })
    const section = await waitFor(() => {
      const found = container.querySelector('#landing-visit')
      expect(found).not.toBeNull()
      expect(found).not.toHaveAttribute('aria-busy')
      return found
    })
    expect(within(section).getByRole('heading', { level: 2, name: 'Visit us' })).toBeInTheDocument()
    expect(within(section).getByText('14277 Kuykendahl Rd, Tomball, TX 77375')).toBeInTheDocument()
    expect(within(section).getByRole('link', { name: '(281) 555-0142' })).toHaveAttribute('href', 'tel:2815550142')
    // every day has the same hours: one row, marked as today's
    const rows = within(within(section).getByRole('list', { name: 'Schedule' })).getAllByRole('listitem')
    expect(rows).toHaveLength(1)
    expect(rows[0]).toHaveTextContent('every day')
    expect(rows[0]).toHaveTextContent('Today')
    expect(rows[0]).toHaveTextContent('07:00 – 21:00')
    expect(within(section).getByRole('link', { name: 'Order now' })).toHaveAttribute('href', '/order')
    expect(within(section).getByRole('link', { name: 'Get Directions' })).toHaveAttribute('href', expect.stringContaining('destination=30.09,-95.62'))
  })

  it('visit us paints no map, whatever keys the site has: no image, and the week sits beside the address', async () => {
    configState.configs = { google_maps_api_key: { value: 'g-key' }, map_box_token: { value: 'pk.test' } }
    const { container } = renderWithProviders(<Part name='visit' />, { theme: oneStore() })
    const section = await waitFor(() => {
      const found = container.querySelector('#landing-visit')
      expect(found).not.toBeNull()
      expect(found).not.toHaveAttribute('aria-busy')
      return found
    })
    expect(section.querySelector('img')).toBeNull()
    expect(within(section).queryByAltText('Location map')).toBeNull()
    expect(within(section).getByRole('list', { name: 'Schedule' })).toBeInTheDocument()
    configState.configs = {}
  })

  it('visit us has no section without an address', async () => {
    global.fetch = landingFetch({ business: { ...business, address: '' } })
    const { container } = renderWithProviders(<Part name='visit' />, { theme: oneStore() })
    await waitFor(() => expect(container.querySelector('[aria-busy]')).toBeNull())
    expect(container).toBeEmptyDOMElement()
  })

  it('the app: the store links of the site, none without ids', () => {
    const { container } = renderWithProviders(<Part name='app' />, { theme: oneStore() })
    expect(container).toBeEmptyDOMElement()
  })

  it('the header links only to the sections that exist and has "Order now"', async () => {
    renderWithProviders(<Part name='Header' />, { theme: oneStore() })
    const nav = await screen.findByRole('navigation', { name: 'Main' })
    await waitFor(() => expect(within(nav).getAllByRole('link').map((link) => link.textContent)).toEqual(['Menu', 'Our story', 'Gallery', 'Visit us']))
    expect(screen.getAllByRole('link', { name: 'Order now' })[0]).toHaveAttribute('href', '/order')
  })

  it('the header: the plate with the name beside it, the links and "Order now" on the desktop only (the phone has the order bar)', async () => {
    renderWithProviders(<Part name='Header' />, { theme: oneStore() })
    const header = await screen.findByRole('banner')
    expect(within(header).getByRole('img', { name: 'Casa Lupita' })).toHaveAttribute('src', 'https://img.test/logo.png')
    expect(within(header).getByText('Casa Lupita', { selector: 'span' })).toBeInTheDocument()
    const order = within(header).getByRole('link', { name: 'Order now' })
    expect(cssFor(order.parentElement).replace(/\s+/g, '')).toContain('display:none')
    expect(within(header).getByRole('button', { name: 'Menu', hidden: true })).toBeInTheDocument()
  })

  it('the footer: a band with the name, the description and "Order now"; the hours grouped with today marked, where to find the store, the ways to order and the networks; the year', async () => {
    renderWithProviders(<Part name='Footer' />, { theme: oneStore() })
    const footer = await screen.findByRole('contentinfo')
    await waitFor(() => expect(within(footer).getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual(['Opening hours', 'Find us', 'Order']))
    expect(within(footer).getByText('Street tacos and bold Mexican plates, made daily')).toBeInTheDocument()
    expect(within(footer).getByText('Casa Lupita', { selector: 'p' })).toBeInTheDocument()
    expect(within(footer).getByRole('link', { name: 'Order now' })).toHaveAttribute('href', '/order')
    // one row for the whole week, with a capital, and today marked with a word
    expect(within(footer).getByText('Every day', { exact: false }).closest('li')).toHaveAttribute('data-today', 'true')
    expect(within(footer).getByText('Today')).toBeInTheDocument()
    expect(within(footer).getByText('07:00 – 21:00')).toBeInTheDocument()
    // the address as text with the way there
    expect(within(footer).getByText('14277 Kuykendahl Rd, Tomball, TX 77375')).toBeInTheDocument()
    expect(within(footer).getByRole('link', { name: 'Get directions' })).toHaveAttribute('href', expect.stringContaining('destination=30.09,-95.62'))
    // the ways to order: the full menu first, then each type the store has, each starting an order of its type
    const order = within(footer).getByRole('heading', { level: 2, name: 'Order' }).parentElement
    const links = within(order).getAllByRole('link')
    expect(links[0]).toHaveTextContent('Full menu')
    expect(links[0]).toHaveAttribute('href', '/order')
    expect(links.map((link) => link.textContent)).toContain('Delivery')
    expect(within(order).getByRole('link', { name: 'Delivery' })).toHaveAttribute('href', '/order?order_type=1')
    expect(footer.lastElementChild).toHaveTextContent(/^© \d{4} Casa Lupita$/)
  })

  it('the franchise footer: the brand\'s name (the site\'s), the locations in the place of the hours and the address, only the full menu to order', async () => {
    global.fetch = franchiseFetch()
    const Footer = classic.franchise.Footer
    const theme = themeWithValues((values) => {
      values.site = { ...values.site, mode: 'franchise', experience: 'full_website', franchise_id: 7, name: 'Lupita Group' }
      values.components.landing.base.template = 'classic'
    })
    renderWithProviders(<Footer />, { theme })
    const footer = await screen.findByRole('contentinfo')
    await waitFor(() => expect(within(footer).getByRole('heading', { level: 2, name: 'Our locations' })).toBeInTheDocument())
    expect(within(footer).queryByRole('heading', { name: 'Opening hours' })).toBeNull()
    expect(within(footer).queryByRole('heading', { name: 'Find us' })).toBeNull()
    expect(within(footer).getByText('Lupita Group')).toBeInTheDocument()
    const order = within(footer).getByRole('heading', { level: 2, name: 'Order' }).parentElement
    expect(within(order).getAllByRole('link').map((link) => link.textContent)).toEqual(['Full menu'])
  })
})

describe('the classic design\'s settings', () => {
  it('the name and the space of each section come from the theme: the phone\'s value and the desktop\'s', () => {
    const theme = themeWithValues((values) => {
      values.components.landing.base.classic_title_size = 100
      values.components.landing.base.classic_section_space = 120
    })
    expect(classicTitleSize(theme)).toMatch(/^clamp\(44px, [\d.]+vw, 100px\)$/)
    expect(classicSectionSpace(theme)).toMatch(/^clamp\(64px, [\d.]+vw, 120px\)$/)
  })
})
