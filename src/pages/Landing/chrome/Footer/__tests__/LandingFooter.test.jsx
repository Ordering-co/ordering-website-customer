import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Route } from 'react-router-dom'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { cssFor, themeWithValues } from '../../../../../ui/src/styles/__tests__/themeTestUtils'
import { useStoreLanding } from '../../../useStoreLanding'
import { LandingFooter, profileUrl, whatsappUrl } from '../index'

// the site's footer pages (none here, so footer_html is the content): no request leaves the test
const pagesGet = vi.fn(() => Promise.resolve({ content: { error: false, result: [] } }))
vi.mock('~components/contexts/ApiContext', () => ({ useApi: () => [{ pages: () => ({ get: pagesGet }) }] }))

vi.mock('../../../useStoreLanding', async (importOriginal) => ({ ...(await importOriginal()), useStoreLanding: vi.fn() }))

const BUSINESS = {
  id: 7,
  name: 'Casa Lupita',
  logo: null,
  address: '14277 Kuykendahl Rd',
  phone: '(281) 555-0142',
  facebook_profile: 'https://facebook.com/casalupita',
  instagram_profile: '@casalupita',
  tiktok_profile: 'casalupita',
  whatsapp_number: '+1 (281) 555-0142'
}
const landing = (business) => ({ business: { data: business, loading: false, error: null, retry: () => {} } })
const theme = () => themeWithValues((values) => { values.site.experience = 'full_website' })
const draw = (t = theme(), props) => renderWithProviders(<LandingFooter store='casa-lupita' {...props} />, { theme: t })

beforeEach(() => useStoreLanding.mockReturnValue(landing(BUSINESS)))

describe('profileUrl / whatsappUrl', () => {
  it('a link as saved, a handle on the network, anything else nothing', () => {
    expect(profileUrl('facebook', 'https://facebook.com/x')).toBe('https://facebook.com/x')
    expect(profileUrl('instagram', '@casa.lupita')).toBe('https://www.instagram.com/casa.lupita')
    expect(profileUrl('tiktok', 'casa_lupita')).toBe('https://www.tiktok.com/@casa_lupita')
    expect(profileUrl('facebook', 'facebook.com/foo')).toBe('https://facebook.com/foo')
    expect(profileUrl('instagram', 'www.instagram.com/x')).toBe('https://www.instagram.com/x')
    expect(profileUrl('instagram', 'pizza.house')).toBe('https://www.instagram.com/pizza.house') // a handle with a dot
    expect(profileUrl('facebook', 'javascript:alert(1)')).toBeNull()
    expect(profileUrl('facebook', 'javascript://x.com/%0aalert(1)')).toBeNull()
    expect(profileUrl('facebook', 'ftp://facebook.com/x')).toBeNull()
    expect(profileUrl('facebook', 'two words')).toBeNull()
    expect(profileUrl('facebook', '')).toBeNull()
    expect(profileUrl('facebook', null)).toBeNull()
  })

  it('whatsapp: only the digits, wa.me', () => {
    expect(whatsappUrl('+1 (281) 555-0142')).toBe('https://wa.me/12815550142')
    expect(whatsappUrl('no number')).toBeNull()
    expect(whatsappUrl(undefined)).toBeNull()
  })
})

describe('LandingFooter', () => {
  it('reads only the business', () => {
    draw()
    expect(useStoreLanding).toHaveBeenLastCalledWith('casa-lupita', ['business'])
  })

  it('is the page\'s footer, painted as components.footer, with room of its own over the theme\'s padding', () => {
    const custom = themeWithValues((values) => {
      values.site.experience = 'full_website'
      Object.assign(values.components.footer.base, { padding_y: 24, padding_x: 16, border_top: { width: 1, color: '#DDDDDD', style: 'solid' } })
    })
    draw(custom)
    const css = cssFor(screen.getByRole('contentinfo')).replace(/\s+/g, '')
    expect(css).toContain('border-top:1pxsolid#DDDDDD')
    expect(css).toMatch(/padding:calc\(24px\+[^)]+\)calc\(16px\+[^)]+\)/)
  })

  it('the networks the store has, each a link named for it that opens apart', () => {
    draw()
    const links = Object.fromEntries(['Facebook', 'Instagram', 'TikTok', 'WhatsApp'].map((name) => [name, screen.getByRole('link', { name })]))
    expect(links.Facebook).toHaveAttribute('href', 'https://facebook.com/casalupita')
    expect(links.Instagram).toHaveAttribute('href', 'https://www.instagram.com/casalupita')
    expect(links.TikTok).toHaveAttribute('href', 'https://www.tiktok.com/@casalupita')
    expect(links.WhatsApp).toHaveAttribute('href', 'https://wa.me/12815550142')
    Object.values(links).forEach((link) => {
      expect(link).toHaveAttribute('target', '_blank')
      expect(link.getAttribute('rel')).toContain('noopener')
    })
  })

  it('only the networks it has', () => {
    useStoreLanding.mockReturnValue(landing({ ...BUSINESS, facebook_profile: '', tiktok_profile: null, whatsapp_number: '' }))
    draw()
    expect(screen.getByRole('link', { name: 'Instagram' })).toBeInTheDocument()
    ;['Facebook', 'TikTok', 'WhatsApp'].forEach((name) => expect(screen.queryByRole('link', { name })).toBeNull())
  })

  it('no network at all: no row of them', () => {
    useStoreLanding.mockReturnValue(landing({ ...BUSINESS, facebook_profile: '', instagram_profile: '', tiktok_profile: '', whatsapp_number: '' }))
    draw()
    expect(screen.queryByRole('list')).toBeNull()
  })

  it('the address (to the map) and the phone (to call)', () => {
    draw()
    const address = screen.getByRole('link', { name: '14277 Kuykendahl Rd' })
    expect(address.getAttribute('href')).toContain('google.com/maps/search/?api=1&query=14277%20Kuykendahl%20Rd')
    expect(screen.getByRole('link', { name: '(281) 555-0142' })).toHaveAttribute('href', 'tel:2815550142')
  })

  it('a store with neither address nor phone has no Visit us column', () => {
    useStoreLanding.mockReturnValue(landing({ ...BUSINESS, address: '', phone: '', cellphone: '' }))
    draw()
    expect(screen.queryByRole('heading', { name: 'Visit us' })).toBeNull()
  })

  it('the name stands in for a missing logo; a logo is named by the store', () => {
    draw()
    expect(screen.getByText('Casa Lupita')).toBeInTheDocument()
    useStoreLanding.mockReturnValue(landing({ ...BUSINESS, logo: 'https://cdn.example.com/l.png' }))
    draw()
    expect(screen.getByRole('img', { name: 'Casa Lupita' })).toHaveAttribute('src', 'https://cdn.example.com/l.png')
  })

  it('brandName names the logo and stands in for a missing one, instead of the store\'s name', () => {
    draw(theme(), { brandName: 'Taco Group' })
    expect(screen.getByText('Taco Group')).toBeInTheDocument()
    expect(screen.queryByText('Casa Lupita')).toBeNull()
    useStoreLanding.mockReturnValue(landing({ ...BUSINESS, logo: 'https://cdn.example.com/l.png' }))
    draw(theme(), { brandName: 'Taco Group' })
    expect(screen.getByRole('img', { name: 'Taco Group' })).toBeInTheDocument()
  })

  it('locations: a column with the names, in the place of the single store\'s address and phone', () => {
    draw(theme(), { locations: ['Downtown', 'Tomball', 'Katy'] })
    const list = screen.getByRole('heading', { name: 'Our locations' }).parentElement
    expect(within(list).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Downtown', 'Tomball', 'Katy'])
    expect(screen.queryByRole('heading', { name: 'Visit us' })).toBeNull()
    expect(screen.queryByRole('link', { name: '(281) 555-0142' })).toBeNull()
  })

  it.each([[undefined], [[]]])('without locations (%j) it is the store\'s Visit us column, as before', (locations) => {
    draw(theme(), { locations })
    expect(screen.getByRole('heading', { name: 'Visit us' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Our locations' })).toBeNull()
  })

  describe('layout="band": a band with the brand and the call to action, and the columns each with its name', () => {
    const rows = [{ days: 'Every day', hours: '12:00 – 01:45', indexes: [0, 1, 2, 3, 4, 5, 6] }]
    const band = (props) => draw(theme(), { layout: 'band', logoPlate: true, ...props })

    it('the name beside the plate and what the store cooks, the call to action, and the columns of the order, the hours, the place and the networks', () => {
      useStoreLanding.mockReturnValue(landing({ ...BUSINESS, logo: 'https://cdn.example.com/l.png' }))
      band({
        tagline: 'Donburi, black curry and nabe',
        cta: <a href='/order'>Start your order</a>,
        orderLinks: [{ key: 'delivery', node: <a href='/order?order_type=1'>Delivery</a> }],
        hours: { rows, today: { index: 2 } },
        hoursNote: 'Restaurant local time'
      })
      const footer = screen.getByRole('contentinfo')
      expect(within(footer).getByRole('img', { name: 'Casa Lupita' })).toBeInTheDocument()
      expect(within(footer).getByText('Casa Lupita', { selector: 'p' })).toBeInTheDocument()
      expect(within(footer).getByText('Donburi, black curry and nabe')).toBeInTheDocument()
      expect(within(footer).getByRole('link', { name: 'Start your order' })).toBeInTheDocument()
      expect(within(footer).getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual(['Order', 'Opening hours', 'Find us', 'Follow'])
      const order = within(footer).getByRole('heading', { name: 'Order' }).parentElement
      expect(within(order).getAllByRole('link').map((link) => [link.textContent, link.getAttribute('href')])).toEqual([['Delivery', '/order?order_type=1'], ['Full menu', '/order']])
      expect(within(footer).getByText('12:00 – 01:45').parentElement).toHaveAttribute('data-today', 'true')
      expect(within(footer).getByText('Restaurant local time')).toBeInTheDocument()
      // the networks name themselves in text, not only by an icon
      expect(within(footer).getByRole('link', { name: 'Instagram' })).toHaveTextContent('Instagram')
    })

    it('without a logo the plate holds the name once; locations take the place of the hours and the address', () => {
      band({ locations: ['Downtown', 'Katy'] })
      expect(screen.getAllByText('Casa Lupita')).toHaveLength(1)
      expect(screen.getByRole('heading', { name: 'Our locations' })).toBeInTheDocument()
      expect(screen.queryByRole('heading', { name: 'Find us' })).toBeNull()
      expect(screen.queryByRole('heading', { name: 'Opening hours' })).toBeNull()
    })

    it('without networks there is no Follow column; the legal links of the site stay inside the one footer', async () => {
      useStoreLanding.mockReturnValue(landing({ ...BUSINESS, facebook_profile: '', instagram_profile: '', tiktok_profile: '', whatsapp_number: '' }))
      const { container } = draw(themeWithValues((values) => { values.site.experience = 'full_website'; values.site.footer_html = '<p><a href="/pages/privacy">Privacy</a></p>' }), { layout: 'band' })
      expect(screen.queryByRole('heading', { name: 'Follow' })).toBeNull()
      await waitFor(() => expect(container).toHaveTextContent('Privacy'))
      expect(container.querySelectorAll('footer')).toHaveLength(1)
    })

    describe('what design A adds: tone, columns, menuFirst, directions, todayLabel, nameLevel, year', () => {
      const week = [{ days: 'Mon – Fri', hours: '12:00 – 01:45', indexes: [0, 1, 2, 3, 4] }, { days: 'Sat', hours: 'Closed', indexes: [5] }, { days: 'Sun', hours: 'Closed', indexes: [6] }]
      const more = (props) => band({ cta: <a href='/order'>Order now</a>, orderLinks: [{ key: 'delivery', node: <a href='/order?order_type=1'>Delivery</a> }], hours: { rows: week, today: { index: 2 } }, ...props })

      it('columns sets which columns and in which order, "find" being the address (or the locations); menuFirst puts "Full menu" first', () => {
        more({ columns: ['hours', 'find', 'order', 'social'], menuFirst: true })
        const footer = screen.getByRole('contentinfo')
        expect(within(footer).getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual(['Opening hours', 'Find us', 'Order', 'Follow'])
        const order = within(footer).getByRole('heading', { name: 'Order' }).parentElement
        expect(within(order).getAllByRole('link').map((link) => link.textContent)).toEqual(['Full menu', 'Delivery'])
      })

      it('a column left out of `columns` is not drawn', () => {
        more({ columns: ['find', 'order'] })
        expect(within(screen.getByRole('contentinfo')).getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual(['Find us', 'Order'])
      })

      it('directions: the address as text, "Get directions" to the map route and the phone to call, each a base button for its touch area', () => {
        more({ directions: true })
        const footer = screen.getByRole('contentinfo')
        expect(within(footer).getByText('14277 Kuykendahl Rd', { selector: 'address' })).toBeInTheDocument()
        expect(within(footer).queryByRole('link', { name: '14277 Kuykendahl Rd' })).toBeNull()
        const directions = within(footer).getByRole('link', { name: 'Get directions' })
        expect(directions.getAttribute('href')).toContain('google.com/maps/dir/?api=1&destination=14277%20Kuykendahl%20Rd')
        expect(directions).toHaveAttribute('target', '_blank')
        expect(directions.className).toContain('ui:')
        const phone = within(footer).getByRole('link', { name: '(281) 555-0142' })
        expect(phone).toHaveAttribute('href', 'tel:2815550142')
        expect(phone.className).toContain('ui:')
      })

      it('todayLabel marks the row of today with a word; without it, only the weight tells', () => {
        const { unmount } = more({ todayLabel: 'Today' })
        const row = screen.getByText('Mon – Fri', { exact: false }).closest('li')
        expect(row).toHaveAttribute('data-today', 'true')
        expect(within(row).getByText('Today')).toBeInTheDocument()
        expect(screen.getAllByText('Today')).toHaveLength(1)
        unmount()
        more({})
        expect(screen.queryByText('Today')).toBeNull()
      })

      it('the mark follows today\'s index: on another row when today is another day', () => {
        more({ todayLabel: 'Today', hours: { rows: week, today: { index: 6 } } })
        const row = screen.getByText('Sun').closest('li')
        expect(within(row).getByText('Today')).toBeInTheDocument()
        expect(screen.getAllByText('Today')).toHaveLength(1)
      })

      it('tone="inverse" paints the footer on the inverse surface with the colors made for it; the default is the footer\'s own', () => {
        const custom = themeWithValues((values) => {
          values.site.experience = 'full_website'
          values.tokens.color.inverse_surface = '#101820'
          values.tokens.color.on_inverse = '#F5F0E6'
        })
        const { unmount } = draw(custom, { layout: 'band', tone: 'inverse' })
        const css = cssFor(screen.getByRole('contentinfo')).replace(/\s+/g, '').toLowerCase()
        expect(css).toContain('background:#101820')
        expect(css).toContain('color:#f5f0e6')
        unmount()
        draw(custom, { layout: 'band' })
        expect(cssFor(screen.getByRole('contentinfo')).replace(/\s+/g, '').toLowerCase()).not.toContain('background:#101820')
      })

      it.each([
        ['dark', 'inverse', true],
        ['light', 'inverse', false],
        ['dark', undefined, false]
      ])('only overrides saved HTML colors on the dark inverse band (%s, %s)', async (mode, tone, expectedOverride) => {
        const custom = themeWithValues((values) => {
          values.site.experience = 'full_website'
          values.site.footer_html = '<p><span style="color:#fff">Store notice</span> <a href="/pages/privacy" style="color:#fff"><strong style="color:#fff">Privacy</strong></a> <font color="#fff">Store hours</font></p>'
        })
        const active = mode === 'dark' ? custom.dark : custom
        draw(active, { layout: 'band', tone })

        const notice = await screen.findByText('Store notice')
        const link = screen.getByRole('link', { name: 'Privacy' })
        const text = screen.getByText('Privacy')
        const hours = screen.getByText('Store hours')
        // the dark inverse band is the page's elevated surface: its ink is the page's text (inkSurface, onInk)
        const ink = active.values.tokens.color[mode === 'dark' ? 'text' : 'on_inverse'].toLowerCase()
        const colorRules = Array.from(document.styleSheets)
          .flatMap(sheet => Array.from(sheet.cssRules))
          .filter(rule => rule.style?.getPropertyPriority('color') === 'important' && rule.style.getPropertyValue('color').toLowerCase() === ink)

        for (const element of [notice, link, text, hours]) {
          expect(colorRules.some(rule => element.matches(rule.selectorText)), element.textContent).toBe(expectedOverride)
        }
      })

      it('year adds the line "© <year> <name>" at the end; nothing without it; nameLevel sizes the name', () => {
        const { unmount } = more({ year: 2026, nameLevel: 'h2' })
        const footer = screen.getByRole('contentinfo')
        expect(within(footer).getByText('© 2026 Casa Lupita')).toBeInTheDocument()
        expect(footer.lastElementChild).toHaveTextContent('© 2026 Casa Lupita')
        unmount()
        more({})
        expect(screen.queryByText(/©/)).toBeNull()
      })
    })

    it('the default layout does not change: the brand and the networks in one column, "Order online"', () => {
      draw()
      expect(screen.queryByRole('heading', { name: 'Follow' })).toBeNull()
      expect(screen.queryByRole('heading', { name: 'Find us' })).toBeNull()
      expect(screen.getByRole('heading', { name: 'Visit us' })).toBeInTheDocument()
      expect(screen.getByRole('link', { name: 'Order online' })).toBeInTheDocument()
    })
  })

  it('Order online goes to the menu inside the app: /order with a full website', () => {
    renderWithProviders(<><LandingFooter store='casa-lupita' /><Route render={({ location }) => <output>{location.pathname}</output>} /></>, { theme: theme() })
    const order = screen.getByRole('link', { name: 'Order online' })
    expect(order).toHaveAttribute('href', '/order')
    expect(fireEvent.click(order)).toBe(false)
    expect(within(document.body).getByRole('status')).toHaveTextContent('/order')
  })

  it('carries the site\'s own footer content (footer_html, its legal links), inside the page\'s one footer', async () => {
    const { container } = draw(themeWithValues((values) => { values.site.footer_html = '<p><a href="/pages/privacy">Privacy</a></p>' }))
    await waitFor(() => expect(container).toHaveTextContent('Privacy'))
    expect(container.querySelectorAll('footer')).toHaveLength(1)
    expect(container.querySelector('footer a[href="/pages/privacy"]')).not.toBeNull()
  })

  it('hides as the app\'s footer does: pages.landing.footer, else visibility.footer', () => {
    expect(draw(themeWithValues((values) => { values.visibility.footer = false })).container.querySelector('footer')).toBeNull()
    const shown = themeWithValues((values) => { values.visibility.footer = false; values.pages.landing.footer = true })
    expect(draw(shown).container.querySelector('footer')).not.toBeNull()
    const hidden = themeWithValues((values) => { values.pages.landing.footer = false })
    expect(draw(hidden).container.querySelector('footer')).toBeNull()
  })
})
