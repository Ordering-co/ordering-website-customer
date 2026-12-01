import React from 'react'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { Route } from 'react-router-dom'
import { fireEvent } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../../../ui/src/styles/__tests__/themeTestUtils'
import { marketplaceSections } from '../../marketplace'

const MarketplaceHero = marketplaceSections.hero

const orderState = vi.hoisted(() => ({ current: { options: {}, loading: false, carts: {} } }))
vi.mock('~components/contexts/OrderContext', () => ({
  useOrder: () => [orderState.current, { refreshOrderOptions: vi.fn() }]
}))
vi.mock('~components/contexts/SessionContext', () => ({
  useSession: () => [{ auth: false, loading: false, user: {} }, { login: vi.fn() }]
}))
vi.mock('~ui/src/components/AddressSheet/LazyAddressSheet', () => ({
  LazyAddressSheet: ({ open }) => (open ? <div data-testid='address-sheet' /> : null)
}))
vi.mock('~ui/src/components/LoginForm', () => ({ LoginForm: () => null }))
vi.mock('~ui/src/components/SignUpForm', () => ({ SignUpForm: () => null }))
vi.mock('~ui/src/components/ForgotPasswordForm', () => ({ ForgotPasswordForm: () => null }))

const withTemplate = (template) => themeWithValues((values) => {
  values.components.home_hero.base = { ...values.components.home_hero.base, template }
  return values
})

const page = (props) => renderWithProviders(
  <>
    <MarketplaceHero />
    <Route path='*' render={({ location }) => <span data-testid='path'>{location.pathname + location.search}</span>} />
  </>,
  { theme: withTemplate('hero'), ...props }
)

describe('MarketplaceHero (landing section), design hero (the home\'s banner)', () => {
  beforeEach(() => {
    orderState.current = { options: {}, loading: false, carts: {} }
  })

  it('is the home\'s hero: its title is the one h1, and it has no account row', () => {
    const { container, getByRole, queryByText } = page()
    expect(container.querySelectorAll('h1')).toHaveLength(1)
    expect(getByRole('heading', { level: 1 })).toHaveTextContent('Shop easily, quickly, and securely.')
    expect(queryByText('Do you have an account?')).toBeNull()
  })

  it('searching with an address in the order takes the customer to the stores (/search)', () => {
    orderState.current = { options: { address: { address: '350 5th Ave', location: { lat: 40.7, lng: -74 } } }, loading: false, carts: {} }
    const { getByRole, getByTestId } = page()
    fireEvent.click(getByRole('button', { name: 'See stores' }))
    expect(getByTestId('path')).toHaveTextContent(/^\/search$/)
  })

  it('with only the location of the URL it carries it to /search', () => {
    const { getByRole, getByTestId } = page({ initialEntries: ['/?lat=40.7&lng=-74'] })
    fireEvent.click(getByRole('button', { name: 'See stores' }))
    expect(getByTestId('path')).toHaveTextContent('/search?lat=40.7&lng=-74')
  })

  it('without any location it asks for the address (the sheet) instead of leaving', () => {
    const { getByRole, getByTestId } = page()
    fireEvent.click(getByRole('button', { name: 'See stores' }))
    expect(getByTestId('address-sheet')).toBeInTheDocument()
    expect(getByTestId('path')).toHaveTextContent(/^\/$/)
  })
})

describe('MarketplaceHero, design nearby (only the band: no list of stores)', () => {
  beforeEach(() => {
    orderState.current = { options: {}, loading: false, carts: {} }
  })

  it('shows the title, the field and "See stores"; the field opens the sheet and the button goes to the stores with an address', () => {
    const view = page({ theme: withTemplate('nearby') })
    expect(view.container.querySelectorAll('h1')).toHaveLength(1)
    expect(view.container.querySelector('[data-doc-section="landing-nearby-band"]')).not.toBeNull()
    expect(view.container.querySelector('[data-doc-section="website-home-hero"]')).toBeNull()
    fireEvent.click(view.container.querySelector('[data-doc-control="website-location-open"]'))
    expect(view.getByTestId('address-sheet')).toBeInTheDocument()
    view.unmount()

    orderState.current = { options: { address: { address: '350 5th Ave', location: { lat: 40.7, lng: -74 } } }, loading: false, carts: {} }
    const located = page({ theme: withTemplate('nearby') })
    fireEvent.click(located.getByRole('button', { name: 'See stores' }))
    expect(located.getByTestId('path')).toHaveTextContent(/^\/search$/)
  })
})

describe('MarketplaceHero, design explore (only its head: no mosaic)', () => {
  beforeEach(() => {
    orderState.current = { options: {}, loading: false, carts: {} }
  })

  it('shows the headline (the one h1), the address link and "See stores", without the mosaic of types', () => {
    const view = page({ theme: withTemplate('explore') })
    expect(view.container.querySelectorAll('h1')).toHaveLength(1)
    expect(view.getByRole('heading', { level: 1 })).toHaveTextContent('What are we ordering today?')
    expect(view.container.querySelector('[data-doc-section="website-home-explore-types"]')).toBeNull()
    fireEvent.click(view.getByRole('button', { name: /Add your address/ }))
    expect(view.getByTestId('address-sheet')).toBeInTheDocument()
    view.unmount()

    orderState.current = { options: { address: { address: '350 5th Ave', location: { lat: 40.7, lng: -74 } } }, loading: false, carts: {} }
    const located = page({ theme: withTemplate('explore') })
    expect(located.getByRole('button', { name: /350 5th Ave/ })).toBeInTheDocument()
    fireEvent.click(located.getByRole('button', { name: 'See stores' }))
    expect(located.getByTestId('path')).toHaveTextContent(/^\/search$/)
  })
})
