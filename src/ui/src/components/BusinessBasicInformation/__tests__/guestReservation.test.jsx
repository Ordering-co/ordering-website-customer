import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { businessFixture } from '../../__tests__/helpers/menuTestMocks'
import { classicAuthTheme } from '../../__tests__/helpers/authClassicTheme'
import { BusinessInfoComponent } from '../BusinessInfoComponent'

// a reservation is one more type of
// allowed_order_types_guest_checkout. The button and the auto-open share one
// way in: without the permission the visitor, with no session or with a guest
// one, gets login/signup and no guest is created; with it, the current flow.

const state = vi.hoisted(() => ({
  session: { auth: false, user: {}, loading: false },
  configs: {},
  login: vi.fn(),
  save: vi.fn(),
  showToast: vi.fn()
}))

vi.mock('~ui/hooks/useWindowSize', () => ({ useWindowSize: () => ({ width: 1024, height: 768 }) }))
vi.mock('~ui/src/components/BusinessReservation', () => ({ BusinessReservation: () => <div data-testid='reservation-panel' /> }))
vi.mock('~ui/src/components/BusinessStickyHeader', () => ({ BusinessStickyHeader: () => null }))
vi.mock('~ui/src/components/Overlay/overlays', () => ({
  DialogOverlay: ({ open, children }) => (open ? <div>{children}</div> : null)
}))
vi.mock('~ui/src/components/LoginForm', () => ({ LoginForm: () => <div data-testid='login-form' /> }))
vi.mock('~ui/src/components/SignUpForm', () => ({ SignUpForm: () => <div data-testid='signup-form' /> }))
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
  useApi: () => [{ users: () => ({ save: state.save }) }, {}]
}))
vi.mock('~components/contexts/ToastContext', () => ({
  useToast: () => [[], { showToast: state.showToast }],
  ToastType: { Error: 'error', Success: 'success', Info: 'info' }
}))

const settings = (allowed) => ({
  reservation_enabled: { value: '1' },
  guest_checkout_enabled: { value: '1' },
  allowed_order_types_guest_checkout: { value: allowed ? 'delivery|reservation' : 'delivery|pickup' }
})

const SESSIONS = {
  none: { auth: false, user: {}, loading: false },
  guest: { auth: true, user: { id: 7, guest_id: 'guest-1' }, loading: false },
  account: { auth: true, user: { id: 8, email: 'owner@example.com' }, loading: false }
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

const reservationButton = () => document.querySelector('[data-doc-control="business-reservation-entry"]')

beforeEach(() => {
  vi.clearAllMocks()
  state.session = SESSIONS.none
  state.configs = settings(true)
  state.save.mockResolvedValue({ content: { error: false, result: { id: 7, guest_id: 'guest-1', session: { access_token: 'tok' } } } })
})

describe('guest reservations follow allowed_order_types_guest_checkout (auto-open)', () => {
  it.each([
    ['without a session', 'none'],
    ['with a guest session', 'guest']
  ])('%s and the reservation allowed: the panel opens, with no login', async (_label, session) => {
    state.session = SESSIONS[session]
    render()
    expect(await screen.findByTestId('reservation-panel')).toBeInTheDocument()
    expect(screen.queryByTestId('login-form')).toBeNull()
    expect(state.save).not.toHaveBeenCalled()
  })

  it.each([
    ['without a session', 'none'],
    ['with a guest session', 'guest']
  ])('%s and the reservation not allowed: login opens, no panel and no guest', async (_label, session) => {
    state.session = SESSIONS[session]
    state.configs = settings(false)
    render()
    expect(await screen.findByTestId('login-form')).toBeInTheDocument()
    expect(screen.queryByTestId('reservation-panel')).toBeNull()
    expect(state.save).not.toHaveBeenCalled()
    expect(state.login).not.toHaveBeenCalled()
  })

  it.each([true, false])('with an account (reservation allowed: %s): the panel opens, with no login', async (allowed) => {
    state.session = SESSIONS.account
    state.configs = settings(allowed)
    render()
    expect(await screen.findByTestId('reservation-panel')).toBeInTheDocument()
    expect(screen.queryByTestId('login-form')).toBeNull()
    expect(state.save).not.toHaveBeenCalled()
  })

  it('guest checkout turned off: the reservation listed is not enough, login opens', async () => {
    state.configs = { ...settings(true), guest_checkout_enabled: { value: '0' } }
    render()
    expect(await screen.findByTestId('login-form')).toBeInTheDocument()
    expect(screen.queryByTestId('reservation-panel')).toBeNull()
  })

  it('waits for the session to load before it decides', () => {
    state.session = { auth: false, user: {}, loading: true }
    state.configs = settings(false)
    render()
    expect(screen.queryByTestId('login-form')).toBeNull()
    expect(screen.queryByTestId('reservation-panel')).toBeNull()
  })
})

describe('guest reservations follow allowed_order_types_guest_checkout (Reservations button)', () => {
  it('without a session and allowed: the click creates the guest, logs it in and opens the panel', async () => {
    render()
    await screen.findByTestId('reservation-panel')
    expect(state.save).not.toHaveBeenCalled()

    fireEvent.click(reservationButton())

    await waitFor(() => expect(state.save).toHaveBeenCalledTimes(1))
    expect(state.save).toHaveBeenCalledWith({ guest_token: expect.any(String) })
    expect(state.login).toHaveBeenCalledWith({ user: expect.objectContaining({ guest_id: 'guest-1' }), token: 'tok' })
    expect(screen.queryByTestId('login-form')).toBeNull()
  })

  it.each([
    ['without a session', 'none'],
    ['with a guest session', 'guest']
  ])('%s and not allowed: the click asks for login and creates no guest', async (_label, session) => {
    state.session = SESSIONS[session]
    state.configs = settings(false)
    render()
    await screen.findByTestId('login-form')

    fireEvent.click(reservationButton())

    expect(await screen.findByTestId('login-form')).toBeInTheDocument()
    expect(screen.queryByTestId('reservation-panel')).toBeNull()
    expect(state.save).not.toHaveBeenCalled()
    expect(state.login).not.toHaveBeenCalled()
  })

  it.each([true, false])('with an account (allowed: %s): the click opens the panel and creates no guest', async (allowed) => {
    state.session = SESSIONS.account
    state.configs = settings(allowed)
    render()
    await screen.findByTestId('reservation-panel')

    fireEvent.click(reservationButton())

    expect(screen.getByTestId('reservation-panel')).toBeInTheDocument()
    expect(screen.queryByTestId('login-form')).toBeNull()
    expect(state.save).not.toHaveBeenCalled()
  })

  it('an error creating the guest shows its message and opens nothing more', async () => {
    state.save.mockResolvedValue({ content: { error: true, result: ['Guest failed'] } })
    render()
    await screen.findByTestId('reservation-panel')

    fireEvent.click(reservationButton())

    await waitFor(() => expect(state.showToast).toHaveBeenCalledWith('error', 'Guest failed'))
    expect(state.login).not.toHaveBeenCalled()
  })
})
