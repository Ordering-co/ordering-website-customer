import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, waitFor, within } from '@testing-library/react'
import { useLocation } from 'react-router-dom'
import { renderWithClassicAuth as renderWithProviders } from '~ui/src/components/__tests__/helpers/authClassicTheme'
import { resetSiteNavigationCache } from '~/utils/siteNavigation'
import { themeWithValues } from '../../../../../ui/src/styles/__tests__/themeTestUtils'
import { marketplaceSections } from '../../marketplace'

const Header = marketplaceSections.Header

const language = vi.hoisted(() => {
  const english = { id: 1, code: 'en', name: 'English' }
  const spanish = { id: 2, code: 'es', name: 'Español' }
  const enabled = { loading: false, languages: [english], hasMultiple: false }
  const translate = (_key, fallback) => fallback
  const setLanguage = vi.fn()
  return { context: [{ language: english }, translate, setLanguage], ordering: { root: 'https://api.test/v400/en/demo', language: 'en' }, english, spanish, enabled }
})
vi.mock('~components/contexts/LanguageContext', () => ({ useLanguage: () => language.context }))
vi.mock('~components/contexts/ApiContext', () => ({ useApi: () => [language.ordering] }))
vi.mock('~ui/src/hooks/useEnabledLanguages', () => ({ useEnabledLanguages: () => language.enabled }))

const session = vi.hoisted(() => ({ auth: false }))
vi.mock('~components/contexts/SessionContext', () => ({
  useSession: () => [{ auth: session.auth }, { login: vi.fn() }]
}))
const site = vi.hoisted(() => ({ current: {} }))
vi.mock('~components/contexts/SiteContext', () => ({ useSite: () => [{ site: site.current }] }))
const orderState = vi.hoisted(() => ({ current: { options: {}, carts: {} } }))
vi.mock('~components/contexts/OrderContext', () => ({ useOrder: () => [orderState.current] }))
vi.mock('~ui/src/components/AddressSheet/LazyAddressSheet', () => ({
  LazyAddressSheet: ({ open, onClose, onSelected }) => open
    ? (
      <div role='dialog' aria-label='Address picker'>
        <button type='button' onClick={onClose}>Cancel address</button>
        <button type='button' onClick={() => onSelected({ location: { lat: 30.2672, lng: -97.7431 } })}>Select address</button>
      </div>
      )
    : null
}))
// the dialog's own overlay is a loadable of the app; here it is drawn at once
vi.mock('~ui/src/components/Overlay/lazyOverlay', () => ({
  LazyDialog: ({ open, children }) => (open ? <div role='dialog'>{children}</div> : null)
}))

const theme = (mutate = () => {}) => themeWithValues((values) => {
  values.site.experience = 'full_website'
  mutate(values)
  return values
})
const withLandingSections = (sections) => (values) => {
  values.pages.landing = { footer: null, sections: sections.map(([key, visible]) => ({ key, visible })) }
}
const Location = () => {
  const { pathname, search } = useLocation()
  return <output>{pathname}{search}</output>
}
const renderHeader = (props) => <><Header {...props} /><Location /></>
const draw = async (mutate, initialEntries, props) => {
  let view
  await act(async () => {
    view = renderWithProviders(renderHeader(props), { theme: theme(mutate), initialEntries })
  })
  return view
}

describe('MarketplaceHeader (landing)', () => {
  beforeEach(() => {
    session.auth = false
    site.current = {}
    orderState.current = { options: {}, carts: {} }
    language.enabled = { loading: false, languages: [language.english], hasMultiple: false }
    resetSiteNavigationCache()
  })

  afterEach(() => {
    delete window.__SITE_NAVIGATION__
  })

  it('a banner with a navigation labelled by its purpose', async () => {
    const { container, getByRole } = await draw()
    expect(container.querySelector('header')).not.toBeNull()
    expect(getByRole('navigation', { name: 'Page sections' })).toBeInTheDocument()
    expect(container.querySelector('h1')).toBeNull()
  })

  it('the site\'s logo, named by the site (else "Logo")', async () => {
    const logo = (values) => { values.images.logotype = 'https://cdn.test/logo.png' }
    const { getByRole, unmount } = await draw(logo)
    expect(getByRole('img', { name: 'Logo' })).toHaveAttribute('src', 'https://cdn.test/logo.png')
    unmount()

    site.current = { name: 'Casa Verde' }
    const named = await draw((values) => { logo(values); values.site.name = 'Casa Verde' })
    expect(named.getByRole('img', { name: 'Casa Verde' })).toHaveAttribute('src', 'https://cdn.test/logo.png')
  })

  it('without a logo, the site\'s name as text; without either, nothing to read', async () => {
    const named = await draw((values) => { values.site.name = 'Casa Verde' })
    expect(named.queryByRole('img')).toBeNull()
    expect(named.getByText('Casa Verde')).toBeInTheDocument()
    named.unmount()

    const bare = await draw()
    expect(bare.queryByRole('img')).toBeNull()
  })

  it('"Order now" uses an order address ahead of the coordinates and order type in the URL', async () => {
    orderState.current.options.address = { location: { lat: 30.2672, lng: -97.7431 } }
    const { getByRole, queryByRole } = await draw(undefined, ['/?lat=40.7&lng=-74&order_type=2'])
    const order = getByRole('link', { name: 'Order now' })
    expect(order).toHaveAttribute('href', '/search')
    fireEvent.click(order)
    expect(getByRole('status')).toHaveTextContent(/^\/search$/)
    expect(queryByRole('dialog')).toBeNull()
  })

  it.each([
    ['missing', undefined],
    ['0,0', { lat: 0, lng: 0 }]
  ])('"Order now" opens the picker in place for a %s location and uses the chosen address', async (_, location) => {
    orderState.current.options.address = { location }
    const { getByRole, queryByRole } = await draw()
    const order = getByRole('link', { name: 'Order now' })
    expect(order).toHaveAttribute('href', '/?start_order=1')
    fireEvent.click(order)
    expect(getByRole('status')).toHaveTextContent(/^\/$/)
    expect(getByRole('dialog', { name: 'Address picker' })).toBeInTheDocument()
    fireEvent.click(getByRole('button', { name: 'Cancel address' }))
    expect(queryByRole('dialog')).toBeNull()
    expect(getByRole('status')).toHaveTextContent(/^\/$/)
    fireEvent.click(order)
    fireEvent.click(getByRole('button', { name: 'Select address' }))
    expect(queryByRole('dialog')).toBeNull()
    expect(getByRole('status')).toHaveTextContent('/search?lat=30.2672&lng=-97.7431')
  })

  it('opens the picker on startup from the native Order now link and consumes only the intent', async () => {
    const { getByRole, queryByRole } = await draw(undefined, ['/?campaign=spring&start_order=1#landing-partner'])
    expect(getByRole('dialog', { name: 'Address picker' })).toBeInTheDocument()
    expect(getByRole('status')).toHaveTextContent('/?campaign=spring')
    expect(getByRole('link', { name: 'Order now' })).toHaveAttribute('href', '/?campaign=spring&start_order=1#landing-partner')
    fireEvent.click(getByRole('button', { name: 'Cancel address' }))
    expect(queryByRole('dialog')).toBeNull()
  })

  it('leaves a modified Order now click to the browser', async () => {
    const { getByRole, queryByRole } = await draw()
    expect(fireEvent.click(getByRole('link', { name: 'Order now' }), { ctrlKey: true })).toBe(true)
    expect(queryByRole('dialog')).toBeNull()
  })

  it('"Order now" falls back to the landing URL when the saved coordinates are invalid', async () => {
    orderState.current.options.address = { location: { lat: 0, lng: 0 } }
    const { getByRole, queryByRole } = await draw(undefined, ['/?lat=30.2672&lng=-97.7431'])
    fireEvent.click(getByRole('link', { name: 'Order now' }))
    expect(getByRole('status')).toHaveTextContent('/search?lat=30.2672&lng=-97.7431')
    expect(queryByRole('dialog')).toBeNull()
  })

  it('"Sign in" opens the login dialog and is gone with a session', async () => {
    const guest = await draw()
    expect(guest.queryByRole('dialog')).toBeNull()
    fireEvent.click(guest.getByRole('button', { name: 'Sign in' }))
    expect(guest.getByRole('dialog')).toBeInTheDocument()
    guest.unmount()

    session.auth = true
    const member = await draw()
    expect(member.queryByRole('button', { name: 'Sign in' })).toBeNull()
    expect(member.getByRole('link', { name: 'Order now' })).toBeInTheDocument()
  })

  it.each([1, 2])('keeps the server language space until the live list returns %i enabled languages', async (count) => {
    language.enabled = { loading: true, languages: [], hasMultiple: false }
    const enabledLanguages = [language.english, language.spanish]
    const { container, getByRole, queryByRole, rerender } = await draw(undefined, undefined, { enabledLanguages })

    const preview = container.querySelector('[role="combobox"][inert]')
    expect(preview).toHaveTextContent('EN')
    expect(queryByRole('combobox', { name: 'Language' })).toBeNull()

    language.enabled = { loading: false, languages: enabledLanguages.slice(0, count), hasMultiple: count > 1 }
    rerender(renderHeader({ enabledLanguages }))
    expect(container.querySelector('[role="combobox"][inert]')).toBeNull()
    if (count === 1) expect(queryByRole('combobox', { name: 'Language' })).toBeNull()
    else expect(getByRole('combobox', { name: 'Language' })).toHaveTextContent('EN')
  })

  it('uses the address gate for the last Builder order link in the header and phone menu', async () => {
    window.__SITE_NAVIGATION__ = {
      source: 'custom',
      language: 'en',
      header: [
        { type: 'order', target: '/order', order: 1, label: 'Menu' },
        { type: 'page', target: 'our-kitchen', order: 2, label: 'Kitchen' },
        { type: 'order', target: '/order', order: 3, label: 'Order online' }
      ]
    }
    const { findByRole, getByRole, queryByRole } = await draw()
    const sections = within(getByRole('navigation', { name: 'Page sections' }))
    expect(sections.getAllByRole('link').map((link) => link.textContent)).toEqual(['Menu', 'Kitchen'])
    expect(sections.getByRole('link', { name: 'Menu' })).toHaveAttribute('href', '/order')
    expect(sections.getByRole('link', { name: 'Kitchen' })).toHaveAttribute('href', '/page/our-kitchen')
    expect(queryByRole('link', { name: 'Order now' })).toBeNull()

    const order = getByRole('link', { name: 'Order online' })
    expect(order).toHaveAttribute('href', '/?start_order=1')
    fireEvent.click(order)
    expect(getByRole('dialog', { name: 'Address picker' })).toBeInTheDocument()
    fireEvent.click(getByRole('button', { name: 'Cancel address' }))

    fireEvent.click(getByRole('button', { name: 'Menu', hidden: true }))
    const menu = await findByRole('dialog', { name: 'Menu' })
    const orderInMenu = within(menu).getByRole('link', { name: 'Order online' })
    expect(orderInMenu).toHaveAttribute('href', '/?start_order=1')
    fireEvent.click(orderInMenu)
    await waitFor(() => expect(queryByRole('dialog', { name: 'Menu' })).toBeNull())
    expect(getByRole('dialog', { name: 'Address picker' })).toBeInTheDocument()
  })

  it('does not add an order CTA to Builder navigation without an order link', async () => {
    window.__SITE_NAVIGATION__ = { source: 'custom', language: 'en', header: [{ type: 'page', target: 'our-kitchen', label: 'Kitchen' }] }
    const { getByRole, queryByRole } = await draw()
    expect(getByRole('link', { name: 'Kitchen' })).toHaveAttribute('href', '/page/our-kitchen')
    expect(queryByRole('link', { name: 'Order now' })).toBeNull()
    expect(queryByRole('link', { name: 'How it works' })).toBeNull()
  })

  it('links to the sections that are on the page, by the anchor each one carries', async () => {
    const { getByRole } = await draw()
    expect(getByRole('link', { name: 'How it works' })).toHaveAttribute('href', '#landing-how_it_works')
    expect(getByRole('link', { name: 'For restaurants' })).toHaveAttribute('href', '#landing-partner')
  })

  it('no link to a section the theme hides, nor to the partner one with a session', async () => {
    const hidden = await draw(withLandingSections([['hero', true], ['how_it_works', false], ['partner', true]]))
    expect(hidden.queryByRole('link', { name: 'How it works' })).toBeNull()
    expect(hidden.getByRole('link', { name: 'For restaurants' })).toBeInTheDocument()
    hidden.unmount()

    session.auth = true
    const member = await draw()
    expect(member.queryByRole('link', { name: 'For restaurants' })).toBeNull()
    expect(member.getByRole('link', { name: 'How it works' })).toBeInTheDocument()
  })
})
