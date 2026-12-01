import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../../../ui/src/styles/__tests__/themeTestUtils'
import { BOTTOM_NAV_COVER, BOTTOM_NAV_DOCKED } from '../../../../../ui/src/components/NavigationBar/styles'
import { resetStoreLandingCache } from '../../../useStoreLanding'
import { business, fullWebsiteTheme, landingFetch } from '../../../__tests__/landingFixtures'
import { DishCard } from '../DishCard'
import { LandingHeroMedia } from '../LandingHeroMedia'
import { LogoPlate } from '../LogoPlate'
import { PhoneOrderBar } from '../PhoneOrderBar'

vi.mock('~components/contexts/ApiContext', async () => {
  const { api } = await import('../../../__tests__/landingFixtures')
  return { useApi: () => [api] }
})
const configState = vi.hoisted(() => ({ configs: {} }))
vi.mock('~components/contexts/ConfigContext', () => ({ useConfig: () => [configState] }))

describe('LogoPlate', () => {
  it('a logo on its own plate: the image is named by the store and the plate has its own surface', () => {
    const { container } = renderWithProviders(<LogoPlate logo='https://img.test/logo.png' name='Casa Lupita' />, { theme: fullWebsiteTheme() })
    const image = screen.getByAltText('Casa Lupita')
    expect(image).toHaveAttribute('src', 'https://img.test/logo.png')
    expect(container.firstChild).toContainElement(image)
    expect(container.firstChild.tagName).toBe('DIV')
  })

  it('without a logo the plate holds the name', () => {
    const { container } = renderWithProviders(<LogoPlate name='Casa Lupita' />, { theme: fullWebsiteTheme() })
    expect(container.querySelector('img')).toBeNull()
    expect(container).toHaveTextContent('Casa Lupita')
  })

  it('the name is an atomic inline box, so the underline of the link around the plate does not enter it', () => {
    renderWithProviders(<LogoPlate name='Casa Lupita' />, { theme: fullWebsiteTheme() })
    expect(screen.getByText('Casa Lupita')).toHaveStyle({ display: 'inline-block' })
  })

  it('a logo that does not load leaves the name', () => {
    const { container } = renderWithProviders(<LogoPlate logo='https://img.test/broken.png' name='Casa Lupita' />, { theme: fullWebsiteTheme() })
    fireEvent.error(screen.getByAltText('Casa Lupita'))
    expect(container.querySelector('img')).toBeNull()
    expect(container).toHaveTextContent('Casa Lupita')
  })
})

describe('LandingHeroMedia', () => {
  it('the photo in a block of its own, decorative, with no text over it', () => {
    const { container } = renderWithProviders(<LandingHeroMedia photo='https://img.test/header.jpg' ratio='16 / 9' eager />, { theme: fullWebsiteTheme() })
    const image = container.querySelector('img')
    expect(image).toHaveAttribute('src', 'https://img.test/header.jpg')
    expect(image).toHaveAttribute('alt', '')
    expect(image).toHaveAttribute('loading', 'eager')
    expect(container.firstChild.textContent).toBe('')
    expect(container.firstChild.children).toHaveLength(1)
  })

  it('reserves its shape before the photo loads (aspect-ratio on the block)', () => {
    const { container } = renderWithProviders(<LandingHeroMedia photo='https://img.test/header.jpg' ratio='3 / 2' />, { theme: fullWebsiteTheme() })
    const css = Array.from(document.querySelectorAll('style')).map((style) => style.textContent).join('\n')
    expect(css).toMatch(/aspect-ratio:\s*3 \/ 2/)
    expect(container.querySelector('img')).toHaveAttribute('loading', 'lazy')
  })

  it('no photo, or one that does not load: no block', () => {
    const none = renderWithProviders(<LandingHeroMedia />, { theme: fullWebsiteTheme() })
    expect(none.container).toBeEmptyDOMElement()
    const broken = renderWithProviders(<LandingHeroMedia photo='https://img.test/broken.jpg' />, { theme: fullWebsiteTheme() })
    fireEvent.error(broken.container.querySelector('img'))
    expect(broken.container).toBeEmptyDOMElement()
  })
})

// Whether the app left a click's default (the browser's own navigation) alone; the default itself is stopped, jsdom cannot navigate
const clickLeavesDefault = (element, init) => {
  let left
  const record = (event) => { left = !event.defaultPrevented; event.preventDefault() }
  document.addEventListener('click', record, { once: true })
  fireEvent.click(element, init)
  document.removeEventListener('click', record)
  return left
}

describe('DishCard', () => {
  const dish = { id: 7, name: 'Birria Tacos', description: 'Slow-cooked beef with consommé', price: 14.99, image: 'https://img.test/p1.jpg' }
  const inList = (ui) => renderWithProviders(<ul><li>{ui}</li></ul>, { theme: fullWebsiteTheme() })

  it('normal: photo, name and price in the project\'s currency, one link to the menu, no description', () => {
    inList(<DishCard dish={dish} />)
    const link = screen.getByRole('link', { name: /Birria Tacos/ })
    expect(link).toHaveAttribute('href', '/order')
    expect(link).toHaveTextContent('$14.99')
    expect(screen.queryByText(/Slow-cooked/)).toBeNull()
    expect(link.querySelector('img')).toHaveAttribute('alt', '')
    expect(link.querySelector('img')).toHaveAttribute('loading', 'lazy')
  })

  it.each(['large', 'row'])('%s shows the description by default, and `description={false}` hides it', (variant) => {
    const { unmount } = inList(<DishCard dish={dish} variant={variant} />)
    expect(screen.getByText(/Slow-cooked/)).toBeInTheDocument()
    unmount()
    inList(<DishCard dish={dish} variant={variant} description={false} />)
    expect(screen.queryByText(/Slow-cooked/)).toBeNull()
  })

  it('normal shows the description when asked', () => {
    inList(<DishCard dish={dish} description />)
    expect(screen.getByText(/Slow-cooked/)).toBeInTheDocument()
  })

  it('row has the "+" as a decoration of the link, not a control of its own', () => {
    const { container } = inList(<DishCard dish={dish} variant='row' />)
    expect(container.querySelectorAll('a')).toHaveLength(1)
    expect(container.querySelector('button')).toBeNull()
    const mark = container.querySelector('a svg').closest('span')
    expect(mark).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByRole('link')).toHaveAccessibleName(/Birria Tacos/)
  })

  it('a dish without a photo keeps its box, without a price shows none and an unknown variant is normal', () => {
    const { container } = inList(<DishCard dish={{ id: 1, name: 'Plain Rice' }} variant='huge' />)
    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('a > div')).not.toBeNull()
    // its box holds its first letter (the same placeholder everywhere) and its name
    expect(screen.getByRole('link')).toHaveTextContent(/^PPlain Rice$/)
  })

  it('leads where `href` says; a plain click stays in the app and a modified one is the browser\'s', () => {
    inList(<DishCard dish={dish} href='/store/casa-lupita/tacos/birria' />)
    const link = screen.getByRole('link')
    expect(link).toHaveAttribute('href', '/store/casa-lupita/tacos/birria')
    expect(clickLeavesDefault(link)).toBe(false)
    expect(clickLeavesDefault(link, { ctrlKey: true })).toBe(true)
  })

  it('an address outside the app is left to the browser', () => {
    inList(<DishCard dish={dish} href='https://example.com/x' />)
    expect(clickLeavesDefault(screen.getByRole('link'))).toBe(true)
  })
})

describe('PhoneOrderBar', () => {
  beforeEach(() => {
    resetStoreLandingCache()
    configState.configs = {}
    global.fetch = landingFetch()
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-11-23T20:00:00Z')) // 14:00 in Chicago: open until 21:00
  })
  afterEach(() => {
    vi.useRealTimers()
    delete global.IntersectionObserver
    document.getElementById('landing-hero')?.remove()
  })

  const renderBar = (theme = fullWebsiteTheme(), props = {}) => renderWithProviders(<PhoneOrderBar store={5} {...props} />, { theme })

  it('the store\'s state in its own time and a button to the menu', async () => {
    renderBar()
    expect(await screen.findByText('Open now')).toBeInTheDocument()
    expect(screen.getByText(/until 21:00/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Start your order' })).toHaveAttribute('href', '/order')
    expect(screen.getByRole('region', { name: 'Order' })).toBeInTheDocument()
  })

  it('a closed store says when it opens; the label can be another', async () => {
    vi.setSystemTime(new Date('2026-11-23T10:00:00Z')) // 04:00 in Chicago
    renderBar(fullWebsiteTheme(), { label: 'Order now' })
    expect(await screen.findByText('Closed')).toBeInTheDocument()
    expect(screen.getByText(/opens 07:00/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Order now' })).toBeInTheDocument()
  })

  it('is the bottom bar of the theme that covers the app\'s navigation', async () => {
    renderBar()
    const bar = (await screen.findByRole('region', { name: 'Order' }))
    expect(bar).toHaveClass(BOTTOM_NAV_DOCKED)
    const css = Array.from(document.querySelectorAll('style')).map((style) => style.textContent).join('\n')
    // fixed to the bottom, the device's safe area under its padding, a phone's bar only
    expect(css).toMatch(/position:\s*fixed/)
    expect(css).toMatch(/safe-area-inset-bottom/)
    expect(css).toMatch(/@media \(min-width:\s*576px\)\s*\{[^}]*display:\s*none/)
  })

  it('shows at once without a hero or an IntersectionObserver', async () => {
    renderBar()
    const bar = await screen.findByRole('region', { name: 'Order' })
    expect(bar).not.toHaveAttribute('data-hidden')
  })

  it('waits while the hero is on screen and comes in when it leaves, with no change of place in the page', async () => {
    const hero = document.createElement('section')
    hero.id = 'landing-hero'
    document.body.appendChild(hero)
    let notify
    global.IntersectionObserver = class {
      constructor (callback) { notify = callback }
      observe () {}
      disconnect () {}
    }
    const { container } = renderBar()
    await waitFor(() => expect(container.querySelector('[role="region"]')).not.toBeNull())
    const bar = container.querySelector('[role="region"]')
    expect(bar).toHaveAttribute('data-hidden', 'true')
    act(() => notify([{ intersectionRatio: 1 }]))
    expect(bar).toHaveAttribute('data-hidden', 'true')
    act(() => notify([{ intersectionRatio: 0.1 }]))
    expect(bar).not.toHaveAttribute('data-hidden')
    act(() => notify([{ intersectionRatio: 0.9 }]))
    expect(bar).toHaveAttribute('data-hidden', 'true')
  })

  describe('the app\'s bottom navigation', () => {
    // the bar covers it only while on screen: with the bar waiting for the hero to leave, the navigation is the one in view
    const withHero = () => {
      const hero = document.createElement('section')
      hero.id = 'landing-hero'
      document.body.appendChild(hero)
      const observer = {}
      global.IntersectionObserver = class {
        constructor (callback) { observer.notify = callback }
        observe () {}
        disconnect () {}
      }
      return observer
    }
    const noMotion = () => themeWithValues((values) => {
      values.site.experience = 'full_website'
      values.tokens.motion_style.enabled = false
      return values
    })

    it('is not covered while the bar waits at the top, and is once the bar is on screen', async () => {
      const observer = withHero()
      const { container } = renderBar(noMotion())
      await waitFor(() => expect(container.querySelector('[role="region"]')).not.toBeNull())
      const bar = container.querySelector('[role="region"]')
      expect(bar).toHaveAttribute('data-hidden', 'true')
      expect(bar).not.toHaveAttribute(BOTTOM_NAV_COVER)
      expect(bar).not.toHaveClass(BOTTOM_NAV_DOCKED)
      expect(document.querySelector('[data-bottom-nav-cover]')).toBeNull()
      act(() => observer.notify([{ intersectionRatio: 0.1 }]))
      expect(bar).toHaveAttribute(BOTTOM_NAV_COVER)
      expect(bar).toHaveClass(BOTTOM_NAV_DOCKED)
      expect(container.querySelector('[data-bottom-nav-cover]')).toBe(bar)
      // it leaves the moment the bar goes back: the navigation is under it as it slides out
      act(() => observer.notify([{ intersectionRatio: 0.9 }]))
      expect(bar).not.toHaveAttribute(BOTTOM_NAV_COVER)
    })

    it('with a slide, the navigation is covered once the bar has come in, never before (no gap under a bar on its way)', async () => {
      const observer = withHero()
      const { container } = renderBar(fullWebsiteTheme())
      await waitFor(() => expect(container.querySelector('[role="region"]')).not.toBeNull())
      const bar = container.querySelector('[role="region"]')
      act(() => observer.notify([{ intersectionRatio: 0.1 }]))
      expect(bar).not.toHaveAttribute('data-hidden')
      expect(bar).not.toHaveAttribute(BOTTOM_NAV_COVER)
      await waitFor(() => expect(bar).toHaveAttribute(BOTTOM_NAV_COVER))
    })

    it('without a hero in the page the bar is on screen from the start and covers it', async () => {
      renderBar(noMotion())
      const bar = await screen.findByRole('region', { name: 'Order' })
      expect(bar).toHaveAttribute(BOTTOM_NAV_COVER)
    })
  })

  it('the theme can turn it off (components.landing.base.order_bar)', async () => {
    const theme = themeWithValues((values) => {
      values.site.experience = 'full_website'
      values.components.landing.base.order_bar = false
      return values
    })
    const { container } = renderBar(theme)
    await waitFor(() => expect(global.fetch).toHaveBeenCalled())
    expect(container).toBeEmptyDOMElement()
  })

  it('without a store there is nothing to order from: no bar', () => {
    const { container } = renderWithProviders(<PhoneOrderBar store={null} />, { theme: fullWebsiteTheme() })
    expect(container).toBeEmptyDOMElement()
  })

  it('a store whose read failed keeps the button alone, full width', async () => {
    global.fetch = landingFetch({ business: new Error('down') })
    renderBar()
    expect(await screen.findByRole('link', { name: 'Start your order' })).toBeInTheDocument()
    expect(screen.queryByText('Open now')).toBeNull()
  })

  it('uses the business of the fixtures', () => {
    expect(business.name).toBe('Casa Lupita')
  })
})
