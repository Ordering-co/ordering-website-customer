import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent } from '@testing-library/react'
import { useLocation } from 'react-router-dom'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { classicAuthTheme } from '../../__tests__/helpers/authClassicTheme'
import { StoreFavorite } from '../../BusinessesListing/layouts/OriginalBusinessesListing/StoreFavorite'
import { FavoriteSignIn } from '../../Favorite/FavoriteStates'
import { MarketplaceHeader } from '~/pages/Landing/sections/MarketplaceHeader'

// every place that opens the sign in window goes to the access page instead when the theme's design is
// `page` (the default), carrying where it was (`volver`); with `classic` it opens the window as before. The router
// and the theme are the real ones, not mocks of the contract.

vi.mock('~ui/src/components/LoginForm', () => ({ LoginForm: () => <div data-testid='login-window' /> }))
vi.mock('~ui/src/components/SignUpForm', () => ({ SignUpForm: () => <div data-testid='signup-window' /> }))
vi.mock('~ui/src/components/ForgotPasswordForm', () => ({ ForgotPasswordForm: () => null }))
vi.mock('~ui/src/components/Overlay/overlays', () => ({
  DialogOverlay: ({ open, width, children }) => (open ? <div data-testid='auth-dialog' data-width={width}>{children}</div> : null)
}))
vi.mock('~ui/src/components/Overlay/lazyOverlay', () => ({
  LazyDialog: ({ open, width, children }) => (open ? <div data-testid='auth-dialog' data-width={width}>{children}</div> : null)
}))
vi.mock('~ui/hooks/usePageSections', () => ({ usePageSections: () => ({ isVisible: () => true }) }))

const Where = () => {
  const location = useLocation()
  return <output data-testid='where'>{`${location.pathname}${location.search}`}</output>
}

const renderAt = (ui, { theme, path = '/store/bocado?category=3' } = {}) =>
  renderWithProviders(<>{ui}<Where /></>, { theme, initialEntries: [path] })

describe('the places that ask for an account', () => {
  it('a store favorite goes to the access page, back to this very page', () => {
    const view = renderAt(<StoreFavorite businessState={{ business: {} }} handleFavoriteBusiness={vi.fn()} />)
    fireEvent.click(view.getByRole('button', { name: 'Favorite' }))
    expect(view.getByTestId('where')).toHaveTextContent('/acceso?volver=%2Fstore%2Fbocado%3Fcategory%3D3')
    expect(view.queryByTestId('auth-dialog')).toBeNull()
  })

  it('with the classic design the same click opens the window, at the window\'s width', () => {
    const view = renderAt(<StoreFavorite businessState={{ business: {} }} handleFavoriteBusiness={vi.fn()} />, { theme: classicAuthTheme() })
    fireEvent.click(view.getByRole('button', { name: 'Favorite' }))
    expect(view.getByTestId('where')).toHaveTextContent('/store/bocado?category=3')
    expect(view.getByTestId('login-window')).toBeInTheDocument()
    expect(view.getByTestId('auth-dialog')).toHaveAttribute('data-width', '440')
  })

  it('the sign in of the favorites page (its window with the classic design is in favoritesPage)', () => {
    const view = renderAt(<FavoriteSignIn />, { path: '/favorite' })
    fireEvent.click(view.getByRole('button', { name: 'Login' }))
    expect(view.getByTestId('where')).toHaveTextContent('/acceso?volver=%2Ffavorite')
  })

  it('the landing\'s header', () => {
    const view = renderAt(<MarketplaceHeader />, { path: '/' })
    fireEvent.click(view.getByRole('button', { name: 'Sign in' }))
    expect(view.getByTestId('where')).toHaveTextContent('/acceso?volver=%2F')
    expect(view.queryByTestId('auth-dialog')).toBeNull()
  })
})
