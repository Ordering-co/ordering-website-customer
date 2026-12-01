import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent } from '@testing-library/react'
import { Route } from 'react-router-dom'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { businessFixture } from '../../__tests__/helpers/menuTestMocks'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { BusinessInfoComponent } from '../BusinessInfoComponent'

// "Change store" goes to the store selector on a franchise's site and to the list (`handleSearchRedirect`) elsewhere

vi.mock('~ui/hooks/useWindowSize', () => ({ useWindowSize: () => ({ width: 1024, height: 768 }) }))
vi.mock('~ui/src/components/BusinessReservation', () => ({ BusinessReservation: () => null }))
vi.mock('~ui/src/components/BusinessStickyHeader', () => ({ BusinessStickyHeader: () => null }))
vi.mock('~ui/src/components/Overlay/overlays', () => ({ DialogOverlay: () => null }))
vi.mock('~ui/src/design-system/components/Select', () => ({ Select: () => <div data-testid='sort' /> }))

const handleSearchRedirect = vi.fn()
const props = {
  loading: false,
  business: { ...businessFixture },
  categoryState: { products: [{ id: 1 }] },
  setOpenBusinessInformation: vi.fn(),
  setIsBusinessReviews: vi.fn(),
  setIsPreOrder: vi.fn(),
  handleFavoriteBusiness: vi.fn(),
  setOpenSearchProducts: vi.fn(),
  showStoreSwitcher: true,
  handleSearchRedirect
}

const franchiseTheme = (experience) => themeWithValues((values) => { values.site = { ...values.site, mode: 'franchise', franchise_id: 7, experience }; return values })

const press = (theme) => {
  const seen = []
  const view = renderWithProviders(
    <>
      <BusinessInfoComponent {...props} />
      <Route render={({ location }) => { seen.push(`${location.pathname}${location.search}`); return null }} />
    </>,
    { initialEntries: ['/warren'], theme }
  )
  fireEvent.click(view.container.querySelector('button[aria-label="Change store"]'))
  return seen.at(-1)
}

describe('"Change store" action on a franchise\'s site', () => {
  beforeEach(() => vi.clearAllMocks())

  it.each([
    ['full_website', '/order?change_store=1'],
    ['store_only', '/?change_store=1']
  ])('%s: goes to the selector on the menu\'s path, not to the list', (experience, expected) => {
    expect(press(franchiseTheme(experience))).toBe(expected)
    expect(handleSearchRedirect).not.toHaveBeenCalled()
  })

  it('a site that is not a franchise keeps asking for the list', () => {
    expect(press(themeWithValues())).toBe('/warren')
    expect(handleSearchRedirect).toHaveBeenCalledOnce()
  })
})
