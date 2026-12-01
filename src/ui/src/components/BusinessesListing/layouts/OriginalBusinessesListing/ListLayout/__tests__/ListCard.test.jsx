import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { renderWithProviders } from '../../../../../../../../__tests__/helpers/testUtils'
import { cssFor, injectedCss, themeWithValues } from '../../../../../../styles/__tests__/themeTestUtils'
import { headingText, themeOpacity } from '~/utils/themeTokens'
import { getThemeCss } from '~/utils/themeCss'
import { ListLayout } from '../index'

// implementation notes, B1: each store of the list is a card of `business_card` with a fine line and an arrow; the lines are the
// token `border` at its fixed width, whatever Identity says about boxes (its default draws none).

if (!window.PointerEvent) window.PointerEvent = class PointerEvent extends MouseEvent {}

const width = vi.hoisted(() => ({ current: 390 }))
vi.mock('~ui/hooks/useWindowSize', () => ({
  useWindowSize: () => ({ width: width.current, height: 800 })
}))

const LINE = '#abcdef'
const stores = [
  { id: 1, name: 'Alpha Pizza', slug: 'alpha', open: true, delivery_time: '00:35', delivery_price: 2, reviews: { total: 4.6, reviews_count: 12 } },
  { id: 2, name: 'Bravo Sushi', slug: 'bravo', open: true }
]
const theme = (mutate = () => {}) => themeWithValues((values) => {
  values.components.business_listing_page.base.layout = 'list'
  values.tokens.color.border = LINE
  mutate(values)
  return values
})
const props = {
  businesses: stores,
  typeFilter: { types: [], selected: null, onSelect: vi.fn(), loading: false },
  total: null,
  isLoading: false,
  isLoadingMore: false,
  hasMore: false,
  hasError: false,
  problem: null,
  onLoadMore: vi.fn(),
  headingLevel: 'h2',
  nameLevel: 'h3',
  orderType: 1,
  closedLast: true,
  showControls: true,
  extraFilters: [],
  searchValue: '',
  dishSearch: { status: 'idle', term: '', matches: {}, found: [], total: 0 },
  onBusinessClick: vi.fn(),
  onPreorder: vi.fn(),
  businessUrlTemplate: '/store/:business_slug'
}
const flat = (css) => css.replace(/\s+/g, '')
// every class of an element (a styled(Component) has its own and its base's)
const cssAll = (el) => el.className.split(' ').map((cls) => injectedCss().split('}').filter((rule) => rule.includes(`.${cls}`)).join('}')).join('}')
// the last `border:` declaration of a rule wins (the card's own is declared first, the fine line after it)
const borderOf = (css) => [...flat(css).matchAll(/(?:^|[;{}])border:([^;]*);/g)].pop()?.[1]
const render = (mutate, size = 390) => {
  width.current = size
  const built = theme(mutate)
  renderWithProviders(<ListLayout {...props} />, { theme: built })
  return built
}
const card = () => screen.getByRole('link', { name: 'Alpha Pizza' }).closest('article')

beforeEach(() => {
  global.fetch = vi.fn(() => Promise.resolve({ ok: true, json: async () => ({}) }))
})
afterEach(() => {
  vi.restoreAllMocks()
})

describe.each([[390, 'row'], [1440, 'columns']])('list design: the card of a store at %ipx (%s)', (size) => {
  it('is one link: its name; the heart is a control of its own over it', () => {
    render(undefined, size)
    expect(within(card()).getAllByRole('link')).toHaveLength(1)
    expect(within(card()).getByRole('button', { name: 'Favorite' }).closest('a')).toBeNull()
    expect(card().querySelector('svg[data-chevron=navigate]')).toHaveAttribute('aria-hidden', 'true')
  })

  it('takes the values of business_card, and the fine line of the border token when the card has no border of its own', () => {
    const built = render(undefined, size)
    const css = flat(cssFor(card()))
    const own = getThemeCss(built, 'business_card').base
    expect(css).toContain(`background:${own.background}`.replace(/\s+/g, ''))
    expect(css).toContain(`border-radius:${own.radius}`)
    expect(css).toContain(`box-shadow:${own.shadow.css}`.replace(/\s+/g, ''))
    // Identity draws no border by default, and the line is still there, at the token's fixed width
    expect(own.border).toBe('none')
    expect(borderOf(cssFor(card()))).toBe(flat(`1px solid ${LINE}`))
  })

  it('a card with a border of its own keeps it', () => {
    render((values) => {
      values.tokens.border_style.width = 'thin'
      values.components.business_card.base.border = { width: 1, color: '#123456', style: 'solid' }
    }, size)
    expect(borderOf(cssFor(card()))).toBe(flat('1px solid #123456'))
  })

  it('hovered it takes the hover shadow of business_card, pressed the theme\'s pressed opacity, and the arrow answers', () => {
    const built = render(undefined, size)
    const css = flat(cssFor(card()))
    expect(css).toContain(`:hover{box-shadow:${getThemeCss(built, 'business_card').variants.default.states.hover.shadow.css.replace(/\s+/g, '')};}`)
    expect(css).toContain(`:has([data-card-link]:active){opacity:${themeOpacity(built, 'pressed')};`)
    expect(css).toContain(':hover[data-card-link]{')
    expect(css).toMatch(/:hover\[data-card-link\]\{[^}]*text-decoration:underline;/)
  })

  it('the name is the h4 of the theme', () => {
    const built = render(undefined, size)
    expect(flat(cssFor(screen.getByRole('link', { name: 'Alpha Pizza' }).closest('h3')))).toContain(flat(headingText(built, 'h4')))
  })
})

describe('list design: the lines are the token border at its fixed width', () => {
  it('the toolbar over the cards has its line, the logo\'s frame follows Identity (as in the grid and the showcase)', () => {
    render()
    const toolbar = screen.getByRole('radiogroup').parentElement
    expect(flat(cssFor(toolbar))).toContain(`border-bottom:1pxsolid${LINE};`)
    // Identity's width is 0 by default: the frame of a logo is not a separator
    expect(flat(cssAll(screen.getByText('AP')))).toContain(`border:0pxsolid${LINE};`)
  })

  it('with a theme whose Identity draws borders, the frame of the logo draws too', () => {
    render((values) => { values.tokens.border_style.width = 'thin' })
    expect(flat(cssAll(screen.getByText('AP')))).toContain(`border:1pxsolid${LINE};`)
  })
})

// the logo of a store for the surface that paints it
describe('list design: the logo of a store by surface', () => {
  const LOGO = 'https://cdn.test/alpha.png'
  const NIGHT = 'https://cdn.test/alpha-dark.png'
  const drawWith = (extra, mode) => {
    const built = theme()
    renderWithProviders(<ListLayout {...props} businesses={[{ ...stores[0], logo: LOGO, ...extra }, stores[1]]} />, { theme: mode === 'dark' ? built.dark : built })
    return built
  }
  // the box painting the logo: the one whose own CSS holds the file
  const logoBox = (url) => [...card().querySelectorAll('span[aria-hidden="true"][class]')].find((el) => cssFor(el).includes(url))

  it('light: the logo, no plate, whatever the dark file', () => {
    drawWith({ logo_dark: NIGHT }, 'light')
    expect(logoBox(LOGO)).toBeDefined()
    expect(logoBox(LOGO)).not.toHaveAttribute('data-logo-plate')
    expect(logoBox(NIGHT)).toBeUndefined()
  })

  it('light with a dark-only logo (logo_dark equal to logo): on the inverse surface, as a background behind the image', () => {
    const built = drawWith({ logo_dark: LOGO }, 'light')
    expect(logoBox(LOGO)).toHaveAttribute('data-logo-plate', 'dark')
    expect(flat(cssAll(logoBox(LOGO)))).toContain(flat(`[data-logo-plate='dark']{background-color:${built.values.tokens.color.inverse_surface};`))
  })

  it('dark: logo_dark, no plate', () => {
    drawWith({ logo_dark: NIGHT }, 'dark')
    expect(logoBox(NIGHT)).toBeDefined()
    expect(logoBox(NIGHT)).not.toHaveAttribute('data-logo-plate')
    expect(logoBox(LOGO)).toBeUndefined()
  })

  it('dark without logo_dark: the logo on the light plate', () => {
    drawWith({}, 'dark')
    expect(logoBox(LOGO)).toHaveAttribute('data-logo-plate', 'light')
  })
})
