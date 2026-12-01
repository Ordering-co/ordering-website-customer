import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { contrast } from '@orderingco/ordering-theme-engine/colors'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { renderWith, themeWithValues } from '../../__tests__/themeTestUtils'
import { isInverseLogo, themeModeLogo, themeSurfaceLogo } from '../../../../../utils/siteBranding'
import { themeForAppearance } from '../../../../../utils/appTheme'
import { BUNDLED_IMAGES } from '../../../../../utils/bundledImages'
import { CancellationComponent } from '../../../components/CancellationComponent'
import { StorePrivate } from '../../../components/StorePrivate'
import { LogoImg } from '../../../components/CancellationComponent/styles'
import { EmptyStateImage } from '../../../components/NotFoundSource/styles'

// the logos and illustrations in dark mode. The light theme has a white header, so its logo is drawn
// for a light surface.
const LOGO = 'https://cdn.test/logotype.png'
const INVERSE = 'https://cdn.test/logotype-inverse.png'
const HOST = 'wegoo.es'

const light = (images = {}) => themeWithValues((values) => {
  values.images = { ...values.images, logotype: LOGO, logotype_inverse: '', isotype: '', isotype_inverse: '', ...images }
  values.components.header.base = { ...values.components.header.base, background: '#FFFFFF', color: '#212529' }
  return values
})
const dark = (images) => themeForAppearance(light(images), 'dark')

const styleOf = (element) => window.getComputedStyle(element)
const WHITE = 'rgb(255, 255, 255)'

describe('themeModeLogo', () => {
  it('light: the theme\'s logo, without a plate, whatever the inverse one', () => {
    expect(themeModeLogo(light({ logotype_inverse: INVERSE }), 'logotype', { hostname: HOST })).toEqual({ src: LOGO, plate: false })
  })

  it('dark: images.<kind>_inverse when the theme has it', () => {
    expect(themeModeLogo(dark({ logotype_inverse: INVERSE }), 'logotype', { hostname: HOST })).toEqual({ src: INVERSE, plate: false })
    expect(themeModeLogo(dark({ isotype_inverse: INVERSE }), 'isotype', { hostname: HOST })).toEqual({ src: INVERSE, plate: false })
  })

  it('dark without an inverse one: the logo on its plate', () => {
    expect(themeModeLogo(dark(), 'logotype', { hostname: HOST })).toEqual({ src: LOGO, plate: true })
    // each kind has its own inverse one: the logotype's does not serve the isotype
    expect(themeModeLogo(dark({ isotype: LOGO, logotype_inverse: INVERSE }), 'isotype', { hostname: HOST })).toEqual({ src: LOGO, plate: true })
  })

  it('a light surface under it (`inverse: false`) takes the logo made for light, on its plate', () => {
    expect(themeModeLogo(dark({ logotype_inverse: INVERSE }), 'logotype', { inverse: false, hostname: HOST })).toEqual({ src: LOGO, plate: true })
  })

  it('without a logo: none on a white label; Ordering\'s white one on its host, its isotype on a plate', () => {
    const bare = dark({ logotype: '' })
    expect(themeModeLogo(bare, 'logotype', { hostname: HOST })).toEqual({ src: '', plate: false })
    const ordering = { hostname: 'demo.orderingplus.com' }
    expect(themeModeLogo(bare, 'logotype', ordering)).toEqual({ src: BUNDLED_IMAGES.logos.logotypeInvert, plate: false })
    expect(themeModeLogo(bare, 'isotype', ordering)).toEqual({ src: BUNDLED_IMAGES.logos.isotype, plate: true })
    // never Ordering's where the caller asked for none
    expect(themeModeLogo(bare, 'logotype', { ...ordering, fallback: '' })).toEqual({ src: '', plate: false })
  })

  it('a theme forced to light has no dark mode: no plate and no inverse', () => {
    const theme = themeWithValues((values) => {
      values.components.theme.base.appearance = 'light'
      values.images = { ...values.images, logotype: LOGO, logotype_inverse: INVERSE }
      return values
    })
    expect(themeModeLogo(themeForAppearance(theme, 'dark'), 'logotype', { hostname: HOST })).toEqual({ src: LOGO, plate: false })
  })

  it('isInverseLogo: only the logos made for dark backgrounds', () => {
    const theme = dark({ logotype_inverse: INVERSE })
    expect(isInverseLogo(theme, INVERSE)).toBe(true)
    expect(isInverseLogo(theme, BUNDLED_IMAGES.logos.logotypeInvert)).toBe(true)
    expect(isInverseLogo(theme, LOGO)).toBe(false)
    expect(isInverseLogo(theme, '')).toBe(false)
  })
})

describe('logos on the actual header and footer backgrounds', () => {
  it('picks independently of the theme mode and flattens a transparent bar onto the page', () => {
    const theme = light({ logotype_inverse: INVERSE })
    expect(themeSurfaceLogo(theme, 'logotype', { hostname: HOST, background: '#171717' })).toMatchObject({ src: INVERSE, plate: null })
    expect(themeSurfaceLogo(theme, 'logotype', { hostname: HOST, background: 'transparent' })).toMatchObject({ src: LOGO, plate: null })
    expect(themeSurfaceLogo(dark({ logotype_inverse: INVERSE }), 'logotype', { hostname: HOST, background: '#FFFFFF' })).toMatchObject({ src: LOGO, plate: null })
  })

  it('uses a contrasting themed surface for the only available variant', () => {
    const inverseOnly = light({ logotype: '', logotype_inverse: INVERSE })
    const darkPlate = themeSurfaceLogo(inverseOnly, 'logotype', { hostname: HOST })
    expect(darkPlate.src).toBe(INVERSE)
    expect(darkPlate.plate).toBe(inverseOnly.values.tokens.color.inverse_surface)
    expect(contrast(darkPlate.plate, '#FFFFFF')).toBeGreaterThanOrEqual(3)

    const lightPlate = themeSurfaceLogo(dark(), 'logotype', { hostname: HOST, background: '#171717' })
    expect(lightPlate.src).toBe(LOGO)
    expect(contrast(lightPlate.plate, '#171717')).toBeGreaterThanOrEqual(3)
  })

  it('signals a text fallback if the theme has no suitable surface', () => {
    const theme = themeWithValues((values) => {
      values.components.theme.base.appearance = 'light'
      values.tokens.color.inverse_surface = '#EEEEEE'
      values.images.logotype = ''
      values.images.logotype_inverse = INVERSE
      return values
    })
    expect(themeSurfaceLogo(theme, 'logotype', { hostname: HOST, background: '#FFFFFF' })).toMatchObject({
      configured: true, src: '', plate: null
    })
  })
})

describe('the dark plate', () => {
  it('is the light header background, which the dark page is not, and the header ink reads on it at AA', () => {
    const theme = dark()
    const { container } = renderWith(theme, <LogoImg src={LOGO} data-logo-plate alt='logo' />)
    expect(styleOf(container.firstChild).backgroundColor).toBe(WHITE)
    expect(contrast(theme.light.values.components.header.base.color, '#FFFFFF')).toBeGreaterThanOrEqual(4.5)
    expect(contrast(theme.values.tokens.color.background, '#FFFFFF')).toBeGreaterThanOrEqual(4.5)
  })

  it('only under a logo that asks for it, and never in light', () => {
    const plain = renderWith(dark(), <LogoImg src={LOGO} alt='logo' />)
    expect(styleOf(plain.container.firstChild).backgroundColor).not.toBe(WHITE)
    plain.unmount()
    const lit = renderWith(light(), <LogoImg src={LOGO} data-logo-plate alt='logo' />)
    expect(styleOf(lit.container.firstChild).backgroundColor).not.toBe(WHITE)
  })

  it('an illustration of the theme (images.empty.*) sits on the light surface in dark mode only', () => {
    const theme = dark()
    const surface = theme.light.values.tokens.color.surface
    const { container, unmount } = renderWith(theme, <EmptyStateImage src={LOGO} alt='' />)
    expect(styleOf(container.firstChild).backgroundColor).toBe(WHITE)
    expect(surface.toUpperCase()).toBe('#FFFFFF')
    unmount()
    const lit = renderWith(light(), <EmptyStateImage src={LOGO} alt='' />)
    expect(styleOf(lit.container.firstChild).backgroundColor).not.toBe(WHITE)
  })
})

describe('the screens with a logo in dark mode', () => {
  const logoOf = (container) => container.querySelector('img[alt=\'LOGO\'], img[alt=\'Logo\']')

  it('the site out of service: its hero turns light, so the logo made for light, not the inverse one', () => {
    const { container } = renderWithProviders(<CancellationComponent />, { theme: dark({ logotype_inverse: INVERSE }) })
    expect(logoOf(container)).toHaveAttribute('src', LOGO)
    expect(logoOf(container)).toHaveAttribute('data-logo-plate', 'true')
  })

  it('the site out of service in light: the inverse one on its dark hero, as before', () => {
    const { container } = renderWithProviders(<CancellationComponent />, { theme: light({ logotype_inverse: INVERSE }) })
    expect(logoOf(container)).toHaveAttribute('src', INVERSE)
    expect(logoOf(container)).not.toHaveAttribute('data-logo-plate')
  })

  it('the private store: the inverse one, else its logo on the plate', () => {
    const own = renderWithProviders(<StorePrivate name='Casa Lupita' onUnlock={vi.fn()} />, { theme: dark({ logotype_inverse: INVERSE }) })
    expect(own.container.querySelector('img')).toHaveAttribute('src', INVERSE)
    expect(own.container.querySelector('img')).not.toHaveAttribute('data-logo-plate')
    own.unmount()
    const plain = renderWithProviders(<StorePrivate name='Casa Lupita' onUnlock={vi.fn()} />, { theme: dark() })
    expect(plain.container.querySelector('img')).toHaveAttribute('src', LOGO)
    expect(plain.container.querySelector('img')).toHaveAttribute('data-logo-plate', 'true')
  })
})
