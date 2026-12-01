import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Route } from 'react-router-dom'
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { cssFor, themeWithValues } from '../../../../../ui/src/styles/__tests__/themeTestUtils'
import { useStoreLanding } from '../../../useStoreLanding'
import { LandingHeader } from '../index'

// The network is the hook's; the theme, the sections and the sheet are real.
vi.mock('../../../useStoreLanding', async (importOriginal) => ({ ...(await importOriginal()), useStoreLanding: vi.fn() }))

const resource = (data) => ({ data, loading: false, error: null, retry: () => {} })
const BUSINESS = {
  id: 7,
  name: 'Casa Lupita',
  logo: 'https://cdn.example.com/lupita.png',
  about: 'Tacos since 1998',
  address: '14277 Kuykendahl Rd',
  gallery: [{ file: 'https://cdn.example.com/1.jpg' }],
  reviews: { reviews_count: 0, total: 0 }
}
const landing = (business = BUSINESS, extra = {}) => ({ business: resource(business), featured: resource(null), services: resource(null), reviews: resource(null), ...extra })
const fullWebsite = (mutate) => themeWithValues((values) => {
  values.site.experience = 'full_website'
  mutate?.(values)
})
const draw = (theme = fullWebsite()) => renderWithProviders(<LandingHeader store='casa-lupita' />, { theme })
const navLinks = () => within(screen.getByRole('navigation', { name: 'Main' })).getAllByRole('link').map((link) => link.textContent)

beforeEach(() => useStoreLanding.mockReturnValue(landing()))

describe('LandingHeader', () => {
  it('asks for the store it is given, and only for what its links read: the business, and reviews when shown', () => {
    draw()
    expect(useStoreLanding).toHaveBeenLastCalledWith('casa-lupita', ['business', 'reviews'])
    draw(fullWebsite((values) => {
      values.pages.landing = { footer: null, sections: [{ key: 'hero', visible: true }, { key: 'reviews', visible: false }] }
    }))
    expect(useStoreLanding).toHaveBeenLastCalledWith('casa-lupita', ['business'])
  })

  it('is the page\'s header: a banner that stays on top, with the logo named by the store', () => {
    const { container } = draw()
    const header = screen.getByRole('banner')
    expect(cssFor(header).replace(/\s/g, '')).toContain('position:sticky')
    expect(container.querySelector('img')).toHaveAttribute('src', BUSINESS.logo)
    expect(screen.getByRole('img', { name: 'Casa Lupita' })).toBeInTheDocument()
  })

  it('without a logo it shows the name; while the store loads, the site\'s name', () => {
    useStoreLanding.mockReturnValue(landing({ ...BUSINESS, logo: null }))
    draw()
    expect(screen.getByText('Casa Lupita')).toBeInTheDocument()
  })

  it('links only to the visible sections that have data, after Menu', () => {
    draw()
    // about, gallery and visit have data here; reviews has none
    expect(navLinks()).toEqual(['Menu', 'Our story', 'Gallery', 'Visit us'])
    expect(screen.getByRole('link', { name: 'Our story' })).toHaveAttribute('href', '#landing-about')
    expect(screen.getByRole('link', { name: 'Visit us' })).toHaveAttribute('href', '#landing-visit')
  })

  it('adds Reviews when the store has reviews', () => {
    useStoreLanding.mockReturnValue(landing(BUSINESS, { reviews: resource({ average: 4.8, count: 12, recent: [] }) }))
    draw()
    expect(navLinks()).toContain('Reviews')
    expect(screen.getByRole('link', { name: 'Reviews' })).toHaveAttribute('href', '#landing-reviews')
  })

  it('leaves out a section the theme hides, even with data', () => {
    draw(fullWebsite((values) => {
      values.pages.landing = { footer: null, sections: [{ key: 'hero', visible: true }, { key: 'about', visible: true }, { key: 'gallery', visible: false }] }
    }))
    expect(navLinks()).toEqual(['Menu', 'Our story', 'Visit us'])
  })

  it('only Menu and Order now while the store has not arrived', () => {
    useStoreLanding.mockReturnValue(landing(null))
    draw()
    expect(navLinks()).toEqual(['Menu'])
    expect(screen.getByRole('link', { name: 'Order now' })).toBeInTheDocument()
  })

  describe('for a site with several stores: brandName, sectionKeys, extraAnchors', () => {
    const drawWith = (props, theme = fullWebsite()) => renderWithProviders(<LandingHeader store='casa-lupita' {...props} />, { theme })

    it('brandName names the logo and stands in for a missing one, instead of the store\'s name', () => {
      const { container } = drawWith({ brandName: 'Taco Group' })
      expect(container.querySelector('img')).toHaveAttribute('alt', 'Taco Group')
      useStoreLanding.mockReturnValue(landing({ ...BUSINESS, logo: null }))
      drawWith({ brandName: 'Taco Group' })
      expect(screen.getByText('Taco Group')).toBeInTheDocument()
    })

    it('sectionKeys leaves out the links of the sections the page does not paint', () => {
      drawWith({ sectionKeys: ['about', 'gallery'] })
      expect(navLinks()).toEqual(['Menu', 'Our story', 'Gallery'])
    })

    it('an extra link needs no data, goes where the theme puts that section, and is also in the phone\'s sheet', async () => {
      useStoreLanding.mockReturnValue(landing(null))
      drawWith({ sectionKeys: ['about'], extraAnchors: { locations: 'Our locations' } })
      expect(navLinks()).toEqual(['Menu', 'Our locations'])
      expect(screen.getByRole('link', { name: 'Our locations' })).toHaveAttribute('href', '#landing-locations')
      fireEvent.click(screen.getByRole('button', { name: 'Menu', hidden: true }))
      const sheet = await screen.findByRole('dialog')
      expect(within(sheet).getAllByRole('link').map((link) => link.textContent)).toEqual(['Menu', 'Our locations'])
    })

    it('an extra link of a section the theme hides is not shown', () => {
      drawWith({ extraAnchors: { locations: 'Our locations' } }, fullWebsite((values) => {
        values.pages.landing = { footer: null, sections: [{ key: 'hero', visible: true }, { key: 'locations', visible: false }] }
      }))
      expect(navLinks()).not.toContain('Our locations')
    })
  })

  describe('what a page that tells more adds: logoPlate with showName, status, orderLabel, orderOnPhone, menuLink, labels', () => {
    const drawWith = (props, theme = fullWebsite()) => renderWithProviders(<LandingHeader store='casa-lupita' logoPlate {...props} />, { theme })

    it('the plate holds the logo and, with showName, the name in text beside it; without a logo the plate holds the name once', () => {
      const { container, unmount } = drawWith({ showName: true })
      expect(screen.getByRole('img', { name: 'Casa Lupita' })).toHaveAttribute('src', BUSINESS.logo)
      expect(container.querySelector('header')).toHaveTextContent('Casa Lupita')
      unmount()
      drawWith({})
      expect(screen.getByRole('banner')).not.toHaveTextContent('Casa Lupita')
      cleanup()
      useStoreLanding.mockReturnValue(landing({ ...BUSINESS, logo: null }))
      drawWith({ showName: true })
      expect(screen.getAllByText('Casa Lupita')).toHaveLength(1)
    })

    it('hides the text beside the logo when the theme turns it off and keeps a named home link', () => {
      const theme = fullWebsite((values) => { values.components.landing.base.show_name_with_logo = false })
      drawWith({ showName: true, namePhone: true }, theme)

      const home = screen.getByRole('link', { name: BUSINESS.name })
      expect(home).toHaveAttribute('href', '/')
      expect(within(home).getByRole('img', { name: BUSINESS.name })).toHaveAttribute('src', BUSINESS.logo)
      expect(within(home).queryByText(BUSINESS.name)).not.toBeInTheDocument()
    })

    it('keeps the home link readable without a logo when the theme turns off the name beside it', () => {
      useStoreLanding.mockReturnValue(landing({ ...BUSINESS, logo: null }))
      const theme = fullWebsite((values) => { values.components.landing.base.show_name_with_logo = false })
      drawWith({ showName: true }, theme)

      const home = screen.getByRole('link', { name: BUSINESS.name })
      expect(within(home).getByText(BUSINESS.name)).toBeVisible()
    })

    it('namePhone keeps the name beside the plate on a phone too; without it a phone keeps the plate alone', () => {
      const name = () => screen.getByText('Casa Lupita', { selector: 'span' }).parentElement
      const { unmount } = drawWith({ showName: true })
      expect(cssFor(name()).replace(/\s+/g, '')).toContain('display:none')
      unmount()
      drawWith({ showName: true, namePhone: true })
      expect(cssFor(name()).replace(/\s+/g, '')).not.toContain('display:none')
    })

    it('status tells whether the store is open before the order button; nothing without it', () => {
      const { unmount } = drawWith({ status: { open: true, text: 'Open now', detail: 'until 21:00' } })
      expect(screen.getByText('Open now until 21:00')).toBeInTheDocument()
      unmount()
      drawWith({ status: { open: false, text: 'Closed', detail: 'opens 07:00' } })
      expect(screen.getByText('Closed, opens 07:00')).toBeInTheDocument()
      cleanup()
      drawWith({})
      expect(screen.queryByText(/Open now|Closed/)).toBeNull()
    })

    it('orderLabel renames the order button, which still goes to the menu', () => {
      drawWith({ orderLabel: 'Start your order' })
      expect(screen.getByRole('link', { name: 'Start your order' })).toHaveAttribute('href', '/order')
      expect(screen.queryByRole('link', { name: 'Order now' })).toBeNull()
    })

    it('orderOnPhone={false} keeps the button for the desktop only; it is on both by default', () => {
      const { unmount } = drawWith({})
      const button = () => screen.getByRole('link', { name: 'Order now' })
      expect(cssFor(button().parentElement).replace(/\s+/g, '')).not.toContain('display:none')
      unmount()
      drawWith({ orderOnPhone: false })
      expect(cssFor(button().parentElement).replace(/\s+/g, '')).toContain('display:none')
    })

    it('menuLink={false} leaves out the app\'s menu, in the bar and in the phone\'s sheet; the page\'s own section links stay', async () => {
      drawWith({ menuLink: false, extraAnchors: { featured: 'Menu' } })
      expect(navLinks()).toEqual(['Menu', 'Our story', 'Gallery', 'Visit us'])
      expect(screen.getByRole('link', { name: 'Menu' })).toHaveAttribute('href', '#landing-featured')
      fireEvent.click(screen.getByRole('button', { name: 'Menu', hidden: true }))
      const sheet = await screen.findByRole('dialog')
      expect(within(sheet).getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(['#landing-featured', '#landing-about', '#landing-gallery', '#landing-visit'])
    })

    it('labels rename the links of the store\'s sections without taking the data check away', () => {
      drawWith({ labels: { gallery: 'Photos', visit: 'Visit' }, sectionKeys: ['gallery', 'visit'] })
      expect(navLinks()).toEqual(['Menu', 'Photos', 'Visit'])
      cleanup()
      useStoreLanding.mockReturnValue(landing({ ...BUSINESS, gallery: [] }))
      drawWith({ labels: { gallery: 'Photos' }, sectionKeys: ['gallery', 'visit'] })
      expect(navLinks()).toEqual(['Menu', 'Visit us'])
    })
  })

  it('Menu and Order now go to the menu: /order with a full website, / otherwise', () => {
    draw()
    expect(screen.getByRole('link', { name: 'Order now' })).toHaveAttribute('href', '/order')
    expect(within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', { name: 'Menu' })).toHaveAttribute('href', '/order')
  })

  it('a plain click goes to the menu inside the app, with no page load', () => {
    renderWithProviders(<><LandingHeader store='casa-lupita' /><Route render={({ location }) => <output>{location.pathname}</output>} /></>, { theme: fullWebsite() })
    expect(screen.getByRole('status')).toHaveTextContent('/')
    expect(fireEvent.click(screen.getByRole('link', { name: 'Order now' }))).toBe(false)
    expect(screen.getByRole('status')).toHaveTextContent('/order')
  })

  it('a section link scrolls to it without touching the history', () => {
    const target = document.createElement('section')
    target.id = 'landing-about'
    target.scrollIntoView = vi.fn()
    document.body.append(target)
    draw()
    expect(fireEvent.click(screen.getByRole('link', { name: 'Our story' }))).toBe(false)
    expect(target.scrollIntoView).toHaveBeenCalledTimes(1)
    target.remove()
  })

  describe('on a phone: the menu button and its sheet', () => {
    const openMenu = () => {
      const button = screen.getByRole('button', { name: 'Menu', hidden: true })
      fireEvent.click(button)
      return button
    }

    it('the button opens a sheet with the same links', async () => {
      draw()
      openMenu()
      const sheet = await screen.findByRole('dialog')
      expect(within(sheet).getAllByRole('link').map((link) => link.textContent)).toEqual(['Menu', 'Our story', 'Gallery', 'Visit us'])
    })

    it('Escape closes it and the focus returns to the button', async () => {
      draw()
      const button = openMenu()
      const sheet = await screen.findByRole('dialog')
      fireEvent.keyDown(sheet, { key: 'Escape' })
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
      expect(button).toHaveFocus()
    })

    it('the close button closes it', async () => {
      draw()
      openMenu()
      const sheet = await screen.findByRole('dialog')
      fireEvent.click(within(sheet).getByRole('button', { name: /close/i }))
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    })

    it('a modified click on a link of the sheet is left to the browser: no scroll, the sheet stays', async () => {
      const target = document.createElement('section')
      target.id = 'landing-gallery'
      target.scrollIntoView = vi.fn()
      document.body.append(target)
      draw()
      openMenu()
      const sheet = await screen.findByRole('dialog')
      expect(fireEvent.click(within(sheet).getByRole('link', { name: 'Gallery' }), { ctrlKey: true })).toBe(true)
      expect(screen.getByRole('dialog')).toBeInTheDocument()
      expect(target.scrollIntoView).not.toHaveBeenCalled()
      target.remove()
    })

    it('a link of the sheet closes it and then scrolls to its section', async () => {
      const target = document.createElement('section')
      target.id = 'landing-gallery'
      target.scrollIntoView = vi.fn()
      document.body.append(target)
      draw()
      openMenu()
      const sheet = await screen.findByRole('dialog')
      fireEvent.click(within(sheet).getByRole('link', { name: 'Gallery' }))
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
      await waitFor(() => expect(target.scrollIntoView).toHaveBeenCalledTimes(1))
      target.remove()
    })
  })
})
