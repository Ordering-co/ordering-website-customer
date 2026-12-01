import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { useLocation } from 'react-router-dom'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { AuthPage } from '../index'

// The page with the REAL controllers of the submodule (login, sign up, recovery), their real state and effects.
// The boundaries are the test's: the API (`ordering`), the configs, the session and the fields of the sign up.
const h = vi.hoisted(() => {
  const login = vi.fn()
  const users = { auth: vi.fn(), save: vi.fn(), forgotPassword: vi.fn() }
  const ordering = {
    project: 'demo',
    root: 'https://api.test',
    appId: 'web',
    appInternalName: 'web',
    setAccessToken: vi.fn(() => ({ users: () => users })),
    users: () => users,
    businesses: vi.fn()
  }
  return {
    login,
    users,
    ordering,
    configTuple: [{ configs: {} }],
    sessionTuple: [{ auth: false, user: {} }, { login }],
    apiTuple: [ordering, { setOrdering: vi.fn() }],
    orderTuple: [{ options: {}, carts: {} }, {}],
    validationTuple: [{ loading: false, fields: { checkout: {} } }, async () => {}]
  }
})

vi.mock('~components/contexts/ConfigContext', () => ({ useConfig: () => h.configTuple }))
vi.mock('~components/contexts/SessionContext', () => ({ useSession: () => h.sessionTuple }))
vi.mock('~components/contexts/ApiContext', () => ({ useApi: () => h.apiTuple }))
vi.mock('~components/contexts/OrderContext', () => ({ useOrder: () => h.orderTuple }))
vi.mock('~components/contexts/ValidationsFieldsContext', () => ({ useValidationFields: () => h.validationTuple }))
// the real phone parser: the controllers send the national number and the country code it finds
vi.mock('libphonenumber-js', async (importOriginal) => importOriginal())
// the phone input of the project, as a plain field that keeps its label and its error
vi.mock('~ui/src/components/InputPhoneNumber', () => ({
  InputPhoneNumber: ({ label, setValue, errorText }) => (
    <div>
      <label>{label}<input data-testid='phone-input' onChange={(event) => setValue?.(event.target.value, true)} /></label>
      {errorText && <p>{errorText}</p>}
    </div>
  )
}))
vi.mock('~ui/src/components/SignUpForm/SignupReferralField', () => ({ SignupReferralField: () => null }))

if (!window.PointerEvent) window.PointerEvent = class PointerEvent extends MouseEvent {}

const CONFIGS = {
  order_types_allowed: { value: '1' },
  email_password_login_enabled: { value: '1' }
}
const setConfigs = (extra = {}) => { h.configTuple[0] = { configs: { ...CONFIGS, ...extra } } }
const field = (code, name, required = true) => ({ code, name, enabled: true, required })
const user = { id: 7, session: { access_token: 'token-7' } }

const Where = () => <p data-testid='where'>{useLocation().search}</p>
const renderPage = (path = '/acceso') => renderWithProviders(<><AuthPage /><Where /></>, { initialEntries: [path] })
const search = () => new URLSearchParams(screen.getByTestId('where').textContent)
const type = (label, value) => fireEvent.change(typeof label === 'string' ? screen.getByLabelText(label) : label, { target: { value } })
const press = (name) => fireEvent.click(screen.getByRole('button', { name }))

beforeEach(() => {
  vi.clearAllMocks()
  h.ordering.setAccessToken.mockImplementation(() => ({ users: () => h.users }))
  // the SDK hands the request its cancel function; the sign-up controller calls it when it unmounts
  h.users.save.mockImplementation(async (data, options) => { options.cancelToken.cancel = () => {}; return h.saved })
  h.orderTuple[0] = { options: {}, carts: {} }
  h.validationTuple[0] = { loading: false, fields: { checkout: {} } }
  setConfigs()
})

describe('the first step', () => {
  it('asks for the email alone, checks it when the field is left and moves on with the email and the way back in the URL', async () => {
    renderPage('/acceso?volver=%2Fcheckout%2Fabc%3Fx%3D1%23pay')
    const email = await screen.findByLabelText('Email')
    expect(email).toHaveAttribute('autocomplete', 'username')

    fireEvent.change(email, { target: { value: 'ana@' } })
    fireEvent.blur(email)
    expect(screen.getByText('That email does not look complete: it is missing what goes after the @')).toBeInTheDocument()
    expect(email).toHaveAttribute('aria-invalid', 'true')

    fireEvent.change(email, { target: { value: 'Ana@Example.com' } })
    press('Continue')
    expect(search().get('paso')).toBe('contrasena')
    expect(search().get('correo')).toBe('ana@example.com')
    // the query and the hash of the way back survive every step
    expect(search().get('volver')).toBe('/checkout/abc?x=1#pay')
  })

  it('a step the customer cannot be in goes back to the first one', async () => {
    renderPage('/acceso?paso=codigo')
    await waitFor(() => expect(search().get('paso')).toBeNull())
    expect(await screen.findByLabelText('Email')).toBeInTheDocument()
  })

  it('shows the project settings loading as a status, not as an empty form', () => {
    h.configTuple[0] = { configs: {} }
    renderPage()
    expect(screen.getByRole('status')).toHaveTextContent('Loading the sign-in options')
  })

  it('draws the order of the checkout the customer comes from', async () => {
    h.orderTuple[0] = {
      options: {},
      carts: {
        'businessId:1': {
          uuid: 'abc',
          business: { name: 'Dono’s Pizza', slug: 'donos', logo: null, header: null },
          products: [{ id: 1, name: 'Margherita', quantity: 2, total: 24 }],
          total: 24
        }
      }
    }
    renderPage('/acceso?volver=%2Fcheckout%2Fabc')
    expect(await screen.findAllByText('Dono’s Pizza')).not.toHaveLength(0)
    expect(screen.getByText('2 × Margherita')).toBeInTheDocument()
    expect(screen.getByText('Sign in to finish your order.')).toBeInTheDocument()
  })
})

describe('the password step', () => {
  const go = '/acceso?paso=contrasena&correo=ana%40example.com&volver=%2Fcheckout%2Fabc'

  it('signs in with the email and the password through the real controller', async () => {
    h.users.auth.mockResolvedValue({ content: { error: false, result: user } })
    renderPage(go)
    expect(await screen.findByText('ana@example.com')).toBeInTheDocument()
    type('Password', 'secret-123')
    press('Sign in')
    await waitFor(() => expect(h.users.auth).toHaveBeenCalled())
    expect(h.users.auth.mock.calls[0][0]).toEqual({ email: 'ana@example.com', password: 'secret-123' })
    await waitFor(() => expect(h.login).toHaveBeenCalledWith({ user, token: 'token-7' }))
  })

  it('asks for the password before sending anything', async () => {
    renderPage(go)
    await screen.findByLabelText('Password')
    press('Sign in')
    expect(await screen.findByText('Enter your password to sign in')).toBeInTheDocument()
    expect(h.users.auth).not.toHaveBeenCalled()
  })

  it('wrong credentials: a plain sentence over the button, with a way to recover, never the API’s text', async () => {
    h.users.auth.mockResolvedValue({ content: { error: true, result: ['ERROR_AUTH_CREDENTIALS'] } })
    renderPage(go)
    type(await screen.findByLabelText('Password'), 'nope-nope')
    press('Sign in')
    const notice = await screen.findByTestId('access-notice')
    expect(notice).toHaveTextContent('Check your sign-in details and try again.')
    fireEvent.click(screen.getByRole('button', { name: 'Recover your password' }))
    expect(search().get('paso')).toBe('recuperar')
    expect(search().get('correo')).toBe('ana@example.com')
  })

  it('an answer the page does not know is told generically', async () => {
    h.users.auth.mockResolvedValue({ content: { error: true, result: ['Raw sentence from the API'] } })
    renderPage(go)
    type(await screen.findByLabelText('Password'), 'nope-nope')
    press('Sign in')
    const notice = await screen.findByTestId('access-notice')
    expect(notice).toHaveTextContent('We could not complete this. Try again in a moment.')
    expect(notice).not.toHaveTextContent('Raw sentence')
  })

  it('offers to create the account with that email, and the email travels', async () => {
    renderPage(go)
    fireEvent.click(await screen.findByRole('button', { name: 'Create an account with ana@example.com' }))
    expect(search().get('paso')).toBe('registro')
    expect(search().get('correo')).toBe('ana@example.com')
  })

  it('the theme hides the links it hides', async () => {
    renderPage(go)
    await screen.findByLabelText('Password')
    expect(screen.getByRole('button', { name: 'Forgot it?' })).toBeInTheDocument()
  })
})

describe('the phone', () => {
  beforeEach(() => {
    setConfigs({ otp_cellphone_enabled: { value: '1' } })
    global.fetch = vi.fn(async () => ({ json: async () => ({ error: false, result: ['VERIFICATION_CODE_WAS_SENT_TO'] }) }))
  })

  it('sends the code by SMS and signs in with it', async () => {
    h.users.auth.mockResolvedValue({ content: { error: false, result: user } })
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: 'Use my phone' }))
    expect(search().get('paso')).toBe('telefono')

    fireEvent.change(await screen.findByTestId('phone-input'), { target: { value: '+12125550148' } })
    press('Send me a code')

    await waitFor(() => expect(search().get('paso')).toBe('codigo'))
    const call = global.fetch.mock.calls.find(([url]) => url.endsWith('/codes/generate'))
    expect(JSON.parse(call[1].body)).toMatchObject({ cellphone: '2125550148', country_phone_code: 1, channel: 2, size: 6, type: 4 })
    expect(screen.getByText('+12125550148')).toBeInTheDocument()
    // the wait before the code can be sent again is shown, not a button
    expect(screen.getByText(/Send it again in/)).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Code of 6 digits 1/6'), { target: { value: '123456' } })
    await waitFor(() => expect(h.users.auth).toHaveBeenCalled())
    expect(h.users.auth.mock.calls[0][0]).toEqual({ cellphone: '2125550148', country_phone_code: 1, one_time_password: '123456' })
    await waitFor(() => expect(h.login).toHaveBeenCalledWith({ user, token: 'token-7' }))
  })

  it('a phone that is not complete says so and sends nothing', async () => {
    renderPage('/acceso?paso=telefono')
    fireEvent.change(await screen.findByTestId('phone-input'), { target: { value: '+1212' } })
    press('Send me a code')
    expect(global.fetch).not.toHaveBeenCalled()
    expect(await screen.findByText('That phone number looks incomplete. Check the digits and the country')).toBeInTheDocument()
  })

  it('a code that did not go out is told with a way to try again', async () => {
    global.fetch = vi.fn(async () => ({ json: async () => ({ error: true, result: 'raw error' }) }))
    renderPage('/acceso?paso=telefono')
    fireEvent.change(await screen.findByTestId('phone-input'), { target: { value: '+12125550148' } })
    press('Send me a code')
    expect(await screen.findByTestId('access-notice')).toHaveTextContent('We could not send the code')
    expect(search().get('paso')).toBe('telefono')
  })
})

describe('a code by email', () => {
  beforeEach(() => {
    setConfigs({ opt_email_enabled: { value: '1' }, email_otp_signup_enabled: { value: '1' }, full_details_signup_enabled: { value: '1' } })
    global.fetch = vi.fn(async () => ({ json: async () => ({ error: false, result: ['VERIFICATION_CODE_WAS_SENT_TO'] }) }))
    h.users.auth.mockResolvedValue({ content: { error: false, result: user } })
  })

  it('signing in: from the password step, sends the code to the email and signs in with it', async () => {
    renderPage('/acceso?paso=contrasena&correo=ana%40example.com')
    fireEvent.click(await screen.findByRole('button', { name: 'Sign in with a code by email' }))
    await waitFor(() => expect(search().get('paso')).toBe('codigo'))
    const call = global.fetch.mock.calls.find(([url]) => url.endsWith('/codes/generate'))
    expect(JSON.parse(call[1].body)).toEqual({ type: 4, channel: 1, size: 6, email: 'ana@example.com' })
    expect(screen.getByText('ana@example.com')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Code of 6 digits 1/6'), { target: { value: '654321' } })
    await waitFor(() => expect(h.users.auth).toHaveBeenCalled())
    expect(h.users.auth.mock.calls[0][0]).toEqual({ email: 'ana@example.com', one_time_password: '654321' })
    await waitFor(() => expect(h.login).toHaveBeenCalledWith({ user, token: 'token-7' }))
  })

  it('a wrong code clears the boxes and says so, without the API’s words', async () => {
    h.users.auth.mockResolvedValue({ content: { error: true, result: ['Raw wrong code'] } })
    renderPage('/acceso?paso=contrasena&correo=ana%40example.com')
    fireEvent.click(await screen.findByRole('button', { name: 'Sign in with a code by email' }))
    await waitFor(() => expect(search().get('paso')).toBe('codigo'))
    fireEvent.change(screen.getByLabelText('Code of 6 digits 1/6'), { target: { value: '000000' } })
    const notice = await screen.findByTestId('access-notice')
    expect(notice).toHaveTextContent('Check the verification code or request a new one.')
    expect(notice).not.toHaveTextContent('Raw wrong code')
    expect(screen.getByLabelText('Code of 6 digits 1/6')).toHaveValue('')
  })

  it('signing up without a password: asks for the code and verifies it with the sign-up controller', async () => {
    renderPage('/acceso?paso=registro&correo=ana%40example.com')
    fireEvent.click(await screen.findByRole('button', { name: 'I prefer a code by email, without a password' }))
    press('Create account and send me the code')
    await screen.findByText(/We sent a 6-digit code to/)
    const call = global.fetch.mock.calls.find(([url]) => url.endsWith('/codes/generate'))
    expect(JSON.parse(call[1].body)).toMatchObject({ type: 4, channel: 1, email: 'ana@example.com' })

    fireEvent.change(screen.getByLabelText('Code of 6 digits 1/6'), { target: { value: '123123' } })
    await waitFor(() => expect(h.users.auth).toHaveBeenCalled())
    expect(h.users.auth.mock.calls[0][0]).toMatchObject({ email: 'ana@example.com', one_time_password: '123123' })
    await waitFor(() => expect(h.login).toHaveBeenCalledWith({ user, token: 'token-7' }))
  })
})

describe('creating the account', () => {
  beforeEach(() => {
    setConfigs({ terms_and_conditions: { value: 'true' }, terms_and_conditions_url: { value: 'https://terms.test' } })
    h.validationTuple[0] = {
      loading: false,
      fields: { checkout: { name: field('name', 'Name'), lastname: field('lastname', 'Last name', false), email: field('email', 'Email') } }
    }
  })
  const path = '/acceso?paso=registro&correo=ana%40example.com&volver=%2Fcheckout%2Fabc'

  it('takes the name in a row, shows how the store sees it and sends the account with the promotions answer', async () => {
    h.saved = { content: { error: false, result: user } }
    renderPage(path)
    type(await screen.findByLabelText('Name'), 'Ana')
    type('Last name (optional)', 'Pérez')
    expect(screen.getByText('Ana Pérez')).toBeInTheDocument()
    const password = screen.getByLabelText('Password')
    expect(password).toHaveAttribute('autocomplete', 'new-password')
    fireEvent.change(password, { target: { value: 'short' } })
    expect(document.querySelector('[data-requirement]').textContent).toContain('At least 8 characters')
    fireEvent.change(password, { target: { value: 'long-enough' } })

    press('Create an account')
    expect(await screen.findByText('Accept the terms to create your account')).toBeInTheDocument()
    expect(h.users.save).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('checkbox', { name: /Terms & Conditions/ }))
    press('Create an account')

    await waitFor(() => expect(h.users.save).toHaveBeenCalled())
    expect(h.users.save.mock.calls[0][0]).toMatchObject({
      name: 'Ana',
      lastname: 'Pérez',
      email: 'ana@example.com',
      password: 'long-enough',
      settings: { email: { newsletter: true, promotions: true }, sms: { newsletter: true, promotions: true } }
    })
    await waitFor(() => expect(h.login).toHaveBeenCalledWith({ user, token: 'token-7' }))
  })

  it('an email that is already used is answered neutrally: it never says the account exists', async () => {
    h.saved = { content: { error: true, error_codes: ['email.unique'], result: ['The email has already been taken.'] } }
    renderPage(path)
    type(await screen.findByLabelText('Name'), 'Ana')
    type('Password', 'long-enough')
    fireEvent.click(screen.getByRole('checkbox', { name: /Terms & Conditions/ }))
    press('Create an account')
    const notice = await screen.findByTestId('access-notice')
    expect(notice).toHaveTextContent('We could not create the account with this email. If you already have one, sign in or recover your password.')
    expect(notice).not.toHaveTextContent(/already been taken|already in use|already exists/i)
    fireEvent.click(within(notice).getByRole('button', { name: 'Sign in' }))
    expect(search().get('paso')).toBeNull()
    expect(search().get('correo')).toBe('ana@example.com')
  })

  it('the theme’s sign-up fields decide what is asked', async () => {
    h.validationTuple[0] = { loading: false, fields: { checkout: { name: field('name', 'Name'), email: field('email', 'Email') } } }
    renderPage(path)
    await screen.findByLabelText('Name')
    expect(screen.queryByLabelText(/Last name/)).toBeNull()
  })
})

describe('recovering the password', () => {
  it('sends the link and says the same whatever the account', async () => {
    h.users.forgotPassword.mockResolvedValue({ content: { error: false, result: 'ok' } })
    renderPage('/acceso?paso=recuperar&correo=ana%40example.com')
    await screen.findByText('Recover your password')
    await act(async () => { press('Send link') })
    await waitFor(() => expect(h.users.forgotPassword).toHaveBeenCalledWith({ email: 'ana@example.com' }))
    expect(await screen.findByText('Check your email')).toBeInTheDocument()
    expect(screen.getByText(/If there is an account with/)).toBeInTheDocument()
  })
})
