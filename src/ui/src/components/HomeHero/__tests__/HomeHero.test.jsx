import React from 'react'
import { describe, expect, it, vi, beforeEach, beforeAll, afterAll } from 'vitest'
import { act, fireEvent, waitFor, within } from '@testing-library/react'
import { renderWithClassicAuth as renderWithProviders } from '~ui/src/components/__tests__/helpers/authClassicTheme'
import { cssFor, renderWith, themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { HomeHero } from '../index'
import { HeroContainer, Title } from '../styles'

const sessionState = vi.hoisted(() => ({
  auth: false,
  loading: false,
  login: vi.fn()
}))

vi.mock('~components/contexts/SessionContext', () => ({
  useSession: () => [{ auth: sessionState.auth, loading: sessionState.loading, user: {} }, { login: sessionState.login }]
}))

const orderState = vi.hoisted(() => ({
  current: { options: { address: {} }, loading: false, carts: {} }
}))

vi.mock('~components/contexts/OrderContext', () => ({
  useOrder: () => [orderState.current, { refreshOrderOptions: vi.fn() }]
}))

const translations = vi.hoisted(() => ({ current: {} }))

vi.mock('~components/contexts/LanguageContext', () => ({
  useLanguage: () => [{ language: { code: 'en' } }, (key, fallback) => translations.current[key] ?? fallback]
}))

vi.mock('~ui/hooks/useWindowSize', () => ({
  useWindowSize: () => ({ width: 400, height: 800 })
}))
// the window of that phone, for the theme's platform too (below 576px
// themeVisible answers platforms.mobile_web.visibility)
const realInnerWidth = window.innerWidth
const setInnerWidth = (value) => Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value })
beforeAll(() => setInnerWidth(400))
afterAll(() => setInnerWidth(realInnerWidth))

// the address sheet loads when it first opens; here it is a marker of being open
vi.mock('~ui/src/components/AddressSheet/LazyAddressSheet', () => ({
  LazyAddressSheet: ({ open, onSelected }) => (open ? <div role='dialog' aria-label='Address sheet'><button type='button' onClick={() => onSelected({ location: { lat: 1, lng: 2 } })}>pick</button></div> : null)
}))
const savedList = vi.hoisted(() => ({ props: null }))
vi.mock('~components/components/AddressList', () => ({
  AddressList: (props) => {
    savedList.props = props
    return <div data-testid='saved-addresses' />
  }
}))
vi.mock('~ui/src/components/LoginForm', () => ({
  LoginForm: ({ elementLinkToSignup, elementLinkToForgotPassword }) => (
    <div data-testid='login-form'>
      {elementLinkToSignup}
      {elementLinkToForgotPassword}
    </div>
  )
}))
vi.mock('~ui/src/components/SignUpForm', () => ({
  SignUpForm: () => <div data-testid='signup-form' />
}))
vi.mock('~ui/src/components/ForgotPasswordForm', () => ({
  ForgotPasswordForm: () => <div data-testid='forgot-form' />
}))

const withHeroImages = (values) => {
  values.images.home_hero = 'hero.jpg'
  values.images.home_hero_mobile = 'hero-m.jpg'
  return values
}
const heroTheme = themeWithValues(withHeroImages)

describe('HomeHero', () => {
  beforeEach(() => {
    sessionState.auth = false
    sessionState.loading = false
    orderState.current = { options: { address: {} }, loading: false, carts: {} }
    translations.current = {}
  })

  it('the button reads its own key (HOME_HERO_SEE_STORES), not the shared SEARCH; without an address it asks for it instead of leaving', async () => {
    translations.current = { HOME_HERO_SEE_STORES: 'Find restaurants near me', SEARCH: 'Shared search' }
    const onFindBusiness = vi.fn()
    const { container, getByText, findByRole, queryByText } = renderWithProviders(
      <HomeHero onFindBusiness={onFindBusiness} />,
      { theme: heroTheme }
    )
    const button = container.querySelector('[data-doc-control="website-find-businesses"]')
    expect(button).toHaveTextContent('Find restaurants near me')
    expect(queryByText('Shared search')).toBeNull()
    fireEvent.click(getByText('Find restaurants near me'))
    expect(await findByRole('dialog', { name: 'Address sheet' })).toBeInTheDocument()
    expect(onFindBusiness).not.toHaveBeenCalled()
  })

  it('"See stores" without an address opens the address sheet, and the address chosen takes the customer to the stores', async () => {
    const onFindBusiness = vi.fn()
    const { getByText, findByRole } = renderWithProviders(
      <HomeHero onFindBusiness={onFindBusiness} />,
      { theme: heroTheme }
    )
    expect(getByText('See stores')).toBeInTheDocument()
    fireEvent.click(getByText('See stores'))
    const sheet = await findByRole('dialog', { name: 'Address sheet' })
    expect(onFindBusiness).not.toHaveBeenCalled()
    fireEvent.click(within(sheet).getByText('pick'))
    expect(onFindBusiness).toHaveBeenCalledTimes(1)
  })

  it('the field is a button that opens the address sheet (never a "Guest" dialog) and shows the order\'s address once there is one', async () => {
    const view = renderWithProviders(<HomeHero onFindBusiness={vi.fn()} />, { theme: heroTheme })
    const field = view.container.querySelector('[data-doc-control="website-location-open"]')
    expect(field).toHaveAttribute('aria-haspopup', 'dialog')
    expect(field).toHaveTextContent('Enter where you want your order delivered.')
    fireEvent.click(field)
    expect(await view.findByRole('dialog', { name: 'Address sheet' })).toBeInTheDocument()
    expect(view.queryByRole('dialog', { name: 'Guest' })).toBeNull()
    view.unmount()

    orderState.current = { options: { type: 1, address: { address: '1 Main St', location: { lat: 1, lng: 2 } } }, loading: false, carts: {} }
    const located = renderWithProviders(<HomeHero onFindBusiness={vi.fn()} />, { theme: heroTheme })
    const locatedField = located.container.querySelector('[data-doc-control="website-location-open"]')
    expect(locatedField).toHaveTextContent('Delivery address')
    expect(locatedField).toHaveTextContent('1 Main St')
    expect(locatedField).toHaveTextContent('Change')
    located.unmount()

    orderState.current = { options: { type: 2, address: { address: '1 Main St' } }, loading: false, carts: {} }
    const pickup = renderWithProviders(<HomeHero onFindBusiness={vi.fn()} />, { theme: heroTheme })
    expect(pickup.container.querySelector('[data-doc-control="website-location-open"]')).toHaveTextContent('Pickup address')
  })

  it('a signed-in customer without an address is not interrupted: no modal opens by itself (the 1.5 s prompt is gone)', async () => {
    vi.useFakeTimers()
    try {
      sessionState.auth = true
      const { queryByRole, getByTestId } = renderWithProviders(<HomeHero onFindBusiness={vi.fn()} />, { theme: heroTheme })
      await act(async () => { vi.advanceTimersByTime(5000) })
      expect(queryByRole('dialog')).toBeNull()
      // their saved addresses are offered as chips instead
      expect(getByTestId('saved-addresses')).toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })

  it('in customer mode the chips are the customer\'s saved addresses (user-customer); otherwise the session\'s own', () => {
    sessionState.auth = true
    window.localStorage.setItem('user-customer', JSON.stringify({ id: 42 }))
    try {
      renderWithProviders(<HomeHero onFindBusiness={vi.fn()} />, { theme: heroTheme })
      expect(savedList.props.userId).toBe(42)
    } finally {
      window.localStorage.removeItem('user-customer')
    }
    renderWithProviders(<HomeHero onFindBusiness={vi.fn()} />, { theme: heroTheme })
    expect(savedList.props.userId).toBeNull()
  })

  it('calls onFindBusiness when address location exists', () => {
    orderState.current = {
      options: { address: { address: '1 Main', location: { lat: 1, lng: 2 } } },
      loading: false,
      carts: {}
    }
    const onFindBusiness = vi.fn()
    const { getByText, queryByRole } = renderWithProviders(
      <HomeHero onFindBusiness={onFindBusiness} />,
      { theme: heroTheme }
    )
    fireEvent.click(getByText('See stores'))
    expect(onFindBusiness).toHaveBeenCalled()
    expect(queryByRole('dialog')).toBeNull()
  })

  it('on a phone the account is one row ("Do you have an account?" and its button), not the block of 30vh; the button opens the base dialog, closed only by its close (onRemove, as on main)', async () => {
    const { container, getByText, findByRole, queryByRole } = renderWithProviders(
      <HomeHero onFindBusiness={vi.fn()} />,
      { theme: heroTheme }
    )
    expect(getByText('Do you have an account?')).toBeInTheDocument()
    expect(cssFor(container.querySelector('[data-doc-section="website-home-hero"]')).replace(/\s+/g, '')).not.toContain('margin-bottom:30vh;')
    fireEvent.click(getByText('Log in'))
    const dialog = await findByRole('dialog')
    expect(dialog.getAttribute('data-slot')).toBe('dialog-content')
    expect(within(dialog).getByTestId('login-form')).toBeInTheDocument()
    // no onClose: Escape leaves it open, as the legacy authModal did
    fireEvent.keyDown(dialog, { key: 'Escape' })
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(queryByRole('dialog')).toBe(dialog)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(queryByRole('dialog')).toBeNull())
  })

  it('hideLoginAccount leaves out the account row (and the saved addresses); the search is still there', () => {
    const shown = renderWithProviders(<HomeHero onFindBusiness={vi.fn()} />, { theme: heroTheme })
    expect(shown.getByText('Do you have an account?')).toBeInTheDocument()
    shown.unmount()
    const hidden = renderWithProviders(<HomeHero onFindBusiness={vi.fn()} hideLoginAccount />, { theme: heroTheme })
    expect(hidden.queryByText('Do you have an account?')).toBeNull()
    expect(hidden.queryByRole('button', { name: 'Log in' })).toBeNull()
    expect(hidden.getByRole('button', { name: 'See stores' })).toBeInTheDocument()
  })

  it('the highlighted words of the title come from their own translation, so they work in any language (or are not drawn)', () => {
    const english = renderWithProviders(<HomeHero onFindBusiness={vi.fn()} />, { theme: heroTheme })
    expect([...english.getByRole('heading', { level: 1 }).querySelectorAll('.highlight')].map((node) => node.textContent)).toEqual(['easily', 'quickly', 'securely'])
    english.unmount()

    translations.current = { TITLE_HOME_2: 'Compra fácil, rápido y seguro.' }
    const noWords = renderWithProviders(<HomeHero onFindBusiness={vi.fn()} />, { theme: heroTheme })
    expect(noWords.getByRole('heading', { level: 1 })).toHaveTextContent('Compra fácil, rápido y seguro.')
    expect(noWords.getByRole('heading', { level: 1 }).querySelector('.highlight')).toBeNull()
    noWords.unmount()

    translations.current = { TITLE_HOME_2: 'Compra fácil, rápido y seguro.', TITLE_HOME_2_HIGHLIGHT: 'fácil|rápido|seguro' }
    const spanish = renderWithProviders(<HomeHero onFindBusiness={vi.fn()} />, { theme: heroTheme })
    const title = spanish.getByRole('heading', { level: 1 })
    expect(title).toHaveTextContent('Compra fácil, rápido y seguro.')
    expect([...title.querySelectorAll('.highlight')].map((node) => node.textContent)).toEqual(['fácil', 'rápido', 'seguro'])
  })

  it('without a photo the banner is a band of the theme\'s primary color and the title is its on_primary (a theme\'s image is never empty: the bundle\'s fills it, so the band is the styles\' own case)', () => {
    const theme = themeWithValues()
    const { container, getByRole } = renderWith(theme, (
      <HeroContainer data-doc-section='band' bgimage={null}>
        <Title $band>Band</Title>
      </HeroContainer>
    ))
    const hero = container.querySelector('[data-doc-section="band"]')
    expect(hero.style.backgroundImage).toBe('')
    const css = cssFor(hero).replace(/\s+/g, '')
    expect(css).toContain(`background-color:${theme.values.tokens.color.primary};`)
    expect(css).not.toContain('linear-gradient')
    expect(cssFor(getByRole('heading', { level: 1 })).replace(/\s+/g, '')).toContain(`color:${theme.values.tokens.color.on_primary};`)
  })

  it('over a photo the banner has the store\'s veil and a gradient scrim under the text', () => {
    const { container } = renderWithProviders(<HomeHero onFindBusiness={vi.fn()} />, { theme: heroTheme })
    const css = cssFor(container.querySelector('[data-doc-section="website-home-hero"]')).replace(/\s+/g, '')
    expect(css).toContain(`background-color:${heroTheme.values.components.home_hero.base.overlay};`)
    expect(css).toMatch(/linear-gradient\(tobottom,/)
  })

  it('switches auth modal to signup from login link', () => {
    const { getByText, getByTestId } = renderWithProviders(
      <HomeHero onFindBusiness={vi.fn()} />,
      { theme: heroTheme }
    )
    fireEvent.click(getByText('Log in'))
    fireEvent.click(getByText('Create account'))
    expect(getByTestId('signup-form')).toBeInTheDocument()
  })

  it('the mobile logo over the hero is the theme\'s isotype for dark backgrounds (images.isotype_inverse), else its isotype', () => {
    const ISOTYPE = 'https://cdn.test/isotype-inverse.svg'
    const PLAIN_ISOTYPE = 'https://cdn.test/isotype.svg'
    const LOGOTYPE = 'https://cdn.test/logotype-inverse.svg'
    const withImages = (images) => themeWithValues((values) => ({ ...values, images: { ...values.images, ...images } }))
    const both = renderWithProviders(<HomeHero onFindBusiness={vi.fn()} />, { theme: withImages({ isotype_inverse: ISOTYPE, logotype_inverse: LOGOTYPE }) })
    expect(both.getByAltText('Logo')).toHaveAttribute('src', ISOTYPE)
    both.unmount()
    // the fallback is the isotype, not the other inverse
    const noIsotypeInverse = renderWithProviders(<HomeHero onFindBusiness={vi.fn()} />, { theme: withImages({ logotype_inverse: LOGOTYPE, isotype: PLAIN_ISOTYPE }) })
    expect(noIsotypeInverse.getByAltText('Logo')).toHaveAttribute('src', PLAIN_ISOTYPE)
  })

  it('in dark mode a phone without an isotype takes the inverse logotype; without one, the logotype on its plate', () => {
    const NORMAL = 'https://cdn.test/logotype.svg'
    const INVERSE = 'https://cdn.test/logotype-inverse.svg'
    const darkWith = (images) => themeWithValues((values) => ({ ...values, images: { ...values.images, logotype: NORMAL, isotype: '', ...images } })).dark
    const inverse = renderWithProviders(<HomeHero onFindBusiness={vi.fn()} />, { theme: darkWith({ logotype_inverse: INVERSE }) })
    expect(inverse.getByAltText('Logo')).toHaveAttribute('src', INVERSE)
    expect(inverse.getByAltText('Logo')).not.toHaveAttribute('data-logo-plate')
    inverse.unmount()
    const plain = renderWithProviders(<HomeHero onFindBusiness={vi.fn()} />, { theme: darkWith({ logotype_inverse: '' }) })
    expect(plain.getByAltText('Logo')).toHaveAttribute('src', NORMAL)
    expect(plain.getByAltText('Logo')).toHaveAttribute('data-logo-plate', 'true')
  })
})
