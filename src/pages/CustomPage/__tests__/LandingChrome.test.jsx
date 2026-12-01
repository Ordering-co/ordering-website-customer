import React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../ui/src/styles/__tests__/themeTestUtils'
import { DEALS_SECTIONS } from '../../Landing/templates/eager'
import { registerSections } from '../../Landing/templates'
import { LandingChrome } from '../View'

// the pages that are not the home (custom pages, the inner pages) carry the header and the footer of the home's design
vi.mock('../../Landing/chrome/Header', () => ({ LandingHeader: () => <header data-testid='generic-header' /> }))
vi.mock('../../Landing/chrome/Footer', () => ({ LandingFooter: () => <footer data-testid='generic-footer' /> }))
vi.mock('../../Landing/templates/editorial/Header', () => ({ EditorialHeader: () => <header data-testid='editorial-header' /> }))
vi.mock('../../Landing/templates/editorial/Footer', () => ({ EditorialFooter: () => <footer data-testid='editorial-footer' /> }))
vi.mock('../../Landing/templates/mosaic/Header', () => ({ MosaicHeader: () => <header data-testid='mosaic-header' /> }))
vi.mock('../../Landing/templates/mosaic/Footer', () => ({ MosaicFooter: () => <footer data-testid='mosaic-footer' /> }))
vi.mock('~components/contexts/LanguageContext', () => ({
  useLanguage: () => [{ language: { code: 'en' } }, (key, fallback) => fallback ?? key]
}))
vi.mock('~components/contexts/ApiContext', async () => {
  const { api } = await import('../../Landing/__tests__/landingFixtures')
  return { useApi: () => [{ ...api, language: 'en' }] }
})

const withHome = (home) => themeWithValues((values) => {
  values.site = { ...values.site, experience: 'full_website', mode: 'franchise', franchise_id: 7, franchise_slug: '7', name: 'Luna' }
  values.components.landing.base.franchise_home = home
  return values
})
const mount = (home) => renderWithProviders(<LandingChrome navigation={null}><main>the page</main></LandingChrome>, { theme: withHome(home) })

describe('LandingChrome: the header and footer of the chosen home', () => {
  afterEach(() => registerSections('deals', DEALS_SECTIONS))

  it.each([['editorial'], ['mosaic']])('the %s home puts its own header and footer around the page', (home) => {
    mount(home)
    expect(screen.getByTestId(`${home}-header`)).toBeInTheDocument()
    expect(screen.getByTestId(`${home}-footer`)).toBeInTheDocument()
    expect(screen.getByText('the page')).toBeInTheDocument()
    expect(screen.queryByTestId('generic-header')).toBeNull()
    expect(screen.queryByTestId('generic-footer')).toBeNull()
  })

  it('a design with no header or footer of its own gets the generic ones', () => {
    registerSections('deals', { franchise: {} })
    mount('deals')
    expect(screen.getByTestId('generic-header')).toBeInTheDocument()
    expect(screen.getByTestId('generic-footer')).toBeInTheDocument()
  })
})
