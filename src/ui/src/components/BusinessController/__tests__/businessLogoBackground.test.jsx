import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { cssFor, themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { BusinessController } from '../index'

// implementation notesthe listing card's logo is never cropped (contain, not
// cover), like the store header's.

const businessFixture = { id: 1, name: 'Demo Store', slug: 'demo-store', logo: 'logo.png', enabled: true, open: true }

vi.mock('react-loading-skeleton/dist/skeleton.css', () => ({}))
vi.mock('react-loading-skeleton', () => ({ default: () => <div data-testid='skeleton' /> }))
vi.mock('~ui/src/components/LoginForm', () => ({ LoginForm: () => null }))
vi.mock('~ui/src/components/SignUpForm', () => ({ SignUpForm: () => null }))
vi.mock('~ui/src/components/ForgotPasswordForm', () => ({ ForgotPasswordForm: () => null }))

vi.mock('~components/components/BusinessController', () => ({
  BusinessController: ({ UIComponent, ...rest }) => (
    <UIComponent
      business={businessFixture}
      isBusinessOpen
      getBusinessOffer={vi.fn(() => null)}
      businessState={{ business: businessFixture, loading: false }}
      orderType={1}
      isSkeleton={false}
      businessUrlTemplate='/store/:business_slug'
      withLogoAndFavorite
      {...rest}
    />
  )
}))

// the card's logo for the surface that paints it
describe('BusinessController: the listing card logo by surface', () => {
  const theme = themeWithValues()
  const draw = (extra, mode) => {
    Object.assign(businessFixture, { logo: 'logo.png', logo_dark: undefined, ...extra })
    return renderWithProviders(<BusinessController />, { theme: mode === 'dark' ? theme.dark : theme })
  }
  const logoBox = (container, file) => container.querySelector(`[style*="${file}"]`)

  it('light: logo, no plate; with both files the dark one is not used', () => {
    const { container } = draw({ logo_dark: 'night.png' }, 'light')
    expect(logoBox(container, 'logo.png')).not.toHaveAttribute('data-logo-plate')
    expect(logoBox(container, 'night.png')).toBeNull()
  })

  it('light with a dark-only logo: on the dark plate', () => {
    const { container } = draw({ logo_dark: 'logo.png' }, 'light')
    expect(logoBox(container, 'logo.png')).toHaveAttribute('data-logo-plate', 'dark')
  })

  it('dark: logo_dark with no plate; without it the logo on the light plate', () => {
    const both = draw({ logo_dark: 'night.png' }, 'dark')
    expect(logoBox(both.container, 'night.png')).not.toHaveAttribute('data-logo-plate')
    expect(logoBox(both.container, 'logo.png')).toBeNull()
    both.unmount()
    const plain = draw({}, 'dark')
    expect(logoBox(plain.container, 'logo.png')).toHaveAttribute('data-logo-plate', 'light')
  })
})

describe('BusinessController: the listing card logo', () => {
  it('contain, not cover', () => {
    const { container } = renderWithProviders(<BusinessController />)
    const logo = container.querySelector('[style*="logo.png"]')
    expect(logo).not.toBeNull()
    expect(cssFor(logo)).toMatch(/background-size:\s*contain/)
  })
})
