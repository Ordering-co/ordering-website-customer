import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { Route } from 'react-router-dom'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../../../ui/src/styles/__tests__/themeTestUtils'
import { LandingPage } from '../../../index'
import { resetFranchiseStoresCache } from '../../../useFranchiseStores'
import { resetStoreLandingCache } from '../../../useStoreLanding'
import { business, franchiseFetch, franchiseStores, landingFetch, products, urlsOf } from '../../../__tests__/landingFixtures'
import classic from '../../../templates/classic'
import magazine from '../../../templates/magazine'
import menu from '../../../templates/menu'

// The home of a franchise (brand and my_store) in each of the three designs, as the page paints it: the real theme,
// page and sections over the fetch of the fixtures. The stores' reads are franchiseFetch's; the main store (id 100) is
// the fixtures' `business` (Casa Lupita), so what comes from it is known.
// Base UI forwards a pointer event to the radio's native input (jsdom has none)
if (!window.PointerEvent) window.PointerEvent = class PointerEvent extends MouseEvent {}

vi.mock('~components/contexts/ApiContext', async () => {
  const { api } = await import('../../../__tests__/landingFixtures')
  const pages = () => ({ get: () => Promise.resolve({ content: { error: false, result: [] } }) })
  return { useApi: () => [{ ...api, pages }] }
})

// the project's `order_types_allowed`, which the finder offers (the setup's configs, with the value a test can change; a
// stable tuple per value, as the real context's)
const allowed = vi.hoisted(() => {
  const state = { value: '1|2' }
  const tuples = {}
  const configs = () => (tuples[state.value] ??= [{ configs: { order_types_allowed: { value: state.value }, preorder_status_enabled: { value: '1' } } }])
  return { state, configs }
})
vi.mock('~components/contexts/ConfigContext', () => ({ useConfig: () => allowed.configs() }))

const TEMPLATES = ['classic', 'menu', 'magazine']
const BRAND = { logo: 'https://img.test/brand-logo.png', cover: 'https://img.test/brand-cover.jpg', headline: 'Lupita Group', story: 'Three generations of tacos.\nStill made by hand.' }

// `count` stores of a franchise: each with a phone, a point (a degree apart in latitude, so the nearest is known) and a city
const CITIES = ['Austin', 'Boston', 'Chicago', 'Denver', 'Eugene', 'Fresno', 'Gary', 'Houston', 'Irvine', 'Juneau', 'Katy', 'Laredo']
const storesOf = (count) => Array.from({ length: count }, (_, index) => ({
  id: 100 + index,
  name: `Store ${index + 1}`,
  slug: `store-${index + 1}`,
  address: `${index + 1} Main St, ${CITIES[index]}, TX`,
  location: { lat: 30 + index, lng: -95 },
  phone: `(555) 000-01${String(index).padStart(2, '0')}`,
  logo: null,
  header: null,
  open: true
}))

const franchiseTheme = ({ template, home, layout, brand, name = 'Taco Group', mutate } = {}) => themeWithValues((values) => {
  values.site = { ...values.site, mode: 'franchise', experience: 'full_website', franchise_id: 7, main_store: 100, name, ...(brand && { brand: { ...values.site.brand, ...brand } }) }
  if (template) values.components.landing.base.template = template
  if (home) values.components.landing.base.franchise_home = home
  if (layout) values.components.store_selector.base.layout = layout
  mutate?.(values)
})

// a meal deal and the categories the menu and deals reads need (the fixtures' fetch answers none); the sections whose
// prices are each store's, with what they show: the magazine's menu card (its "from" price) and the menu design's deals
const combo = { id: 61, name: 'Taco Combo', price: 19.99, images: 'https://img.test/combo.jpg', slug: 'taco-combo', category_id: 7, description: '1 Taco + 1 Side + 1 Drink' }
const categories = [{ id: 3, name: 'Tacos', rank: 1 }, { id: 4, name: 'Drinks', rank: 2 }, { id: 7, name: 'Meal Deals', rank: 3 }]
const withCategories = (read) => vi.fn(async (url) => (String(url).split('?')[0].endsWith('/categories')
  ? { ok: true, status: 200, json: async () => ({ error: false, result: categories }) }
  : read(url)))
const PRICED_SECTIONS = {
  magazine: { selector: '#landing-menu', name: 'Tacos', price: 'from $14.99' },
  menu: { selector: '#landing-deals', name: 'Taco Combo', price: '$19.99' }
}

const Where = () => <Route path='*' render={({ location }) => <output data-testid='where'>{location.pathname + location.search}</output>} />
const draw = (theme) => renderWithProviders(<><LandingPage /><Where /></>, { theme })
const heroOf = (container) => container.querySelector('[data-landing-section=hero]')
const locationsOf = (container) => container.querySelector('#landing-locations')
const settled = (container) => waitFor(() => expect(container.querySelector('[aria-busy]')).toBeNull())
// a click whose answer (the radio group's value) lands on a later microtask
const press = (element) => act(async () => {
  fireEvent.click(element)
  await new Promise((resolve) => setTimeout(resolve, 0))
})

// the browser's geolocation, which jsdom does not have
const geolocation = (getCurrentPosition) => Object.defineProperty(navigator, 'geolocation', { value: { getCurrentPosition }, configurable: true })
const position = (latitude, longitude) => vi.fn((ok) => ok({ coords: { latitude, longitude } }))
const denied = () => vi.fn((_ok, fail) => fail({ code: 1 }))

describe('the home of a franchise', () => {
  beforeEach(() => {
    resetFranchiseStoresCache()
    allowed.state.value = '1|2'
    global.fetch = franchiseFetch({ stores: storesOf(4) })
  })
  afterEach(() => {
    delete navigator.geolocation
    vi.restoreAllMocks()
  })

  it('each design\'s franchise map has the same keys, plus the brand\'s story where the design had none', () => {
    expect(Object.keys(classic.franchise).sort()).toEqual(['Footer', 'Header', 'OrderBar', 'about', 'app', 'faq', 'featured', 'gallery', 'hero', 'locations', 'reviews'])
    expect(Object.keys(magazine.franchise).sort()).toEqual(['Footer', 'Header', 'OrderBar', 'about', 'faq', 'featured', 'gallery', 'hero', 'locations', 'menu', 'reviews'])
    expect(Object.keys(menu.franchise).sort()).toEqual(['Footer', 'Header', 'OrderBar', 'about', 'deals', 'faq', 'featured', 'gallery', 'hero', 'locations'])
  })

  // the brand logo (the main store's, when the site wrote none) for the surface it is on
  describe('the brand logo by surface', () => {
    const logoOf = async (theme, store) => {
      resetStoreLandingCache()
      global.fetch = franchiseFetch({ stores: storesOf(4), business: { ...business, ...store } })
      const { container } = draw(theme)
      const hero = await waitFor(() => {
        const element = heroOf(container)
        expect(element).not.toHaveAttribute('aria-busy')
        return element
      })
      return within(hero).getByRole('img', { name: 'Taco Group' })
    }
    const light = () => franchiseTheme({ template: 'classic' })
    const plateOf = (image) => window.getComputedStyle(image.parentElement).backgroundColor

    it('asks the main store for logo_dark', async () => {
      await logoOf(light(), {})
      expect(global.fetch.mock.calls.some(([url]) => /\/business\/[^?]*\?params=[^&]*logo_dark/.test(String(url)))).toBe(true)
    })

    it('light: logo; dark: logo_dark; dark without it: logo on the light plate', async () => {
      expect(await logoOf(light(), { logo: 'https://img.test/l.png', logo_dark: 'https://img.test/d.png' })).toHaveAttribute('src', 'https://img.test/l.png')
      cleanup()
      expect(await logoOf(light().dark, { logo: 'https://img.test/l.png', logo_dark: 'https://img.test/d.png' })).toHaveAttribute('src', 'https://img.test/d.png')
      cleanup()
      const plain = await logoOf(light().dark, { logo: 'https://img.test/l.png', logo_dark: null })
      expect(plain).toHaveAttribute('src', 'https://img.test/l.png')
      expect(plateOf(plain)).not.toBe(window.getComputedStyle(plain.closest('[data-landing-section=hero]')).backgroundColor)
    })

    it('a brand logo the site wrote has no dark file: it is the brand\'s own, with the store\'s dark one ignored', async () => {
      const wrote = franchiseTheme({ template: 'classic', brand: BRAND }).dark
      expect(await logoOf(wrote, { logo_dark: 'https://img.test/d.png' })).toHaveAttribute('src', BRAND.logo)
    })

    it('a brand logo with its own dark file (site.brand.logo_dark): light the logo, dark the dark file, never the store\'s', async () => {
      const brand = { ...BRAND, logo_dark: 'https://img.test/brand-logo-dark.png' }
      const wrote = franchiseTheme({ template: 'classic', brand })
      expect(await logoOf(wrote, { logo_dark: 'https://img.test/d.png' })).toHaveAttribute('src', BRAND.logo)
      cleanup()
      expect(await logoOf(wrote.dark, { logo_dark: 'https://img.test/d.png' })).toHaveAttribute('src', brand.logo_dark)
    })

    it('a brand with only a dark file uses it on both surfaces, on a dark plate over a light one', async () => {
      const dark = 'https://img.test/brand-logo-dark.png'
      const wrote = franchiseTheme({ template: 'classic', brand: { ...BRAND, logo: '', logo_dark: dark } })
      const onLight = await logoOf(wrote, { logo: 'https://img.test/l.png' })
      expect(onLight).toHaveAttribute('src', dark)
      expect(plateOf(onLight)).not.toBe(window.getComputedStyle(onLight.closest('[data-landing-section=hero]')).backgroundColor)
      cleanup()
      expect(await logoOf(wrote.dark, {})).toHaveAttribute('src', dark)
    })
  })

  describe.each(TEMPLATES)('%s', (template) => {
    describe('brand (the default)', () => {
      it('a site that never chose a home is the brand home: the name, the main store\'s line and photo, the finder and the cards', async () => {
        const { container } = draw(franchiseTheme({ template }))
        const hero = await waitFor(() => {
          const element = heroOf(container)
          expect(element).not.toHaveAttribute('aria-busy')
          return element
        })
        expect(hero).toHaveAttribute('data-franchise-home', 'brand')
        expect(within(hero).getByRole('heading', { level: 1, name: 'Taco Group' })).toBeInTheDocument()
        expect(within(hero).getByText('Street tacos and bold Mexican plates, made daily')).toBeInTheDocument()
        // no brand content: the cover is the main store's photo, the logo its logo
        expect(hero.querySelector('img[src="https://img.test/header.jpg"]')).not.toBeNull()
        expect(within(hero).getByRole('img', { name: 'Taco Group' })).toHaveAttribute('src', 'https://img.test/logo.png')
        expect(within(hero).getByRole('search', { name: 'Find your Taco Group' })).toBeInTheDocument()
        expect(container.querySelectorAll('h1')).toHaveLength(1)
        const locations = await waitFor(() => {
          const element = locationsOf(container)
          expect(element).not.toBeNull()
          return element
        })
        expect(within(locations).getByRole('heading', { level: 2, name: 'Pick your Taco Group' })).toBeInTheDocument()
      })

      it.each([1, 4, 12])('with %i stores: the cards, one for each, and the count in the line under the title', async (count) => {
        global.fetch = franchiseFetch({ stores: storesOf(count) })
        const { container } = draw(franchiseTheme({ template }))
        const locations = await waitFor(() => {
          const element = locationsOf(container)
          expect(element).not.toBeNull()
          expect(within(element).getAllByRole('heading', { level: 3 })).toHaveLength(count)
          return element
        })
        expect(within(locations).getByText(count === 1 ? '1 location' : `${count} locations`)).toBeInTheDocument()
        expect(container.querySelector('[data-franchise-strip]')).toBeNull()
        expect(within(locations).getByRole('link', { name: 'Order here Store 1' })).toHaveAttribute('href', '/store/store-1')
        // the stores are read once for the page, and the cards are in the page once
        expect(urlsOf(global.fetch, '/businesses')).toHaveLength(1)
        expect(container.querySelectorAll('#landing-locations')).toHaveLength(1)
      })

      it('stores with no schedule are not told as open: the line is the count alone', async () => {
        const { container } = draw(franchiseTheme({ template }))
        const locations = await waitFor(() => {
          const element = locationsOf(container)
          expect(within(element).getAllByRole('heading', { level: 3 })).toHaveLength(4)
          return element
        })
        expect(within(locations).getByText('4 locations')).toBeInTheDocument()
      })

      it('says how many stores are open now, each by its own schedule and zone, before the count', async () => {
        // 18:00 UTC: Houston (Downtown) is open until 9 pm, Tokyo (Katy) closed, Tomball has no schedule
        vi.useFakeTimers({ toFake: ['Date'] })
        vi.setSystemTime(new Date('2026-11-18T18:00:00Z'))
        try {
          global.fetch = franchiseFetch()
          const { container } = draw(franchiseTheme({ template }))
          const locations = await waitFor(() => {
            const element = locationsOf(container)
            expect(within(element).getAllByRole('heading', { level: 3 })).toHaveLength(3)
            return element
          })
          expect(within(locations).getByText('1 open now · 3 locations')).toBeInTheDocument()
        } finally {
          vi.useRealTimers()
        }
      })

      it('the brand\'s own content is what is told: headline, cover, logo, and its story; the line under the name stays the store\'s', async () => {
        const { container } = draw(franchiseTheme({ template, brand: BRAND }))
        const hero = await waitFor(() => {
          const element = heroOf(container)
          expect(element).not.toHaveAttribute('aria-busy')
          return element
        })
        expect(within(hero).getByRole('heading', { level: 1, name: 'Lupita Group' })).toBeInTheDocument()
        expect(hero.querySelector('img[src="https://img.test/brand-cover.jpg"]')).not.toBeNull()
        expect(hero.querySelector('img[src="https://img.test/header.jpg"]')).toBeNull()
        expect(within(hero).getByRole('img', { name: 'Taco Group' })).toHaveAttribute('src', 'https://img.test/brand-logo.png')
        expect(within(hero).getByText('Street tacos and bold Mexican plates, made daily')).toBeInTheDocument()
        // the finder calls the brand by its name, not by the headline
        expect(within(hero).getByRole('search', { name: 'Find your Taco Group' })).toBeInTheDocument()
        expect(await screen.findByText(/Three generations of tacos\./)).toBeInTheDocument()
        expect(screen.getByText(/Still made by hand\./)).toBeInTheDocument()
        expect(screen.queryByText(/Handmade corn tortillas/)).toBeNull()
      })

      it('field by field: only what the site wrote replaces the store\'s, and an empty one falls back', async () => {
        const { container } = draw(franchiseTheme({ template, brand: { headline: 'Lupita Group' } }))
        const hero = await waitFor(() => {
          const element = heroOf(container)
          expect(element).not.toHaveAttribute('aria-busy')
          return element
        })
        expect(within(hero).getByRole('heading', { level: 1, name: 'Lupita Group' })).toBeInTheDocument()
        // the cover, the logo and the story are still the main store's
        expect(hero.querySelector('img[src="https://img.test/header.jpg"]')).not.toBeNull()
        expect(within(hero).getByRole('img', { name: 'Taco Group' })).toHaveAttribute('src', 'https://img.test/logo.png')
        expect(await screen.findByText(/Handmade corn tortillas/)).toBeInTheDocument()
      })

      it('the site\'s name is the headline of a site with no brand content, and the store\'s name when the site has no name', async () => {
        const { container } = draw(franchiseTheme({ template, name: '' }))
        const hero = await waitFor(() => {
          const element = heroOf(container)
          expect(element).not.toHaveAttribute('aria-busy')
          return element
        })
        expect(within(hero).getByRole('heading', { level: 1, name: 'Casa Lupita' })).toBeInTheDocument()
        expect(within(hero).getByRole('search', { name: 'Find your Casa Lupita' })).toBeInTheDocument()
      })

      it('without a cover the hero has no block for it and nothing is broken: the copy has the width', async () => {
        global.fetch = franchiseFetch({ stores: storesOf(4), business: { ...business, header: null, logo: null, about: '' } })
        const { container } = draw(franchiseTheme({ template }))
        const hero = await waitFor(() => {
          const element = heroOf(container)
          expect(element).not.toHaveAttribute('aria-busy')
          return element
        })
        expect(hero.querySelector('img')).toBeNull()
        expect(within(hero).getByRole('heading', { level: 1, name: 'Taco Group' })).toBeInTheDocument()
        expect(within(hero).getByRole('search')).toBeInTheDocument()
      })

      it('a cover that does not load is taken away, so there is no hole', async () => {
        const { container } = draw(franchiseTheme({ template }))
        const hero = await waitFor(() => {
          const element = heroOf(container)
          expect(element).not.toHaveAttribute('aria-busy')
          return element
        })
        fireEvent.error(hero.querySelector('img[src="https://img.test/header.jpg"]'))
        expect(hero.querySelector('img[src="https://img.test/header.jpg"]')).toBeNull()
        expect(within(hero).getByRole('heading', { level: 1 })).toBeInTheDocument()
      })

      it('while the stores load the hero is its skeleton under the site\'s name, with no finder yet', () => {
        const { container } = draw(franchiseTheme({ template }))
        expect(heroOf(container)).toHaveAttribute('aria-busy', 'true')
        expect(screen.getByRole('heading', { level: 1, name: 'Taco Group' })).toBeInTheDocument()
        expect(container.querySelector('[data-franchise-finder]')).toBeNull()
      })

      it('the favorite dishes are a showcase without prices, and "my store" keeps them', async () => {
        const first = draw(franchiseTheme({ template }))
        await waitFor(() => expect(within(first.container.querySelector('#landing-featured')).getAllByText('Birria Tacos').length).toBeGreaterThan(0))
        await settled(first.container)
        expect(within(first.container.querySelector('#landing-featured')).queryByText('$14.99')).toBeNull()
        first.unmount()
        resetFranchiseStoresCache()
        const second = draw(franchiseTheme({ template, home: 'my_store' }))
        await waitFor(() => expect(within(second.container.querySelector('#landing-featured')).getAllByText('$14.99').length).toBeGreaterThan(0))
      })

      // the magazine's printed menu and the menu design's meal deals are showcases too: no price on the brand home, "my store" keeps it
      it.runIf(template in PRICED_SECTIONS)('its menu card or meal deals go without prices, and "my store" keeps them', async () => {
        const { selector, name, price } = PRICED_SECTIONS[template]
        const section = (view) => view.container.querySelector(selector)
        global.fetch = withCategories(franchiseFetch({ stores: storesOf(4), products: [...products, combo] }))
        const first = draw(franchiseTheme({ template }))
        await waitFor(() => expect(section(first)?.textContent).toContain(name))
        await settled(first.container)
        expect(section(first).textContent).not.toContain('$')
        // the way to the menu stays: only the price goes
        expect(within(section(first)).getAllByRole('link').length).toBeGreaterThan(0)
        first.unmount()
        resetFranchiseStoresCache()
        const second = draw(franchiseTheme({ template, home: 'my_store' }))
        await waitFor(() => expect(section(second)?.textContent).toContain(price))
      })

      it('the story is the brand\'s (the main store\'s about when the site wrote none); "my store" keeps the store\'s', async () => {
        const first = draw(franchiseTheme({ template }))
        expect(await screen.findByText(/Handmade corn tortillas/)).toBeInTheDocument()
        first.unmount()
        resetFranchiseStoresCache()
        draw(franchiseTheme({ template, home: 'my_store', brand: BRAND }))
        await waitFor(() => expect(screen.getByRole('button', { name: 'Use my location' })).toBeInTheDocument())
        await waitFor(() => expect(screen.queryByText(/Three generations of tacos\./)).toBeNull())
        // the menu design has no story on "my store"; the other two tell the store's
        if (template === 'menu') expect(screen.queryByText(/Handmade corn tortillas/)).toBeNull()
        else expect(await screen.findByText(/Handmade corn tortillas/)).toBeInTheDocument()
      })

      describe('the layout of the store selector', () => {
        it('cards: the design\'s own "Our locations" is not painted again', async () => {
          const { container } = draw(franchiseTheme({ template, layout: 'cards' }))
          await waitFor(() => expect(locationsOf(container)).not.toBeNull())
          await settled(container)
          // (the footer has its own "Our locations" column: the page's content is `main`)
          expect(within(container.querySelector('main')).queryByRole('heading', { level: 2, name: 'Our locations' })).toBeNull()
          expect(within(container.querySelector('main')).getByRole('heading', { level: 2, name: 'Pick your Taco Group' })).toBeInTheDocument()
        })

        it.each(['nearest', 'steps', 'list_map'])('%s: a strip of the locations under the hero, with up to five cities and the way to the selector; the section stays where the design has it', async (layout) => {
          global.fetch = franchiseFetch({ stores: storesOf(12) })
          const { container } = draw(franchiseTheme({ template, layout }))
          const strip = await waitFor(() => {
            const element = container.querySelector('[data-franchise-strip]')
            expect(element).not.toBeNull()
            return element
          })
          expect(within(strip).getByText('12 locations')).toBeInTheDocument()
          expect(within(strip).getByText('Austin · Boston · Chicago · Denver · Eugene')).toBeInTheDocument()
          expect(within(strip).getByRole('link', { name: 'See all locations' })).toHaveAttribute('href', '/order')
          // the strip is under the hero; the design's section keeps its title and every card
          expect(heroOf(container).compareDocumentPosition(strip) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
          const locations = await waitFor(() => {
            const element = locationsOf(container)
            expect(within(element).getAllByRole('heading', { level: 3 })).toHaveLength(12)
            return element
          })
          expect(within(locations).getByRole('heading', { level: 2, name: 'Our locations' })).toBeInTheDocument()
        })

        it('the strip\'s link opens the selector inside the app', async () => {
          const { container } = draw(franchiseTheme({ template, layout: 'nearest' }))
          const link = await waitFor(() => within(container.querySelector('[data-franchise-strip]')).getByRole('link', { name: 'See all locations' }))
          fireEvent.click(link)
          expect(screen.getByTestId('where')).toHaveTextContent('/order')
        })

        it.each(['nearest', 'steps', 'list_map'])('%s: one store still has its strip, "1 location" and the way to the selector', async (layout) => {
          global.fetch = franchiseFetch({ stores: storesOf(1) })
          const { container } = draw(franchiseTheme({ template, layout }))
          await waitFor(() => expect(within(locationsOf(container)).getAllByRole('heading', { level: 3 })).toHaveLength(1))
          const strip = await waitFor(() => {
            const element = container.querySelector('[data-franchise-strip]')
            expect(element).not.toBeNull()
            return element
          })
          expect(within(strip).getByText('1 location')).toBeInTheDocument()
          expect(within(strip).getByRole('link', { name: 'See all locations' })).toHaveAttribute('href', '/order')
        })

        it('while the stores load the strip is a bar of its own', () => {
          global.fetch = vi.fn(() => new Promise(() => {}))
          const { container } = draw(franchiseTheme({ template, layout: 'nearest' }))
          expect(container.querySelector('[data-franchise-strip][aria-busy="true"]')).not.toBeNull()
        })
      })

      describe('the stores that fail or that are not there', () => {
        it('cards: the message and its Retry, which asks again; the brand goes on', async () => {
          let attempts = 0
          global.fetch = franchiseFetch({ stores: () => (attempts++ === 0 ? new Error('boom') : storesOf(4)) })
          const { container } = draw(franchiseTheme({ template }))
          const alert = await screen.findByRole('alert')
          expect(locationsOf(container).contains(alert)).toBe(true)
          expect(alert).toHaveTextContent("We couldn't load the stores")
          expect(within(heroOf(container)).getByRole('heading', { level: 1, name: 'Taco Group' })).toBeInTheDocument()
          expect(within(heroOf(container)).queryByRole('alert')).toBeNull()
          fireEvent.click(within(alert).getByRole('button', { name: 'Retry' }))
          await waitFor(() => expect(within(locationsOf(container)).getByRole('heading', { level: 3, name: 'Store 4' })).toBeInTheDocument())
          expect(screen.queryByRole('alert')).toBeNull()
        })

        it('the main store\'s read failing with a headline on the brand: the hero keeps the finder and says so, with its own Retry', async () => {
          let attempts = 0
          global.fetch = franchiseFetch({ business: () => (attempts++ === 0 ? new Error('boom') : business) })
          const { container } = draw(franchiseTheme({ template }))
          const hero = () => within(heroOf(container))
          const alert = await waitFor(() => hero().getByRole('alert'))
          expect(alert).toHaveTextContent('We could not load this restaurant.')
          expect(hero().getByRole('heading', { level: 1, name: 'Taco Group' })).toBeInTheDocument()
          expect(hero().getByRole('search', { name: 'Find your Taco Group' })).toBeInTheDocument()
          fireEvent.click(within(alert).getByRole('button', { name: 'Retry' }))
          await waitFor(() => expect(hero().queryByRole('alert')).toBeNull())
          expect(hero().getByRole('search', { name: 'Find your Taco Group' })).toBeInTheDocument()
        })

        it('the strip layouts: one message with one Retry (the design\'s section\'s), not two', async () => {
          global.fetch = franchiseFetch({ stores: new Error('down') })
          const { container } = draw(franchiseTheme({ template, layout: 'nearest' }))
          await screen.findByRole('alert')
          await settled(container)
          expect(screen.getAllByRole('alert')).toHaveLength(1)
          expect(screen.getAllByRole('button', { name: 'Retry' })).toHaveLength(1)
        })

        it('the strip layouts with the section hidden: the strip carries the message and the Retry', async () => {
          global.fetch = franchiseFetch({ stores: new Error('down') })
          const { container } = draw(franchiseTheme({
            template,
            layout: 'nearest',
            mutate: (values) => { values.pages.landing = { footer: null, sections: [{ key: 'hero', visible: true }, { key: 'locations', visible: false }] } }
          }))
          const strip = await waitFor(() => {
            const element = container.querySelector('[data-franchise-strip]')
            expect(element).not.toBeNull()
            expect(within(element).getByRole('alert')).toHaveTextContent("We couldn't load the stores")
            return element
          })
          expect(within(strip).getByRole('button', { name: 'Retry' })).toBeInTheDocument()
        })

        it.each(['cards', 'nearest'])('%s: a franchise with no stores paints the brand and no store at all', async (layout) => {
          global.fetch = franchiseFetch({ stores: [] })
          const { container } = draw(franchiseTheme({ template, layout }))
          await waitFor(() => expect(urlsOf(global.fetch, '/businesses')).toHaveLength(1))
          await settled(container)
          expect(screen.getByRole('heading', { level: 1, name: 'Taco Group' })).toBeInTheDocument()
          expect(container.querySelector('[data-franchise-finder]')).not.toBeNull()
          expect(container.querySelector('#landing-locations, [data-franchise-strip]')).toBeNull()
          expect(screen.queryByRole('alert')).toBeNull()
        })
      })

      it('a store with phone orders only has only Call and its label in the cards; a closed one offers Preorder', async () => {
        global.fetch = franchiseFetch({ stores: franchiseStores.map((store) => (store.id === 2 ? { ...store, online_ordering: false } : store)) })
        const { container } = draw(franchiseTheme({ template }))
        const locations = await waitFor(() => {
          const element = locationsOf(container)
          expect(element).not.toBeNull()
          expect(within(element).getAllByRole('heading', { level: 3 })).toHaveLength(3)
          return element
        })
        expect(within(locations).getByRole('link', { name: 'Call Downtown' })).toHaveAttribute('href', 'tel:7135550100')
        expect(within(locations).queryByRole('link', { name: /Order here Downtown|Preorder Downtown/ })).toBeNull()
        expect(within(locations).getByText('Phone orders only')).toBeInTheDocument()
        expect(within(locations).getByRole('link', { name: /^Preorder for \d{1,2}:\d{2}.* Katy$/ })).toBeInTheDocument()
      })

      it('the header\'s "Our locations" link finds the cards', async () => {
        const { container } = draw(franchiseTheme({ template }))
        const link = await waitFor(() => within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', { name: 'Our locations' }))
        await waitFor(() => expect(locationsOf(container)).not.toBeNull())
        expect(link).toHaveAttribute('href', `#${locationsOf(container).id}`)
      })

      it('a theme that hides the locations hides the cards too', async () => {
        const { container } = draw(franchiseTheme({
          template,
          mutate: (values) => { values.pages.landing = { footer: null, sections: [{ key: 'hero', visible: true }, { key: 'locations', visible: false }] } }
        }))
        await waitFor(() => expect(heroOf(container)).not.toHaveAttribute('aria-busy'))
        await settled(container)
        expect(locationsOf(container)).toBeNull()
      })
    })

    describe('the finder', () => {
      const finder = async (extra) => {
        const view = draw(franchiseTheme({ template, ...extra }))
        const box = await waitFor(() => {
          const element = view.container.querySelector('[data-franchise-finder]')
          expect(element).not.toBeNull()
          return element
        })
        return { ...view, box: within(box) }
      }

      it('Delivery or Pickup (a radio group, Delivery first), an address or ZIP with its name, Find and Use my location', async () => {
        const { box } = await finder()
        expect(box.getByRole('radiogroup', { name: 'How do you want your order?' })).toBeInTheDocument()
        expect(box.getByRole('radio', { name: 'Delivery' })).toBeChecked()
        expect(box.getByRole('radio', { name: 'Pickup' })).not.toBeChecked()
        expect(box.getByRole('textbox', { name: 'Enter your address or ZIP' })).toBeInTheDocument()
        expect(box.getByRole('button', { name: 'Find' })).toHaveAttribute('type', 'submit')
        expect(box.getByRole('button', { name: 'Use my location' })).toBeInTheDocument()
      })

      it('asks nothing of the browser until Use my location is pressed', async () => {
        const getCurrentPosition = position(30, -95)
        geolocation(getCurrentPosition)
        const { box } = await finder()
        await waitFor(() => expect(box.getByRole('button', { name: 'Find' })).toBeInTheDocument())
        expect(getCurrentPosition).not.toHaveBeenCalled()
      })

      it('Find goes to the selector with the type chosen and the text typed (this project has no Mapbox token, so there is no point to add)', async () => {
        const { box } = await finder()
        await press(box.getByRole('radio', { name: 'Pickup' }))
        expect(box.getByRole('radio', { name: 'Pickup' })).toBeChecked()
        expect(box.getByRole('radio', { name: 'Delivery' })).not.toBeChecked()
        fireEvent.change(box.getByRole('textbox', { name: 'Enter your address or ZIP' }), { target: { value: '77375' } })
        fireEvent.click(box.getByRole('button', { name: 'Find' }))
        await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent(/^\/order\?order_type=2&address=77375$/))
      })

      it('Find with the field empty goes to the selector as well (a form submitted by Enter too)', async () => {
        const { box } = await finder()
        fireEvent.submit(box.getByRole('textbox', { name: 'Enter your address or ZIP' }).closest('form'))
        await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent(/^\/order\?order_type=1$/))
      })

      it.each([
        ['1|3', /^\/order\?order_type=1$/],
        ['3|4', /^\/order$/],
        ['', /^\/order$/]
      ])('with the types allowed "%s" there is no Delivery/Pickup group (one option or none) and the finder sends what is left', async (value, where) => {
        allowed.state.value = value
        const { box } = await finder()
        expect(box.queryByRole('radiogroup')).toBeNull()
        expect(box.queryByRole('radio')).toBeNull()
        fireEvent.submit(box.getByRole('textbox', { name: 'Enter your address or ZIP' }).closest('form'))
        await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent(where))
      })

      it('with Pickup alone the group is not there either, and Pickup is the type', async () => {
        allowed.state.value = '2'
        const { box } = await finder()
        expect(box.queryByRole('radiogroup')).toBeNull()
        fireEvent.submit(box.getByRole('textbox', { name: 'Enter your address or ZIP' }).closest('form'))
        await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent(/^\/order\?order_type=2$/))
      })

      it('Use my location goes to the selector with the position', async () => {
        const getCurrentPosition = position(30.5, -95.25)
        geolocation(getCurrentPosition)
        const { box } = await finder()
        fireEvent.click(box.getByRole('button', { name: 'Use my location' }))
        await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/order?order_type=1&lat=30.5&lng=-95.25'))
        expect(getCurrentPosition).toHaveBeenCalledTimes(1)
      })

      it('without permission, or without geolocation, it goes to the selector anyway', async () => {
        geolocation(denied())
        const first = await finder()
        fireEvent.click(first.box.getByRole('button', { name: 'Use my location' }))
        await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent(/^\/order\?order_type=1$/))
        first.unmount()
        delete navigator.geolocation
        resetFranchiseStoresCache()
        const second = await finder()
        await press(second.box.getByRole('radio', { name: 'Pickup' }))
        fireEvent.click(second.box.getByRole('button', { name: 'Use my location' }))
        await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent(/^\/order\?order_type=2$/))
      })
    })

    describe('my_store (the visitor\'s store first)', () => {
      const myStore = (extra) => franchiseTheme({ template, home: 'my_store', ...extra })

      it('with no remembered store it asks for the location: "Find your …", the notice, the button and the link to the selector; the rest of the page is the design\'s', async () => {
        const { container } = draw(myStore())
        const hero = await waitFor(() => {
          const element = heroOf(container)
          expect(element).not.toHaveAttribute('aria-busy')
          return element
        })
        expect(hero).toHaveAttribute('data-franchise-home', 'my_store')
        expect(within(hero).getByRole('heading', { level: 1, name: 'Find your Taco Group' })).toBeInTheDocument()
        expect(within(hero).getByText("Share your location and we'll show the 3 nearest.")).toBeInTheDocument()
        expect(within(hero).getByRole('button', { name: 'Use my location' })).toBeInTheDocument()
        expect(within(hero).getByRole('link', { name: 'Enter an address or ZIP' })).toHaveAttribute('href', '/order')
        expect(container.querySelector('[data-franchise-finder]')).toBeNull()
        expect(container.querySelectorAll('h1')).toHaveLength(1)
        // the design's own locations, where it has them (no brand cards in the hero)
        const locations = await waitFor(() => {
          const element = locationsOf(container)
          expect(element).not.toBeNull()
          return element
        })
        expect(within(locations).getByRole('heading', { level: 2, name: 'Our locations' })).toBeInTheDocument()
      })

      it.each([1, 4, 12])('the first render is the same for %i stores, and the browser is not asked until the button is pressed', async (count) => {
        global.fetch = franchiseFetch({ stores: storesOf(count) })
        const getCurrentPosition = position(30, -95)
        geolocation(getCurrentPosition)
        const { container } = draw(myStore())
        await waitFor(() => expect(within(heroOf(container)).getByRole('button', { name: 'Use my location' })).toBeInTheDocument())
        expect(container.querySelector('[data-franchise-nearest]')).toBeEmptyDOMElement()
        expect(getCurrentPosition).not.toHaveBeenCalled()
      })

      it.each([[1, 'the nearest'], [2, 'the nearest'], [3, 'the 3 nearest'], [12, 'the 3 nearest']])('with %i stores the notice promises %s', async (count, promise) => {
        global.fetch = franchiseFetch({ stores: storesOf(count) })
        const { container } = draw(myStore())
        const hero = () => within(heroOf(container))
        await waitFor(() => expect(hero().getByText(new RegExp(`we'll show ${promise}\\.$`))).toBeInTheDocument())
      })

      it('Use my location puts the nearest store in the hero as the remembered one is, and the other two of the three nearest are cards under it with their distance', async () => {
        global.fetch = franchiseFetch({ stores: storesOf(12) })
        // a point next to Store 3 (30+2 degrees of latitude): Store 3, then 2 and 4 (one degree away each; the list's order breaks the tie)
        geolocation(position(32, -95))
        const { container } = draw(myStore())
        const hero = () => within(heroOf(container))
        fireEvent.click(await waitFor(() => hero().getByRole('button', { name: 'Use my location' })))
        const nearest = await waitFor(() => {
          const element = container.querySelector('[data-franchise-nearest]')
          // the stores' names are the h2 under the hero's h1: the hero's store and its two cards
          expect(within(element).getAllByRole('heading', { level: 2 })).toHaveLength(3)
          return element
        })
        expect(within(nearest).getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual(['Store 3', 'Store 2', 'Store 4'])
        expect(hero().getByRole('heading', { level: 1, name: 'Your Taco Group' })).toBeInTheDocument()
        // the hero's store: address, state, Start order (its own page), Change store (the selector) and Call
        const yourStore = container.querySelector('[data-franchise-your-store]')
        expect(within(yourStore).getByRole('heading', { level: 2, name: 'Store 3' })).toBeInTheDocument()
        expect(within(yourStore).getByText('3 Main St, Chicago, TX')).toBeInTheDocument()
        expect(within(yourStore).getByRole('link', { name: 'Start order' })).toHaveAttribute('href', '/store/store-3')
        expect(within(yourStore).getByRole('link', { name: 'Change store' })).toHaveAttribute('href', '/order')
        expect(within(yourStore).getByRole('link', { name: 'Call Store 3' })).toHaveAttribute('href', 'tel:5550000102')
        // the others are the cards, with their distance and no card for the hero's store
        const cards = within(nearest).getAllByRole('listitem')
        expect(cards).toHaveLength(2)
        cards.forEach((card) => expect(card).toHaveTextContent(/\d+(\.\d+)? mi/))
        expect(within(nearest).getByRole('link', { name: 'Order here Store 2' })).toHaveAttribute('href', '/store/store-2')
        expect(within(nearest).queryByRole('link', { name: 'Order here Store 3' })).toBeNull()
        expect(hero().queryByRole('button', { name: 'Use my location' })).toBeNull()
      })

      it('with one store that store takes the hero and nothing is under it', async () => {
        global.fetch = franchiseFetch({ stores: storesOf(1) })
        geolocation(position(30, -95))
        const { container } = draw(myStore())
        fireEvent.click(await waitFor(() => within(heroOf(container)).getByRole('button', { name: 'Use my location' })))
        const yourStore = await waitFor(() => {
          const element = container.querySelector('[data-franchise-your-store]')
          expect(element).not.toBeNull()
          return element
        })
        expect(within(yourStore).getByRole('heading', { level: 2, name: 'Store 1' })).toBeInTheDocument()
        expect(container.querySelectorAll('[data-franchise-nearest] h2')).toHaveLength(1)
        expect(container.querySelector('[data-franchise-nearest] ul')).toBeNull()
      })

      it('the nearest cards and the design\'s own locations are one page: no id twice', async () => {
        geolocation(position(30, -95))
        const { container } = draw(myStore())
        fireEvent.click(await waitFor(() => within(heroOf(container)).getByRole('button', { name: 'Use my location' })))
        await waitFor(() => expect(container.querySelectorAll('[data-franchise-nearest] h2')).toHaveLength(3))
        await waitFor(() => expect(locationsOf(container)).not.toBeNull())
        const ids = [...container.querySelectorAll('[id]')].map((element) => element.id)
        expect(ids.filter((id, index) => ids.indexOf(id) !== index)).toEqual([])
      })

      it('with a store that takes phone orders only among the nearest it has Call and its label', async () => {
        global.fetch = franchiseFetch({ stores: storesOf(4).map((store) => (store.id === 100 ? { ...store, online_ordering: false } : store)) })
        geolocation(position(30, -95))
        const { container } = draw(myStore())
        fireEvent.click(await waitFor(() => within(heroOf(container)).getByRole('button', { name: 'Use my location' })))
        const nearest = await waitFor(() => {
          const element = container.querySelector('[data-franchise-nearest]')
          expect(within(element).getAllByRole('heading', { level: 2 })).toHaveLength(3)
          return element
        })
        expect(within(nearest).getByRole('link', { name: 'Call Store 1' })).toHaveAttribute('href', 'tel:5550000100')
        expect(within(nearest).getByText('Phone orders only')).toBeInTheDocument()
        expect(within(nearest).queryByRole('link', { name: 'Order here Store 1' })).toBeNull()
      })

      it.each([
        ['without permission', () => geolocation(denied())],
        ['without geolocation', () => delete navigator.geolocation]
      ])('%s: a message and the way to the selector, no cards', async (_name, setup) => {
        setup()
        const { container } = draw(myStore())
        const hero = () => within(heroOf(container))
        fireEvent.click(await waitFor(() => hero().getByRole('button', { name: 'Use my location' })))
        expect(await hero().findByText(/We couldn't find your nearest locations/)).toBeInTheDocument()
        expect(hero().getByRole('link', { name: 'Enter an address or ZIP' })).toHaveAttribute('href', '/order')
        expect(container.querySelector('[data-franchise-nearest] h2')).toBeNull()
      })

      it('stores with no point cannot be ranked: the same message', async () => {
        global.fetch = franchiseFetch({ stores: storesOf(4).map((store) => ({ ...store, location: null })) })
        geolocation(position(30, -95))
        const { container } = draw(myStore())
        fireEvent.click(await waitFor(() => within(heroOf(container)).getByRole('button', { name: 'Use my location' })))
        expect(await within(heroOf(container)).findByText(/We couldn't find your nearest locations/)).toBeInTheDocument()
      })

      it('if the stores fail to load the answer is their message and Retry; with them back the nearest appear', async () => {
        let attempts = 0
        global.fetch = franchiseFetch({ stores: () => (attempts++ === 0 ? new Error('boom') : storesOf(4)) })
        geolocation(position(30, -95))
        const { container } = draw(myStore())
        fireEvent.click(await waitFor(() => within(heroOf(container)).getByRole('button', { name: 'Use my location' })))
        const nearest = () => within(container.querySelector('[data-franchise-nearest]'))
        const alert = await nearest().findByRole('alert')
        fireEvent.click(within(alert).getAllByRole('button', { name: 'Retry' })[0])
        await waitFor(() => expect(nearest().getAllByRole('heading', { level: 2 })).toHaveLength(3))
      })

      it('while the brand\'s name is still to come (no site name) it is a skeleton under no title', () => {
        const { container } = draw(myStore({ name: '' }))
        expect(heroOf(container)).toHaveAttribute('aria-busy', 'true')
        expect(container.querySelector('[data-franchise-home=my_store] button')).toBeNull()
      })

      it('with the site\'s name there is nothing to wait for: the hero is there at once, as the server paints it', () => {
        const { container } = draw(myStore())
        expect(heroOf(container)).not.toHaveAttribute('aria-busy')
        expect(within(heroOf(container)).getByRole('heading', { level: 1, name: 'Find your Taco Group' })).toBeInTheDocument()
      })
    })
  })

  it('magazine: the brand\'s story is still told when the main store\'s data is missing; without a story there is no section', async () => {
    global.fetch = franchiseFetch({ business: new Error('down') })
    const { container, unmount } = draw(franchiseTheme({ template: 'magazine', brand: BRAND }))
    const about = await waitFor(() => {
      const element = container.querySelector('#landing-about')
      expect(element).not.toBeNull()
      return element
    })
    expect(within(about).getByText('Three generations of tacos.')).toBeInTheDocument()
    expect(within(about).getByText('Still made by hand.')).toBeInTheDocument()
    unmount()
    resetFranchiseStoresCache()
    const bare = draw(franchiseTheme({ template: 'magazine' }))
    await waitFor(() => expect(screen.getAllByRole('alert').length).toBeGreaterThan(0))
    expect(bare.container.querySelector('#landing-about')).toBeNull()
  })

  describe('one store', () => {
    const oneStoreTheme = () => themeWithValues((values) => {
      values.site = { ...values.site, mode: 'single_store', experience: 'full_website', business_slug: 'casa-lupita', name: 'Casa Lupita' }
      values.components.landing.base.template = 'classic'
    })

    it('has no finder and no brand home: it is the store\'s page as it was', async () => {
      global.fetch = landingFetch()
      const { container } = renderWithProviders(<LandingPage />, { theme: oneStoreTheme() })
      await waitFor(() => expect(screen.getByRole('heading', { level: 1, name: 'Casa Lupita' })).toBeInTheDocument())
      await waitFor(() => expect(container.querySelector('[aria-busy]')).toBeNull())
      expect(container.querySelector('[data-franchise-home], [data-franchise-finder], [data-franchise-strip]')).toBeNull()
      expect(screen.queryByText(/^Find your|^Pick your/)).toBeNull()
      expect(urlsOf(global.fetch, '/businesses')).toHaveLength(0)
    })

    it.each([['classic', classic], ['menu', menu], ['magazine', magazine]])('%s: its map is not the franchise\'s (the hero is not the franchise home)', (_name, design) => {
      expect(design.single_store.hero).not.toBe(design.franchise.hero)
      expect(Object.keys(design.single_store)).toContain('visit')
    })
  })
})
