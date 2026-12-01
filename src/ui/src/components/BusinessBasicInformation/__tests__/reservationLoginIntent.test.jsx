import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { useLocation } from 'react-router-dom'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { businessFixture } from '../../__tests__/helpers/menuTestMocks'
import { classicAuthTheme } from '../../__tests__/helpers/authClassicTheme'
import { BusinessInfoComponent } from '../BusinessInfoComponent'

// when the reservation needs an account, the login opens with the
// visitor's intent remembered: a login that works opens the reservation panel,
// closing the login forgets it.

const state = vi.hoisted(() => ({
  session: { auth: false, user: {}, loading: false },
  configs: {},
  login: vi.fn()
}))

vi.mock('~ui/hooks/useWindowSize', () => ({ useWindowSize: () => ({ width: 1024, height: 768 }) }))
vi.mock('~ui/src/components/BusinessReservation', () => ({ BusinessReservation: () => <div data-testid='reservation-panel' /> }))
vi.mock('~ui/src/components/BusinessStickyHeader', () => ({ BusinessStickyHeader: () => null }))
// the login modal is the one with a width of its own (the window's); its X is a button
vi.mock('~ui/src/components/Overlay/overlays', () => ({
  DialogOverlay: ({ open, onClose, width, children }) => (open
    ? (
      <div>
        {width && <button data-testid='close-auth' onClick={onClose}>close</button>}
        {children}
      </div>
      )
    : null)
}))
vi.mock('~ui/src/components/LoginForm', () => ({
  LoginForm: ({ handleSuccessLogin, elementLinkToSignup }) => (
    <div data-testid='login-form'>
      <button data-testid='login-ok' onClick={() => handleSuccessLogin({ id: 8, email: 'owner@example.com' })}>ok</button>
      <button data-testid='login-failed' onClick={() => handleSuccessLogin(null)}>failed</button>
      {elementLinkToSignup}
    </div>
  )
}))
vi.mock('~ui/src/components/SignUpForm', () => ({
  SignUpForm: ({ elementLinkToLogin, handleSuccessSignup }) => (
    <div data-testid='signup-form'>
      <button data-testid='signup-ok' onClick={() => handleSuccessSignup({ id: 9, session: { access_token: 'tok' } })}>ok</button>
      <button data-testid='signup-pending' onClick={() => handleSuccessSignup({ id: 9 })}>pending</button>
      {elementLinkToLogin}
    </div>
  )
}))
vi.mock('~ui/src/components/ForgotPasswordForm', () => ({ ForgotPasswordForm: () => null }))
vi.mock('~ui/src/design-system/components/Select', () => ({ Select: () => <div data-testid='sort' /> }))
vi.mock('~components/contexts/OrderContext', () => ({
  useOrder: () => [{ options: { type: 9 } }, { refreshOrderOptions: vi.fn() }]
}))
vi.mock('~components/contexts/SessionContext', () => ({
  useSession: () => [state.session, { login: state.login }]
}))
vi.mock('~components/contexts/ConfigContext', () => ({
  useConfig: () => [{ configs: state.configs }]
}))
vi.mock('~components/contexts/ApiContext', () => ({
  useApi: () => [{ users: () => ({ save: vi.fn() }) }, {}]
}))
vi.mock('~components/contexts/ToastContext', () => ({
  useToast: () => [[], { showToast: vi.fn() }],
  ToastType: { Error: 'error', Success: 'success', Info: 'info' }
}))

// reservations on, guests not allowed to book: the visitor must log in
const configs = {
  reservation_enabled: { value: '1' },
  guest_checkout_enabled: { value: '1' },
  allowed_order_types_guest_checkout: { value: 'delivery|pickup' }
}

const props = {
  loading: false,
  business: { ...businessFixture },
  categoryState: { products: [{ id: 1 }] },
  setOpenBusinessInformation: vi.fn(),
  setIsBusinessReviews: vi.fn(),
  setIsPreOrder: vi.fn(),
  handleFavoriteBusiness: vi.fn()
}

// the window is the classic design of the theme (the default one is the access page)
const render = () => renderWithProviders(<BusinessInfoComponent {...props} business={{ ...businessFixture, configs: [] }} />, { theme: classicAuthTheme() })

const Where = () => {
  const location = useLocation()
  return <output data-testid='where'>{`${location.pathname}${location.search}`}</output>
}
// the access page is the default design: the real theme and router, and where the visitor is
const renderOnPage = (path, businessProps = {}, extra = {}) => renderWithProviders(
  <><BusinessInfoComponent {...props} {...extra} business={{ ...businessFixture, configs: [], ...businessProps }} /><Where /></>,
  { initialEntries: [path] }
)

const reservationButton = () => document.querySelector('[data-doc-control="business-reservation-entry"]')

beforeEach(() => {
  vi.clearAllMocks()
  state.session = { auth: false, user: {}, loading: false }
  state.configs = configs
})

describe('the reservation panel after the login it asked for', () => {
  it('the auto-open asks for login; a successful login opens the panel and closes the login', async () => {
    render()
    fireEvent.click(await screen.findByTestId('login-ok'))
    expect(await screen.findByTestId('reservation-panel')).toBeInTheDocument()
    expect(screen.queryByTestId('login-form')).toBeNull()
  })

  it('the Reservations button: login opened by the click, then the panel', async () => {
    render()
    fireEvent.click(await screen.findByTestId('close-auth'))
    expect(screen.queryByTestId('login-form')).toBeNull()

    fireEvent.click(reservationButton())
    fireEvent.click(await screen.findByTestId('login-ok'))

    expect(await screen.findByTestId('reservation-panel')).toBeInTheDocument()
    expect(screen.queryByTestId('login-form')).toBeNull()
  })

  it('the intent survives going to sign up and back to login', async () => {
    render()
    await screen.findByTestId('login-form')
    fireEvent.click(screen.getByText('Create account'))
    expect(screen.getByTestId('signup-form')).toBeInTheDocument()
    fireEvent.click(screen.getByText('Login'))
    fireEvent.click(await screen.findByTestId('login-ok'))
    expect(await screen.findByTestId('reservation-panel')).toBeInTheDocument()
  })

  it('a sign up that started in Reservations ends in the panel, with the session logged in', async () => {
    render()
    await screen.findByTestId('login-form')
    fireEvent.click(screen.getByText('Create account'))
    fireEvent.click(screen.getByTestId('signup-ok'))
    expect(await screen.findByTestId('reservation-panel')).toBeInTheDocument()
    expect(screen.queryByTestId('signup-form')).toBeNull()
    expect(state.login).toHaveBeenCalledWith({ user: expect.objectContaining({ id: 9 }), token: 'tok' })
  })

  it('a sign up that gave no session opens no panel', async () => {
    render()
    await screen.findByTestId('login-form')
    fireEvent.click(screen.getByText('Create account'))
    fireEvent.click(screen.getByTestId('signup-pending'))
    expect(screen.queryByTestId('reservation-panel')).toBeNull()
  })

  it('the login opened by the favorite heart is not a reservation: no panel after it, whatever the reservations setting', async () => {
    state.configs = { ...configs, reservation_enabled: { value: '0' } }
    const { container } = render()
    fireEvent.click(container.querySelector('button[aria-pressed]'))
    fireEvent.click(await screen.findByTestId('login-ok'))
    expect(screen.queryByTestId('login-form')).toBeNull()
    expect(screen.queryByTestId('reservation-panel')).toBeNull()
  })

  it('a login without a user changes nothing: the login stays and no panel opens', async () => {
    render()
    fireEvent.click(await screen.findByTestId('login-failed'))
    expect(screen.getByTestId('login-form')).toBeInTheDocument()
    expect(screen.queryByTestId('reservation-panel')).toBeNull()
  })

  it('a cancelled login opens no panel, and a later login for something else does not either', async () => {
    render()
    fireEvent.click(await screen.findByTestId('close-auth'))
    expect(screen.queryByTestId('login-form')).toBeNull()
    expect(screen.queryByTestId('reservation-panel')).toBeNull()

    // the login opened again by other means: the intent was forgotten with the cancel
    fireEvent.click(reservationButton())
    fireEvent.click(await screen.findByTestId('close-auth'))
    expect(screen.queryByTestId('reservation-panel')).toBeNull()
  })

  it('without the need of an account the panel opens with no login', async () => {
    state.configs = { ...configs, allowed_order_types_guest_checkout: { value: 'delivery|reservation' } }
    render()
    expect(await screen.findByTestId('reservation-panel')).toBeInTheDocument()
    expect(screen.queryByTestId('login-form')).toBeNull()
  })
})

describe('the reservation login with the access page ', () => {
  it('the auto-open does not send the visitor away: Back from the access page would bring them back to it', async () => {
    renderOnPage('/store/bocado')
    expect(await screen.findByTestId('where')).toHaveTextContent('/store/bocado')
    expect(screen.getByTestId('where')).not.toHaveTextContent('/acceso')
    expect(screen.queryByTestId('login-form')).toBeNull()
  })

  it('the Reservations button goes to the access page, and what it came to do travels in `volver`', async () => {
    renderOnPage('/store/bocado?category=3')
    fireEvent.click(reservationButton())
    expect(screen.getByTestId('where')).toHaveTextContent(`/acceso?volver=${encodeURIComponent('/store/bocado?category=3&reservar=1')}`)
  })

  it('back with the mark and a session, the panel opens and the mark leaves the URL', async () => {
    state.session = { auth: true, user: { id: 8, email: 'owner@example.com' }, loading: false }
    renderOnPage('/store/bocado?reservar=1&category=3', {}, { categoryState: { products: [] } })
    expect(await screen.findByTestId('reservation-panel')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent(/^\/store\/bocado\?category=3$/))
  })

  it('back with the mark but without a session, nothing opens and the mark leaves the URL', async () => {
    renderOnPage('/store/bocado?reservar=1', {}, { categoryState: { products: [] } })
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent(/^\/store\/bocado$/))
    expect(screen.queryByTestId('reservation-panel')).toBeNull()
  })

  it('the favorite heart goes to the access page too, without the mark', () => {
    state.configs = { ...configs, reservation_enabled: { value: '0' } }
    const { container } = renderOnPage('/store/bocado')
    fireEvent.click(container.querySelector('button[aria-pressed]'))
    expect(screen.getByTestId('where')).toHaveTextContent(`/acceso?volver=${encodeURIComponent('/store/bocado')}`)
  })
})
