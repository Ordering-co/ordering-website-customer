import React from 'react'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { waitFor } from '@testing-library/react'
import { renderWithProviders } from '../../../__tests__/helpers/testUtils'
import { cssFor, themeWithValues } from '../../../ui/src/styles/__tests__/themeTestUtils'
import { HomePage } from '../index'
import { themeColor } from '../../../utils/themeColors'
import { themeRadius, themeSpace } from '../../../utils/themeTokens'

const push = vi.fn()
const changeType = vi.fn()
const mockPagesGet = vi.fn()
let orderState = { options: { type: 1 } }

vi.mock('../../config', () => ({ default: { use_kiosk: false } }))
vi.mock('../../../components/HelmetTags', () => ({ HelmetTags: () => null }))
vi.mock('~components/contexts/ApiContext', () => ({ useApi: () => [{ pages: vi.fn(() => ({ get: mockPagesGet })) }] }))
vi.mock('~components/contexts/LanguageContext', () => ({ useLanguage: () => [{ language: { code: 'en' } }] }))
vi.mock('~components/contexts/SessionContext', () => ({ useSession: () => [{ auth: false }] }))
vi.mock('~components/contexts/ConfigContext', () => ({ useConfig: () => [{ configs: { order_types_allowed: { value: '1|2' }, custom_order_enabled: { value: '0' } } }] }))
vi.mock('~components/contexts/OrderContext', () => ({ useOrder: () => [orderState, { changeType }] }))
vi.mock('~ui/src/components/HomeHero', () => ({ HomeHero: () => <div data-testid='home-hero' /> }))
vi.mock('~ui/src/components/HomeNearby', () => ({
  default: ({ urlLocation }) => <div data-testid='home-nearby' data-location={urlLocation ? 'yes' : 'no'} />
}))
vi.mock('~ui/src/components/HomeExplore', () => ({
  default: ({ onFindBusiness, urlLocation }) => <div data-testid='home-explore' data-find={typeof onFindBusiness} data-location={urlLocation ? 'yes' : 'no'} />
}))
vi.mock('~ui/src/components/HomeBusinessTypes', () => ({ HomeBusinessTypes: () => <div data-testid='home-business-types' /> }))
vi.mock('~ui/src/components/PageBanner', () => ({ PageBanner: () => <div data-testid='page-banner' /> }))
vi.mock('~ui/src/components/CustomOrderBanner', () => ({ CustomOrderBanner: () => null }))
vi.mock('~ui/src/components/CustomOrderModal', () => ({ CustomOrderModal: () => null }))
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return { ...actual, useHistory: () => ({ push }), useLocation: () => ({ search: '?lat=40.7&lng=-74.0' }) }
})

const themed = (template, tweak) => themeWithValues((values) => {
  if (template !== undefined) values.components.home_hero.base.template = template
  return tweak ? tweak(values) : values
})

const blocks = (container) => ['home-hero', 'home-nearby', 'home-explore', 'home-business-types']
  .filter((id) => container.querySelector(`[data-testid="${id}"]`))

describe('home designs (components.home_hero.base.template)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    orderState = { options: { type: 1 } }
    mockPagesGet.mockResolvedValue({ content: { error: true, result: null } })
  })

  it('a theme without the key paints the banner and, under it, the store types (the default)', async () => {
    const { container } = renderWithProviders(<HomePage />, { theme: themed() })
    expect(blocks(container)).toEqual(['home-hero', 'home-business-types'])
  })

  it('nearby paints the stores in view with the location, not the banner', async () => {
    const { container, findByTestId } = renderWithProviders(<HomePage />, { theme: themed('nearby') })
    const nearby = await findByTestId('home-nearby')
    expect(nearby).toHaveAttribute('data-location', 'yes')
    expect(blocks(container)).toEqual(['home-nearby'])
  })

  it('explore paints its design with the find action and the location, and no store types', async () => {
    const { container, findByTestId } = renderWithProviders(<HomePage />, { theme: themed('explore') })
    const explore = await findByTestId('home-explore')
    expect(explore).toHaveAttribute('data-find', 'function')
    expect(explore).toHaveAttribute('data-location', 'yes')
    expect(blocks(container)).toEqual(['home-explore'])
  })

  it('a value the code does not know is the default design', async () => {
    const { container } = renderWithProviders(<HomePage />, { theme: themed('mosaic') })
    expect(blocks(container)).toEqual(['home-hero', 'home-business-types'])
  })

  it('the store types section can be hidden, and the other sections keep their place', async () => {
    const theme = themed('hero', (values) => {
      values.pages.home = { footer: null, sections: [{ key: 'business_types', visible: false }, { key: 'promo_banners', visible: true }] }
      return values
    })
    const { container } = renderWithProviders(<HomePage />, { theme })
    expect(blocks(container)).toEqual(['home-hero'])
    expect(container.querySelector('[data-testid="page-banner"]')).not.toBeNull()
  })

  it('the own content keeps its HTML and links, with the optional title above it', async () => {
    const theme = themed('nearby', (values) => {
      values.site.home_html = '<p style="font-size:36px">Hello <a href="/search?city=Lima&lat=1&lng=2">Lima</a></p>'
      values.site.home_title = 'About us'
      return values
    })
    const { container, getByRole } = renderWithProviders(<HomePage />, { theme })
    await waitFor(() => expect(container.querySelector('.home-content-body a')).not.toBeNull())
    expect(getByRole('heading', { name: 'About us' })).toBeInTheDocument()
    expect(container.querySelector('.home-content-body p').getAttribute('style')).toBe('font-size:36px')
    expect(container.querySelector('.home-content-body a').getAttribute('href')).toBe('/search?city=Lima&lat=1&lng=2')
  })

  it('no title shows no heading', async () => {
    const theme = themed('nearby', (values) => {
      values.site.home_html = '<p>Hello</p>'
      return values
    })
    const { container } = renderWithProviders(<HomePage />, { theme })
    await waitFor(() => expect(container.querySelector('.home-content-body')).not.toBeNull())
    expect(container.querySelector('.home-content-title')).toBeNull()
  })

  it('the content normalizes the letter to the theme\'s over inline sizes', async () => {
    const theme = themed('nearby', (values) => {
      values.site.home_html = '<p style="font-size:36px">Hello</p>'
      return values
    })
    const { container } = renderWithProviders(<HomePage />, { theme })
    await waitFor(() => expect(container.querySelector('.home-content-body')).not.toBeNull())
    const css = cssFor(container.querySelector('[data-doc-section="website-home-content"]'))
    // the theme's size and line over any inline one, and a reading width
    expect(css).toMatch(/:where\(p,span[^)]*\)\{[^}]*font-size:[^;]*!important/)
    expect(css).toMatch(/:where\(h1,h2\)\{[^}]*font-size:[^;]*!important/)
    expect(css).toMatch(/\.home-content-body\{[^}]*max-inline-size:72ch/)
  })

  it.each(['light', 'dark'])('keeps saved HTML on its light surface in %s mode', async (mode) => {
    const theme = themed('nearby', (values) => {
      values.site.home_html = '<p style="color:#123456">Store content</p>'
    })
    const active = mode === 'dark' ? theme.dark : theme
    const { container, findByText } = renderWithProviders(<HomePage />, { theme: active })
    const content = await findByText('Store content')
    const css = cssFor(container.querySelector('[data-doc-section="website-home-content"]')).replace(/\s+/g, '').toLowerCase()
    expect(content.getAttribute('style')).toBe('color:#123456')
    if (mode === 'dark') {
      expect(css).toContain(`background:${themeColor(theme, 'background')}`.toLowerCase())
      expect(css).toContain(`color:${themeColor(theme, 'text')}`.toLowerCase())
      expect(css).toContain(`border-radius:${themeRadius(theme, 'md')}`.toLowerCase())
      expect(css).toContain(`padding:${themeSpace(theme, 'lg')}`.toLowerCase())
    } else {
      expect(css).not.toContain(`background:${themeColor(theme, 'background')}`.toLowerCase())
    }
  })
})
