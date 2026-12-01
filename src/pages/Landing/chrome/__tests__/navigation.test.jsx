import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Route } from 'react-router-dom'
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../../ui/src/styles/__tests__/themeTestUtils'
import { useStoreLanding } from '../../useStoreLanding'
import { resetSiteNavigationCache } from '../../../../utils/siteNavigation'
import { LandingHeader } from '../Header'
import { LandingFooter } from '../Footer'

// The network is the hooks': no store and no site pages here, and the navigation comes as a prop or as the Worker's seed.
vi.mock('~components/contexts/ApiContext', () => ({ useApi: () => [{ root: 'https://api.test/v400/en/demo', language: 'en', pages: () => ({ get: () => Promise.resolve({ content: { error: false, result: [] } }) }) }] }))
vi.mock('../../useStoreLanding', async (importOriginal) => ({ ...(await importOriginal()), useStoreLanding: vi.fn() }))

const BUSINESS = {
  id: 7,
  name: 'Casa Lupita',
  logo: null,
  about: 'Tacos since 1998',
  address: '14277 Kuykendahl Rd',
  phone: '(281) 555-0142',
  instagram_profile: '@casalupita',
  gallery: [],
  reviews: { reviews_count: 0, total: 0 }
}
const resource = (data) => ({ data, loading: false, error: null, retry: () => {} })
const link = (type, target, order, label) => ({ type, target, order, label })
const NAVIGATION = {
  source: 'custom',
  header: [
    link('order', '/order', 0, 'Menu'),
    link('page', 'our-kitchen', 1, 'Kitchen'),
    link('section', 'about', 2, 'About us'),
    link('external', 'https://blog.example.com', 3, 'Blog'),
    link('order', '/order', 4, 'Order online')
  ],
  footer: [
    link('page', 'our-kitchen', 0, 'Kitchen'),
    link('system', 'social', 1, 'Social'),
    link('page', 'privacy', 2, 'Privacy'),
    link('system', '/gift-cards', 3, 'Gift cards'),
    link('system', 'app_badges', 4, 'Get the app'),
    link('page', 'terms', 5, 'Terms')
  ],
  faq: []
}
const theme = (mutate) => themeWithValues((values) => {
  values.site.experience = 'full_website'
  mutate?.(values)
})
const drawHeader = (props, t = theme()) => renderWithProviders(<LandingHeader store='casa-lupita' {...props} />, { theme: t })
const drawFooter = (props, t = theme()) => renderWithProviders(<LandingFooter store='casa-lupita' {...props} />, { theme: t })
const main = () => within(screen.getByRole('navigation', { name: 'Main' }))

beforeEach(() => {
  resetSiteNavigationCache()
  useStoreLanding.mockReturnValue({ business: resource(BUSINESS), featured: resource(null), services: resource(null), reviews: resource(null) })
})
afterEach(() => {
  delete window.__SITE_NAVIGATION__
  cleanup()
})

describe('LandingHeader with the site\'s navigation', () => {
  it('lists its links in order, and its last `order` link is the button', () => {
    drawHeader({ navigation: NAVIGATION })
    expect(main().getAllByRole('link').map((a) => a.textContent)).toEqual(['Menu', 'Kitchen', 'About us', 'Blog'])
    expect(screen.getByRole('link', { name: 'Order online' })).toHaveAttribute('href', '/order')
    // the button is not among the links of the bar
    expect(main().queryByRole('link', { name: 'Order online' })).toBeNull()
  })

  it('a link goes where its type says: a page, a section of this page, /order, an external site in a new tab', () => {
    drawHeader({ navigation: NAVIGATION })
    expect(screen.getByRole('link', { name: 'Kitchen' })).toHaveAttribute('href', '/page/our-kitchen')
    expect(screen.getByRole('link', { name: 'About us' })).toHaveAttribute('href', '/#landing-about')
    expect(screen.getByRole('link', { name: 'Menu' })).toHaveAttribute('href', '/order')
    const blog = screen.getByRole('link', { name: 'Blog' })
    expect(blog).toHaveAttribute('href', 'https://blog.example.com')
    expect(blog).toHaveAttribute('target', '_blank')
    expect(blog).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('a click on a page link navigates inside the app', () => {
    let location
    renderWithProviders(
      <>
        <LandingHeader store='casa-lupita' navigation={NAVIGATION} />
        <Route path='*' render={(props) => { location = props.location; return null }} />
      </>,
      { theme: theme() }
    )
    fireEvent.click(screen.getByRole('link', { name: 'Kitchen' }))
    expect(location.pathname).toBe('/page/our-kitchen')
  })

  it('a section link on the marketing page scrolls to the section and leaves the hash alone', () => {
    const target = document.createElement('section')
    target.id = 'landing-about'
    target.scrollIntoView = vi.fn()
    document.body.append(target)
    drawHeader({ navigation: NAVIGATION })
    expect(fireEvent.click(screen.getByRole('link', { name: 'About us' }))).toBe(false)
    expect(target.scrollIntoView).toHaveBeenCalled()
    target.remove()
  })

  it('a section link from another page is a plain link (a page load that lands on the section)', () => {
    renderWithProviders(<LandingHeader store='casa-lupita' navigation={NAVIGATION} />, { theme: theme(), initialEntries: ['/page/our-kitchen'] })
    expect(fireEvent.click(screen.getByRole('link', { name: 'About us' }))).toBe(true)
  })

  it('on a phone the menu button opens a sheet with the links and the button last; Escape closes it', async () => {
    drawHeader({ navigation: NAVIGATION })
    const opener = screen.getByRole('button', { name: 'Menu', hidden: true })
    fireEvent.click(opener)
    const sheet = await screen.findByRole('dialog')
    expect(within(sheet).getAllByRole('link').map((a) => a.textContent)).toEqual(['Menu', 'Kitchen', 'About us', 'Blog', 'Order online'])
    fireEvent.keyDown(sheet, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('a link of the sheet closes it', async () => {
    drawHeader({ navigation: NAVIGATION })
    fireEvent.click(screen.getByRole('button', { name: 'Menu', hidden: true }))
    const sheet = await screen.findByRole('dialog')
    fireEvent.click(within(sheet).getByRole('link', { name: 'Kitchen' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('without an `order` link there is no button; a link without text or without a destination is left out', () => {
    drawHeader({
      navigation: { source: 'custom', header: [link('page', 'a', 0, 'A'), link('page', 'b', 1, ''), link('external', 'javascript:alert(1)', 2, 'Bad'), link('system', 'social', 3, 'Social')], footer: [] }
    })
    expect(main().getAllByRole('link').map((a) => a.textContent)).toEqual(['A'])
    expect(screen.queryByRole('link', { name: 'Order now' })).toBeNull()
  })

  it('reads the navigation the Worker painted when it gets no prop', () => {
    window.__SITE_NAVIGATION__ = { ...NAVIGATION, language: 'en' }
    drawHeader()
    expect(main().getAllByRole('link').map((a) => a.textContent)).toEqual(['Menu', 'Kitchen', 'About us', 'Blog'])
  })

  it.each([
    ['legacy', { ...NAVIGATION, source: 'legacy' }],
    ['no navigation (null)', null]
  ])('%s: the header is the one without it', (_, navigation) => {
    const { container } = drawHeader({ navigation })
    expect(main().getAllByRole('link').map((a) => a.textContent)).toEqual(['Menu', 'Our story', 'Visit us'])
    expect(screen.getByRole('link', { name: 'Order now' })).toHaveAttribute('href', '/order')
    expect(container.querySelector('a[href^="/page/"]')).toBeNull()
  })

  it('an ordering-only site keeps its header whatever the navigation', () => {
    drawHeader({ navigation: NAVIGATION }, theme((values) => { values.site.experience = 'ordering_only' }))
    expect(screen.queryByRole('link', { name: 'Kitchen' })).toBeNull()
  })
})

describe('LandingFooter with the site\'s navigation', () => {
  const withApps = theme((values) => { values.site.smart_banner = { apple_id: '123456789', android_id: 'co.example.app' } })

  it('lists the links in a column, the networks and the app\'s stores where the navigation puts them, and the legal pages in their own row', () => {
    const { container } = drawFooter({ navigation: NAVIGATION }, withApps)
    const columns = [...container.querySelectorAll('h2')].map((h) => h.textContent).filter((name) => name !== 'Visit us')
    // order of the columns: links, networks, links, stores
    expect(columns).toEqual(['Explore', 'Social', 'Explore', 'Get the app'])
    expect(screen.getByRole('link', { name: 'Kitchen' })).toHaveAttribute('href', '/page/our-kitchen')
    expect(screen.getByRole('link', { name: 'Gift cards' })).toHaveAttribute('href', '/gift-cards')
    expect(screen.getByRole('link', { name: 'Instagram' })).toHaveAttribute('href', 'https://www.instagram.com/casalupita')
    expect(screen.getByRole('link', { name: 'Download on the App Store' })).toHaveAttribute('href', 'https://apps.apple.com/app/id123456789')
    expect(screen.getByRole('link', { name: 'Get it on Google Play' })).toHaveAttribute('href', 'https://play.google.com/store/apps/details?id=co.example.app')
    const legal = within(screen.getByRole('list', { name: 'Legal' }))
    expect(legal.getAllByRole('link').map((a) => a.textContent)).toEqual(['Privacy', 'Terms'])
    expect(screen.queryByRole('link', { name: 'Accessibility' })).toBeNull()
    // the v1 column of the menu is not there
    expect(screen.queryByRole('link', { name: 'Order online' })).toBeNull()
  })

  it('an external link opens in a new tab', () => {
    drawFooter({ navigation: { source: 'custom', header: [], footer: [link('external', 'https://blog.example.com', 0, 'Blog')] } })
    const blog = screen.getByRole('link', { name: 'Blog' })
    expect(blog).toHaveAttribute('target', '_blank')
    expect(blog).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('the networks and the stores appear only where there is something to show', () => {
    useStoreLanding.mockReturnValue({ business: resource({ ...BUSINESS, instagram_profile: null }) })
    drawFooter({ navigation: NAVIGATION })
    expect(screen.queryByRole('heading', { name: 'Social' })).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Get the app' })).toBeNull()
  })

  it('the band layout takes the links in the place of its order and network columns', () => {
    drawFooter({ navigation: NAVIGATION, layout: 'band' }, withApps)
    expect(screen.getByRole('link', { name: 'Kitchen' })).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Instagram' })).toHaveLength(1)
    expect(screen.queryByRole('link', { name: 'Full menu' })).toBeNull()
    expect(within(screen.getByRole('list', { name: 'Legal' })).getAllByRole('link')).toHaveLength(2)
  })

  it.each([
    ['legacy', { ...NAVIGATION, source: 'legacy' }],
    ['no navigation (null)', null]
  ])('%s: the footer is the one without it', (_, navigation) => {
    drawFooter({ navigation })
    expect(screen.getByRole('link', { name: 'Order online' })).toHaveAttribute('href', '/order')
    expect(screen.queryByRole('link', { name: 'Kitchen' })).toBeNull()
    expect(screen.queryByRole('list', { name: 'Legal' })).toBeNull()
  })
})
