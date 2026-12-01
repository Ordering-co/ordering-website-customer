import React, { useEffect, useMemo, useState } from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, waitFor, within } from '@testing-library/react'
import { Route, Router, Switch } from 'react-router-dom'
import { createMemoryHistory } from 'history'
import { mockFetch, renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { ApiResponse } from '~components/sdk/lib/classes/ApiResponse'
import { User } from '~components/sdk/lib/models/User'
import { UserVerification, verificationReturnPath } from '../index'
import { componentVars } from '../../../design-system/lib/componentVars'
import { defaultTheme, rebuildTheme, themeWithValues } from '../../../styles/__tests__/themeTestUtils'

// Base UI forwards a pointer event to the radio's native input.
if (!window.PointerEvent) window.PointerEvent = class PointerEvent extends MouseEvent {}

// getByText answers the label inside the Button; the state is the button's
const buttonOf = (label) => label.closest('button')
// the look the base Button takes from a slot of components.auth_form (size, color, appearance)
const expectSlotLook = (button, { size, color, appearance }) => {
  const expected = componentVars(defaultTheme, 'button', { size, color, appearance })
  expect(button).toHaveAttribute('data-slot', 'button')
  ;['--ui-button-height', '--ui-button-background', '--ui-button-color'].forEach((name) => {
    expect(button.style.getPropertyValue(name)).toBe(expected[name])
  })
}

const {
  verificationPropsRef,
  configTuple,
  sessionTuple,
  apiTuple,
  sessionActionsRef,
  sessionStateRef,
  SessionMockContext,
  ordering,
  orderTuple,
  useRealVerification
} = vi.hoisted(() => {
  const React = require('react')
  const configs = {
    verification_email_required: { value: '1' },
    verification_phone_required: { value: '0' }
  }
  const ordering = {
    project: 'demo',
    root: 'https://api.ordering.test',
    appId: 'marketplace-test',
    appInternalName: 'ordering-internal-test'
  }
  ordering.setAccessToken = vi.fn(() => ordering)
  ordering.users = vi.fn()
  return {
    verificationPropsRef: { current: null },
    useRealVerification: { current: false },
    configTuple: [{ configs }],
    sessionTuple: [{ auth: true, user: {}, token: 'test-token' }, { login: vi.fn(), changeUser: vi.fn(), logout: vi.fn() }],
    orderTuple: [{ options: { type: 1 }, carts: {} }, { setStateInitialValues: vi.fn(async () => ({})) }],
    apiTuple: [ordering, { setOrdering: vi.fn() }],
    sessionActionsRef: { current: null },
    sessionStateRef: { current: null },
    SessionMockContext: React.createContext(null),
    ordering
  }
})

// the real countdown (setupTests.js stops it at 10:00 for every other test)
vi.mock('~ui/hooks/useCountdownTimer', async (importOriginal) => await importOriginal())
// the real CSS (setupTests.js mocks these styles for every other test)
vi.mock('../styles', async (importOriginal) => await importOriginal())
vi.mock('~ui/src/components/Confirm', () => ({
  Alert: ({ open, title, content, onAccept }) => open && (
    <div role='alert' data-testid='alert' aria-label={title}>
      {content}
      <button type='button' onClick={onAccept}>Accept</button>
    </div>
  )
}))

vi.mock('~components/components/UserVerification', async (importOriginal) => {
  const actual = await importOriginal()
  const React = await import('react')
  return {
    UserVerification: (props) => {
      if (useRealVerification.current) {
        return React.createElement(actual.UserVerification, props)
      }
      const { UIComponent, ...rest } = props
      return React.createElement(UIComponent, { ...verificationPropsRef.current, ...rest })
    }
  }
})
vi.mock('~components/components/UserFormDetails', async (importOriginal) => await importOriginal())
vi.mock('~components/contexts/ConfigContext', () => ({
  useConfig: () => configTuple
}))
vi.mock('~components/contexts/SessionContext', async () => {
  const React = await import('react')
  return {
    useSession: () => React.useContext(SessionMockContext) || sessionTuple
  }
})
vi.mock('~components/contexts/ApiContext', () => ({
  useApi: () => apiTuple
}))
vi.mock('~components/contexts/CustomerContext', () => ({
  useCustomer: () => [{ user: {} }, { setUserCustomer: vi.fn() }]
}))
vi.mock('~components/contexts/OrderContext', () => ({
  useOrder: () => orderTuple
}))
vi.mock('~components/contexts/ValidationsFieldsContext', () => ({
  useValidationFields: () => [{ loading: false, fields: { checkout: {} } }]
}))
vi.mock('~components/contexts/WebsocketContext', () => ({
  useWebsocket: () => ({ on: vi.fn(), off: vi.fn(), getId: () => 'socket-id' })
}))
vi.mock('~ui/src/components/UserFormDetails', () => ({
  UserFormDetailsUI: () => null
}))

const baseUser = {
  id: 7,
  email_verified: false,
  phone_verified: false,
  email: 'user@example.com',
  cellphone: '5551234567',
  country_phone_code: '+1'
}

const guestUser = {
  id: 21,
  email_verified: false,
  phone_verified: false,
  email: null,
  guest_id: 'guest-token',
  cellphone: '5551234567',
  country_phone_code: '+1'
}

const emailRequiredConfigs = () => ({
  verification_email_required: { value: '1' },
  verification_phone_required: { value: '0' }
})

const idleEmailState = () => ({
  loading: false,
  loadingSendCode: false,
  loadingCheckCode: false,
  resultSendCode: null,
  errorSendCode: null,
  resultCheckCode: null,
  errorCheckCode: null
})

const idlePhoneState = () => ({
  loading: false,
  loadingSendCode: false,
  loadingCheckCode: false,
  resultSendCode: null,
  errorSendCode: null,
  resultCheckCode: null,
  errorCheckCode: null
})

const makeVerificationProps = (overrides = {}) => ({
  verifyEmailState: idleEmailState(),
  verifyPhoneState: idlePhoneState(),
  sendVerifyEmailCode: vi.fn(),
  sendVerifyPhoneCode: vi.fn(),
  checkVerifyEmailCode: vi.fn(),
  checkVerifyPhoneCode: vi.fn(),
  cleanErrorsState: vi.fn(),
  useWhatsappVerification: false,
  ...overrides
})

const StatefulSession = ({ initialSession, children }) => {
  const [session, setSession] = useState(initialSession)
  const actions = useMemo(() => ({
    login: vi.fn(),
    changeUser: (nextUser) => setSession((prev) => ({ ...prev, user: nextUser })),
    logout: () => setSession((prev) => ({ ...prev, auth: false, user: null, token: null }))
  }), [])
  useEffect(() => {
    sessionActionsRef.current = actions
    sessionStateRef.current = session
  })
  return (
    <SessionMockContext.Provider value={[session, actions]}>
      {children}
    </SessionMockContext.Provider>
  )
}

// the code is the base InputCode: a group of one box per digit; a pasted code fills the boxes
const CODE_GROUP = { name: 'Verification Code' }
const pasteCode = (group, code) => fireEvent.paste(group.querySelector('input'), { clipboardData: { getData: () => code } })

// these tests are of the page of today refined: the `classic` design (the checklist has its own suite)
const classicTheme = themeWithValues((values) => {
  values.components.user_verification = { base: { template: 'classic' } }
  return values
})

const renderVerification = ({ session, ...options } = {}) => {
  const wrapper = session
    ? ({ children }) => (
        <StatefulSession initialSession={session}>{children}</StatefulSession>
      )
    : undefined
  return renderWithProviders(<UserVerification />, { theme: classicTheme, ...options, wrapper })
}

// the 60 s a customer waits before asking for another code: timers are faked (they still run), the wait is skipped by advancing them
beforeEach(() => { vi.useFakeTimers({ shouldAdvanceTime: true }) })
afterEach(() => { vi.useRealTimers() })
const afterResendWait = () => act(async () => { vi.advanceTimersByTime(60_000) })

// The two designs load on demand (lazy): draw each once so the tests below find them already loaded. The first import
// transforms the module, which on a busy machine takes longer than findByText's one second.
beforeAll(async () => {
  for (const template of ['classic', 'checklist']) {
    const theme = themeWithValues((values) => {
      values.components.user_verification = { base: { template } }
      return values
    })
    const view = renderWithProviders(<UserVerification />, { theme })
    await view.findByText(template === 'classic' ? 'Verify your email' : 'Verify to continue', undefined, { timeout: 20_000 })
    view.unmount()
  }
}, 40_000)

describe('UserVerification', () => {
  beforeEach(() => {
    verificationPropsRef.current = makeVerificationProps()
    configTuple[0].configs = emailRequiredConfigs()
    sessionTuple[0] = { auth: true, user: { ...baseUser }, token: 'test-token' }
    ordering.users.mockReset()
    ordering.users.mockImplementation(() => ({ save: vi.fn(), get: vi.fn() }))
    sessionActionsRef.current = null
    sessionStateRef.current = null
    useRealVerification.current = false
  })

  it('renders email verification prompt when required', () => {
    const { getByText } = renderVerification()
    expect(getByText('Verify your email')).toBeInTheDocument()
    expect(getByText(/please verify your email/)).toBeInTheDocument()
  })

  it('sends the stored email code when send code is clicked', async () => {
    const sendVerifyEmailCode = vi.fn()
    verificationPropsRef.current = makeVerificationProps({ sendVerifyEmailCode })
    const { getByText } = renderVerification()
    fireEvent.click(getByText('Send code'))
    await waitFor(() => {
      expect(sendVerifyEmailCode).toHaveBeenCalledWith({ email: 'user@example.com' })
    })
    expect(ordering.users).not.toHaveBeenCalled()
  })

  it('reads the stored email in full (never as a gray hint in a locked field) and never triggers a profile update', () => {
    const usersSave = vi.fn()
    ordering.users.mockImplementation(() => ({ save: usersSave }))
    const { getByText, queryByText, queryByLabelText } = renderVerification({
      session: { auth: true, user: { ...guestUser, email: 'user@example.com' }, token: 'sess-token-1' }
    })
    expect(getByText('user@example.com').tagName).toBe('STRONG')
    expect(queryByLabelText('Email')).not.toBeInTheDocument()
    expect(getByText('Change')).toBeInTheDocument()
    expect(queryByText('Save')).not.toBeInTheDocument()
    expect(usersSave).not.toHaveBeenCalled()
  })

  it('starts phone verification flow when send code is clicked', async () => {
    const sendVerifyPhoneCode = vi.fn()
    configTuple[0].configs = {
      verification_email_required: { value: '0' },
      verification_phone_required: { value: '1' }
    }
    verificationPropsRef.current = makeVerificationProps({ sendVerifyPhoneCode })

    const { getByText } = renderVerification()
    fireEvent.click(getByText('Send code'))
    await waitFor(() => {
      expect(sendVerifyPhoneCode).toHaveBeenCalledWith({
        cellphone: '5551234567',
        country_phone_code: '+1',
        channel: 2
      })
    })
  })

  it('renders OTP inputs after email code is sent', () => {
    verificationPropsRef.current = makeVerificationProps({
      verifyEmailState: { ...idleEmailState(), codeOutcome: { action: 'send', success: true, response: { error: false } } }
    })
    const { getByRole } = renderVerification()
    expect(getByRole('group', CODE_GROUP)).toBeInTheDocument()
  })

  it('a failed send says so in the page with Retry, never in a window and never with the API\'s text; Retry sends the stored email again', async () => {
    const sendVerifyEmailCode = vi.fn()
    verificationPropsRef.current = makeVerificationProps({
      sendVerifyEmailCode,
      verifyEmailState: { ...idleEmailState(), codeOutcome: { action: 'send', success: false, response: { error: true, result: ['Internal mail transport error'] } } }
    })
    const { getByRole, queryByText, queryByRole } = renderVerification()
    await waitFor(() => {
      expect(getByRole('alert')).toHaveTextContent('Please try again')
    })
    expect(queryByRole('dialog')).not.toBeInTheDocument()
    expect(queryByText('Internal mail transport error')).toBeNull()
    fireEvent.click(getByRole('button', { name: 'Retry' }))
    expect(sendVerifyEmailCode).toHaveBeenCalledWith({ email: 'user@example.com' })
  })

  it('a failed resend keeps the digits already typed (nothing empties the boxes)', async () => {
    verificationPropsRef.current = makeVerificationProps({
      verifyEmailState: { ...idleEmailState(), codeOutcome: { action: 'send', success: true, response: { error: false } } }
    })
    const view = renderVerification()
    const code = view.getByRole('group', CODE_GROUP)
    fireEvent.change(within(code).getAllByRole('textbox')[0], { target: { value: '1' } })
    verificationPropsRef.current = makeVerificationProps({
      verifyEmailState: { ...idleEmailState(), codeOutcome: { action: 'send', success: false, response: { error: true, result: ['Mail down'] } } }
    })
    view.rerender(<UserVerification />)
    await waitFor(() => expect(view.getByRole('alert')).toHaveTextContent('Please try again'))
    expect(within(view.getByRole('group', CODE_GROUP)).getAllByRole('textbox')[0]).toHaveValue('1')
  })

  it('identifies a failed WhatsApp send and allows a retry via SMS', async () => {
    useRealVerification.current = true
    configTuple[0].configs = {
      verification_email_required: { value: '0' },
      verification_phone_required: { value: '1' },
      whatsapp_otp_login_enabled: { value: '1' }
    }
    mockFetch({ error: true, result: ['Internal SMS gateway diagnostic'], error_codes: ['channel.in'] })
    const view = renderVerification()
    fireEvent.click(view.getByRole('radio', { name: 'WhatsApp' }))
    fireEvent.click(view.getByText('Send code'))
    const feedback = await view.findByRole('alert')
    expect(feedback).toHaveTextContent('Check this field and try again.')
    expect(view.getByRole('button', { name: 'Send code' })).toHaveAccessibleDescription(feedback.textContent)
    expect(view.queryByText('Internal SMS gateway diagnostic')).toBeNull()
    mockFetch({ error: false, result: { available: true } })
    fireEvent.click(view.getByRole('radio', { name: 'SMS' }))
    fireEvent.click(view.getByText('Send code'))
    expect(await view.findByRole('group', CODE_GROUP)).toBeInTheDocument()
  })

  it('retries the phone code after an API check error on the real controller', async () => {
    useRealVerification.current = true
    configTuple[0].configs = {
      verification_email_required: { value: '0' },
      verification_phone_required: { value: '1' }
    }
    mockFetch({ error: false, result: { available: true } })
    const view = renderVerification()
    fireEvent.click(view.getByText('Send code'))
    const code = await view.findByRole('group', CODE_GROUP)
    mockFetch({ error: true, result: ['Internal code diagnostic'], error_codes: ['code.invalid'] })
    pasteCode(code, '1234')
    const feedback = await view.findByText('Check the verification code or request a new one.')
    const firstDigit = within(code).getAllByRole('textbox')[0]
    expect(firstDigit).toHaveAccessibleDescription(feedback.textContent)
    fireEvent.keyDown(firstDigit, { key: 'Delete' })
    mockFetch({ error: false, result: { id: 7, phone_verified: true } })
    pasteCode(code, '1234')
    await waitFor(() => expect(global.fetch).toHaveBeenCalledWith(
      'https://api.ordering.test/users/7/verify',
      expect.objectContaining({ body: JSON.stringify({ channel: 2, code: '1234' }) })
    ))
    expect(feedback).not.toBeInTheDocument()
  })

  it.each([
    ['phone', { error: true, error_codes: ['ERROR_VERIFICATION_CODE_INVALID'] }],
    ['email', { error: true, error_codes: ['ERROR_VERIFICATION_CODE_INVALID'], result: ['Internal OTP diagnostic'] }]
  ])('shows invalid-code feedback and sends a new %s code on request', async (channel, payload) => {
    useRealVerification.current = true
    const email = channel === 'email'
    configTuple[0].configs = {
      verification_email_required: { value: email ? '1' : '0' },
      verification_phone_required: { value: email ? '0' : '1' }
    }
    mockFetch({ error: false, result: { available: true } })
    const view = renderVerification()
    fireEvent.click(view.getByText('Send code'))
    const code = await view.findByRole('group', CODE_GROUP)
    mockFetch(payload)
    pasteCode(code, email ? '123456' : '1234')

    const feedback = await view.findByText('Check the verification code or request a new one.')
    expect(within(code).getAllByRole('textbox')[0]).toHaveAccessibleDescription(feedback.textContent)
    expect(view.queryByText('Internal OTP diagnostic')).toBeNull()
    await afterResendWait()
    const resend = view.getByRole('button', { name: 'Resend code' })
    expect(resend).toBeEnabled()
    mockFetch({ error: false, result: { available: true } })
    fireEvent.click(resend)
    await waitFor(() => expect(global.fetch).toHaveBeenCalledOnce())
    expect(global.fetch).toHaveBeenCalledWith('https://api.ordering.test/codes/generate', expect.objectContaining({
      method: 'POST',
      body: expect.stringContaining(`"channel":${email ? 1 : 2}`)
    }))
    expect(feedback).not.toBeInTheDocument()
    // the old digits go when the new code was accepted (the response), not when the request leaves
    await waitFor(() => expect(within(code).getAllByRole('textbox').every(input => input.value === '')).toBe(true))
  })

  it('renders phone OTP inputs after code is sent', () => {
    configTuple[0].configs = {
      verification_email_required: { value: '0' },
      verification_phone_required: { value: '1' }
    }
    verificationPropsRef.current = makeVerificationProps({
      verifyPhoneState: { ...idlePhoneState(), codeOutcome: { action: 'send', success: true, response: { error: false } } }
    })
    const { getByRole } = renderVerification()
    expect(getByRole('group', CODE_GROUP)).toBeInTheDocument()
  })

  it.each([null, undefined, ''])('renders an editable email form when the session email is %s', (email) => {
    sessionTuple[0] = { auth: true, user: { ...guestUser, email }, token: 'test-token' }
    const { getByLabelText, getByText, queryByText } = renderVerification()
    const input = getByLabelText('Email')
    expect(input).not.toBeDisabled()
    expect(input).toBeRequired()
    expect(input).toHaveAttribute('placeholder', 'Email')
    expect(getByText('Save')).toBeInTheDocument()
    expect(queryByText('Send code')).not.toBeInTheDocument()
  })

  it.each([
    ['', 'required'],
    ['   ', 'required'],
    ['not-an-email', 'Invalid email'],
    ['a@b', 'Invalid email']
  ])('blocks saving an empty or invalid draft like %s', (draft, expectedMessage) => {
    sessionTuple[0] = { auth: true, user: { ...guestUser }, token: 'test-token' }
    const usersSave = vi.fn()
    ordering.users.mockImplementation(() => ({ save: usersSave }))
    const sendVerifyEmailCode = vi.fn()
    verificationPropsRef.current = makeVerificationProps({ sendVerifyEmailCode })

    const { getByLabelText, getByText, getByRole } = renderVerification()
    if (draft) {
      fireEvent.change(getByLabelText('Email'), { target: { value: draft } })
    }
    fireEvent.click(getByText('Save'))
    expect(usersSave).not.toHaveBeenCalled()
    expect(getByRole('alert')).toHaveTextContent(expectedMessage)
    expect(getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true')
    expect(sendVerifyEmailCode).not.toHaveBeenCalled()
  })

  it('does not save twice while a save is in flight', async () => {
    sessionTuple[0] = { auth: true, user: { ...guestUser }, token: 'test-token' }
    let resolveSave
    const usersSave = vi.fn(() => new Promise((resolve) => { resolveSave = resolve }))
    ordering.users.mockImplementation(() => ({ save: usersSave }))

    const { getByLabelText, getByText } = renderVerification()
    fireEvent.change(getByLabelText('Email'), { target: { value: 'guest@example.com' } })
    const saveButton = buttonOf(getByText('Save'))
    fireEvent.click(saveButton)
    // busy (the piece's loading: aria-busy, no click answered, its name kept)
    await waitFor(() => expect(saveButton).toHaveAttribute('aria-busy', 'true'))
    expect(saveButton).toHaveAttribute('data-disabled')
    expect(saveButton).toHaveTextContent('Save')
    fireEvent.click(saveButton)
    expect(usersSave).toHaveBeenCalledTimes(1)
    await act(async () => {
      resolveSave({ content: { error: false, result: { ...guestUser, email: 'guest@example.com' } } })
    })
  })

  it.each([
    { name: 'array', result: ['Email already registered', 'Field is invalid'] },
    { name: 'sdk model-cast array', result: new ApiResponse({ status: 200, data: { error: true, result: ['Email already registered'] } }, { json: true, CastClass: User }).content.result },
    { name: 'object', result: { code: 500 } }
  ])('shows the $name save error and keeps the draft without sending a code', async ({ result }) => {
    sessionTuple[0] = { auth: true, user: { ...guestUser }, token: 'test-token' }
    const usersSave = vi.fn().mockResolvedValue({ content: { error: true, result } })
    ordering.users.mockImplementation(() => ({ save: usersSave }))
    const sendVerifyEmailCode = vi.fn()
    verificationPropsRef.current = makeVerificationProps({ sendVerifyEmailCode })

    const { getByLabelText, getByText, getByRole } = renderVerification()
    fireEvent.change(getByLabelText('Email'), { target: { value: 'guest@example.com' } })
    fireEvent.click(getByText('Save'))

    await waitFor(() => expect(getByRole('alert')).toHaveTextContent('Please try again'))
    expect(getByLabelText('Email')).toHaveValue('guest@example.com')
    expect(sendVerifyEmailCode).not.toHaveBeenCalled()
  })

  it('associates a structured email error with the draft and clears it when edited', async () => {
    sessionTuple[0] = { auth: true, user: { ...guestUser }, token: 'test-token' }
    ordering.users.mockImplementation(() => ({
      save: vi.fn().mockResolvedValue({
        content: { error: true, result: ['Internal duplicate email diagnostic'], error_codes: ['email.unique'] }
      })
    }))
    const view = renderVerification()
    const email = view.getByLabelText('Email')
    fireEvent.change(email, { target: { value: 'taken@example.com' } })
    fireEvent.click(view.getByText('Save'))

    await waitFor(() => expect(email).toHaveAttribute('aria-invalid', 'true'))
    expect(email).toHaveAccessibleDescription()
    expect(view.queryByText('Internal duplicate email diagnostic')).toBeNull()
    expect(view.queryByRole('dialog')).toBeNull()
    fireEvent.change(email, { target: { value: 'other@example.com' } })
    expect(email).not.toHaveAttribute('aria-invalid')
  })

  it('shows a network save error, keeps the draft, and retries successfully via Enter', async () => {
    const guest = { ...guestUser }
    const usersSave = vi.fn()
      .mockRejectedValueOnce(new Error('Connection lost'))
      .mockResolvedValue({
        content: { error: false, result: { id: 21, email: 'guest@example.com', guest_id: 'guest-token' } }
      })
    ordering.users.mockImplementation(() => ({ save: usersSave }))
    const sendVerifyEmailCode = vi.fn()
    verificationPropsRef.current = makeVerificationProps({ sendVerifyEmailCode })

    const { getByLabelText, getByText, getByRole } = renderVerification({
      session: { auth: true, user: guest, token: 'sess-token-1' }
    })

    const input = getByLabelText('Email')
    fireEvent.change(input, { target: { value: 'guest@example.com' } })
    fireEvent.click(getByText('Save'))

    await waitFor(() => expect(getByRole('alert')).toHaveTextContent('Please try again'))
    expect(input).toHaveValue('guest@example.com')
    expect(buttonOf(getByText('Save'))).toBeEnabled()
    expect(usersSave).toHaveBeenCalledTimes(1)
    expect(sendVerifyEmailCode).not.toHaveBeenCalled()

    fireEvent.keyDown(input, { key: 'Enter' })

    await waitFor(() => expect(usersSave).toHaveBeenCalledTimes(2))
    expect(ordering.users).toHaveBeenCalledWith(21)
    expect(usersSave).toHaveBeenLastCalledWith(
      { email: 'guest@example.com', guest_token: 'guest-token' },
      { accessToken: 'sess-token-1' }
    )
    const retryPayload = usersSave.mock.calls[1][0]
    expect(retryPayload.password).toBeUndefined()
    expect(retryPayload.email_verified).toBeUndefined()

    const emailDisplay = await waitFor(() => getByText('guest@example.com'))
    expect(emailDisplay).toBeInTheDocument()
    expect(getByText('Send code')).toBeInTheDocument()
    expect(sendVerifyEmailCode).not.toHaveBeenCalled()
  })

  it('saves a guest email, keeps the guest session, then sends and checks the code for the saved email', async () => {
    const guest = { ...guestUser }
    const usersSave = vi.fn().mockResolvedValue({
      content: { error: false, result: { id: 21, email: 'guest@example.com', guest_id: 'guest-token' } }
    })
    ordering.users.mockImplementation(() => ({ save: usersSave }))
    const sendVerifyEmailCode = vi.fn()
    const checkVerifyEmailCode = vi.fn()
    verificationPropsRef.current = makeVerificationProps({ sendVerifyEmailCode, checkVerifyEmailCode })

    const { getByLabelText, getByRole, getByText, rerender } = renderVerification({
      session: { auth: true, user: guest, token: 'sess-token-1' }
    })

    fireEvent.change(getByLabelText('Email'), { target: { value: '  Guest@Example.COM ' } })
    fireEvent.click(getByText('Save'))

    await waitFor(() => expect(usersSave).toHaveBeenCalledTimes(1))
    expect(ordering.users).toHaveBeenCalledWith(21)
    expect(usersSave).toHaveBeenCalledWith(
      { email: 'guest@example.com', guest_token: 'guest-token' },
      { accessToken: 'sess-token-1' }
    )
    expect(sessionStateRef.current.user.guest_id).toBe('guest-token')
    expect(sessionStateRef.current.user.password).toBeUndefined()

    const emailDisplay = await waitFor(() => getByText('guest@example.com'))
    expect(emailDisplay).toBeInTheDocument()

    fireEvent.click(getByText('Send code'))
    expect(sendVerifyEmailCode).toHaveBeenCalledWith({ email: 'guest@example.com' })

    verificationPropsRef.current = makeVerificationProps({
      sendVerifyEmailCode,
      checkVerifyEmailCode,
      verifyEmailState: { ...idleEmailState(), codeOutcome: { action: 'send', success: true, response: { error: false } } }
    })
    rerender(<UserVerification />)

    const otp = await waitFor(() => getByRole('group', CODE_GROUP))
    pasteCode(otp, '123456')
    await waitFor(() => expect(checkVerifyEmailCode).toHaveBeenCalledWith({ code: '123456' }))

    await afterResendWait()
    fireEvent.click(getByText('Resend code'))
    expect(sendVerifyEmailCode).toHaveBeenCalledTimes(2)
    expect(sendVerifyEmailCode).toHaveBeenLastCalledWith({ email: 'guest@example.com' })
  })

  it('never sends an email code while the session email is missing', async () => {
    sessionTuple[0] = { auth: true, user: { ...guestUser }, token: 'test-token' }
    const sendVerifyEmailCode = vi.fn()
    verificationPropsRef.current = makeVerificationProps({
      sendVerifyEmailCode,
      verifyEmailState: { ...idleEmailState(), codeOutcome: { action: 'send', success: true, response: { error: false } } }
    })
    const { getByText } = renderVerification()
    await afterResendWait()
    const resend = await waitFor(() => getByText('Resend code'))
    fireEvent.click(resend)
    expect(sendVerifyEmailCode).not.toHaveBeenCalled()
  })

  it('does not send another email code while one is being generated', () => {
    const sendVerifyEmailCode = vi.fn()
    verificationPropsRef.current = makeVerificationProps({
      sendVerifyEmailCode,
      verifyEmailState: { ...idleEmailState(), loadingSendCode: true }
    })
    const { getByText } = renderVerification()
    const sendButton = buttonOf(getByText('Send code'))
    expect(sendButton).toHaveAttribute('aria-busy', 'true')
    expect(sendButton).toHaveAttribute('data-disabled')
    fireEvent.click(sendButton)
    expect(sendVerifyEmailCode).not.toHaveBeenCalled()
  })

  it('clears the typed email when the session user changes', async () => {
    const guest = { ...guestUser }
    const { getByLabelText } = renderVerification({
      session: { auth: true, user: guest, token: 'test-token' }
    })
    fireEvent.change(getByLabelText('Email'), { target: { value: 'draft@example.com' } })
    expect(getByLabelText('Email')).toHaveValue('draft@example.com')
    act(() => {
      sessionActionsRef.current.changeUser({ ...guest, id: 99 })
    })
    expect(getByLabelText('Email')).toHaveValue('')
  })

  it('"Update profile" (phone required, none stored) opens the base dialog titled Update Profile; its close closes it', async () => {
    configTuple[0].configs = {
      verification_email_required: { value: '0' },
      verification_phone_required: { value: '1' }
    }
    sessionTuple[0] = { auth: true, user: { ...baseUser, cellphone: null, country_phone_code: null }, token: 'test-token' }
    const { getByRole, findByRole, queryByRole } = renderVerification()
    fireEvent.click(getByRole('button', { name: 'Update profile' }))
    const dialog = await findByRole('dialog', { name: 'Update Profile' })
    expect(dialog.getAttribute('data-slot')).toBe('dialog-content')
    expect(document.querySelector('#app-modals .popup-component')).toBeNull()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(queryByRole('dialog')).toBeNull())
  })

  it('keeps the phone flow for guests without email when only phone verification is required', async () => {
    configTuple[0].configs = {
      verification_email_required: { value: '0' },
      verification_phone_required: { value: '1' }
    }
    sessionTuple[0] = {
      auth: true,
      user: { ...guestUser, cellphone: '5551234567', country_phone_code: '+1' },
      token: 'test-token'
    }
    const sendVerifyPhoneCode = vi.fn()
    verificationPropsRef.current = makeVerificationProps({ sendVerifyPhoneCode })

    const { getByText, queryByLabelText } = renderVerification()
    expect(queryByLabelText('Email')).not.toBeInTheDocument()
    fireEvent.click(getByText('Send code'))
    await waitFor(() => {
      expect(sendVerifyPhoneCode).toHaveBeenCalledWith({
        cellphone: '5551234567',
        country_phone_code: '+1',
        channel: 2
      })
    })
  })

  it('requests the email code through the real controller contract', async () => {
    const { UserVerification: RealUserVerificationController } = await vi.importActual('~components/components/UserVerification')
    const captured = { current: null }
    const SpyUI = (props) => {
      captured.current = props
      return null
    }
    mockFetch({ error: false, result: { generated: true } })
    renderWithProviders(<RealUserVerificationController UIComponent={SpyUI} />)
    await act(async () => {
      await captured.current.sendVerifyEmailCode({ email: 'guest@example.com' })
    })
    expect(global.fetch).toHaveBeenCalledWith(
      'https://api.ordering.test/codes/generate',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ Authorization: 'Bearer test-token' }),
        body: JSON.stringify({ type: 3, channel: 1, size: 6, email: 'guest@example.com' })
      })
    )
  })

  it.each([false, true])('keeps the legacy check state with includeResponse=%s', async (includeResponse) => {
    const { UserVerification: RealUserVerificationController } = await vi.importActual('~components/components/UserVerification')
    const payload = { error: true, error_codes: ['ERROR_VERIFICATION_CODE_INVALID'], result: 'Diagnostic', errors: { code: ['invalid'] } }
    let controller
    const Capture = (props) => {
      controller = props
      return null
    }
    mockFetch(payload)
    renderWithProviders(<RealUserVerificationController UIComponent={Capture} includeResponse={includeResponse || undefined} />)
    await act(async () => { await controller.checkVerifyEmailCode({ code: '123456' }) })
    const legacyState = {
      loadingSendCode: false,
      resultSendCode: null,
      errorSendCode: [payload.result],
      loadingCheckCode: false,
      resultCheckCode: null,
      errorCheckCode: null
    }
    expect(controller.verifyEmailState).toEqual(includeResponse
      ? { ...legacyState, codeOutcome: { action: 'check', success: false, response: payload } }
      : legacyState)
  })

  it('prevents native form navigation after saving the email with Enter', async () => {
    const usersSave = vi.fn().mockResolvedValue({
      content: { error: false, result: { id: 21, email: 'guest@example.com', guest_id: 'guest-token' } }
    })
    ordering.users.mockImplementation(() => ({ save: usersSave }))
    const sendVerifyEmailCode = vi.fn()
    verificationPropsRef.current = makeVerificationProps({ sendVerifyEmailCode })
    const { getByLabelText, getByText } = renderVerification({
      session: { auth: true, user: { ...guestUser }, token: 'sess-token-1' }
    })
    const input = getByLabelText('Email')
    fireEvent.change(input, { target: { value: 'guest@example.com' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    const savedInput = await waitFor(() => getByText('guest@example.com'))
    const submit = new Event('submit', { bubbles: true, cancelable: true })
    fireEvent(savedInput.closest('form'), submit)
    expect(submit.defaultPrevented).toBe(true)
    expect(savedInput).toBeInTheDocument()
    expect(sessionStateRef.current.user.email).toBe('guest@example.com')
    expect(usersSave).toHaveBeenCalledTimes(1)
    expect(sendVerifyEmailCode).not.toHaveBeenCalled()
  })
})

describe('UserVerification stored-email editing', () => {
  beforeEach(() => {
    verificationPropsRef.current = makeVerificationProps()
    configTuple[0].configs = emailRequiredConfigs()
    sessionTuple[0] = { auth: true, user: { ...guestUser, email: 'user@example.com' }, token: 'test-token' }
    ordering.users.mockReset()
    ordering.users.mockImplementation(() => ({ save: vi.fn(), get: vi.fn() }))
    sessionActionsRef.current = null
    sessionStateRef.current = null
    useRealVerification.current = false
  })

  it('opens an editable form prefilled with the stored email', () => {
    const { getByText, getByLabelText } = renderVerification()
    fireEvent.click(getByText('Change'))
    const input = getByLabelText('Email')
    expect(input).not.toBeDisabled()
    expect(input).toHaveValue('user@example.com')
    expect(getByText('Save')).toBeInTheDocument()
    expect(getByText('Cancel')).toBeInTheDocument()
  })

  it('cancelling an edit restores the readonly email without saving', () => {
    const usersSave = vi.fn()
    ordering.users.mockImplementation(() => ({ save: usersSave }))
    const { getByText, getByLabelText } = renderVerification()
    fireEvent.click(getByText('Change'))
    fireEvent.change(getByLabelText('Email'), { target: { value: 'draft@example.com' } })
    fireEvent.click(getByText('Cancel'))
    expect(usersSave).not.toHaveBeenCalled()
    expect(getByText('user@example.com')).toBeInTheDocument()
    expect(getByText('Send code')).toBeInTheDocument()
  })

  it.each([
    ['not-an-email', 'Invalid email'],
    ['a@b', 'Invalid email'],
    ['   ', 'required']
  ])('blocks saving an invalid edited email like %s', (draft, expectedMessage) => {
    const usersSave = vi.fn()
    ordering.users.mockImplementation(() => ({ save: usersSave }))
    const sendVerifyEmailCode = vi.fn()
    verificationPropsRef.current = makeVerificationProps({ sendVerifyEmailCode })
    const { getByText, getByLabelText, getByRole } = renderVerification()
    fireEvent.click(getByText('Change'))
    fireEvent.change(getByLabelText('Email'), { target: { value: draft } })
    fireEvent.click(getByText('Save'))
    expect(usersSave).not.toHaveBeenCalled()
    expect(getByRole('alert')).toHaveTextContent(expectedMessage)
    expect(getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true')
    expect(sendVerifyEmailCode).not.toHaveBeenCalled()
  })

  it('saves a corrected guest email with guest_token and uses it for send and resend', async () => {
    const guest = { ...guestUser, email: 'typo@guest.test' }
    const usersSave = vi.fn().mockResolvedValue({
      content: { error: false, result: { id: 21, email: 'fixed@guest.test', guest_id: 'guest-token' } }
    })
    ordering.users.mockImplementation(() => ({ save: usersSave }))
    const sendVerifyEmailCode = vi.fn()
    verificationPropsRef.current = makeVerificationProps({ sendVerifyEmailCode })

    const { getByText, getByLabelText, rerender } = renderVerification({
      session: { auth: true, user: guest, token: 'sess-token-1' }
    })
    fireEvent.click(getByText('Change'))
    const input = getByLabelText('Email')
    expect(input).toHaveValue('typo@guest.test')
    fireEvent.change(input, { target: { value: 'fixed@guest.test' } })
    fireEvent.click(getByText('Save'))

    await waitFor(() => expect(usersSave).toHaveBeenCalledTimes(1))
    expect(ordering.users).toHaveBeenCalledWith(21)
    expect(usersSave).toHaveBeenCalledWith(
      { email: 'fixed@guest.test', guest_token: 'guest-token' },
      { accessToken: 'sess-token-1' }
    )
    const payload = usersSave.mock.calls[0][0]
    expect(payload.password).toBeUndefined()
    expect(payload.email_verified).toBeUndefined()

    const emailDisplay = await waitFor(() => getByText('fixed@guest.test'))
    expect(emailDisplay).toBeInTheDocument()
    fireEvent.click(getByText('Send code'))
    expect(sendVerifyEmailCode).toHaveBeenCalledWith({ email: 'fixed@guest.test' })

    verificationPropsRef.current = makeVerificationProps({
      sendVerifyEmailCode,
      verifyEmailState: { ...idleEmailState(), codeOutcome: { action: 'send', success: true, response: { error: false } } }
    })
    rerender(<UserVerification />)
    await afterResendWait()
    fireEvent.click(await waitFor(() => getByText('Resend code')))
    expect(sendVerifyEmailCode).toHaveBeenLastCalledWith({ email: 'fixed@guest.test' })
  })

  it('keeps the edited draft after a rejected save and Cancel returns to the stored email', async () => {
    const guest = { ...guestUser, email: 'old@guest.test' }
    const usersSave = vi.fn().mockResolvedValue({
      content: { error: true, result: ['Email already registered'] }
    })
    ordering.users.mockImplementation(() => ({ save: usersSave }))

    const { getByText, getByLabelText, getByRole } = renderVerification({
      session: { auth: true, user: guest, token: 'sess-token-1' }
    })
    fireEvent.click(getByText('Change'))
    const input = getByLabelText('Email')
    fireEvent.change(input, { target: { value: 'taken@guest.test' } })
    fireEvent.click(getByText('Save'))

    await waitFor(() => expect(getByRole('alert')).toHaveTextContent('Please try again'))
    expect(getByLabelText('Email')).toHaveValue('taken@guest.test')
    fireEvent.click(getByText('Cancel'))
    expect(getByText('old@guest.test')).toBeInTheDocument()
    expect(usersSave).toHaveBeenCalledTimes(1)
  })

  it.each(['same@guest.test', 'SAME@GUEST.TEST'])('does not save when the edited email is unchanged like %s', async (draft) => {
    const guest = { ...guestUser, email: 'same@guest.test' }
    const usersSave = vi.fn()
    ordering.users.mockImplementation(() => ({ save: usersSave }))

    const { getByText, getByLabelText, queryByText } = renderVerification({
      session: { auth: true, user: guest, token: 'sess-token-1' }
    })
    fireEvent.click(getByText('Change'))
    fireEvent.change(getByLabelText('Email'), { target: { value: draft } })
    fireEvent.click(getByText('Save'))
    expect(usersSave).not.toHaveBeenCalled()
    expect(await waitFor(() => getByText('same@guest.test'))).toBeInTheDocument()
    expect(queryByText('Save')).not.toBeInTheDocument()
  })

  it('does not offer Change or Save to a registered user and still sends the stored email', async () => {
    const usersSave = vi.fn()
    ordering.users.mockImplementation(() => ({ save: usersSave }))
    const sendVerifyEmailCode = vi.fn()
    verificationPropsRef.current = makeVerificationProps({ sendVerifyEmailCode })

    const { getByText, queryByText, queryByRole } = renderVerification({
      session: { auth: true, user: { ...baseUser }, token: 'sess-token-1' }
    })
    expect(getByText('user@example.com')).toBeInTheDocument()
    expect(getByText('Email')).toBeInTheDocument()
    expect(queryByText('Change')).not.toBeInTheDocument()
    expect(queryByText('Save')).not.toBeInTheDocument()
    expect(buttonOf(getByText('Send code'))).not.toBeDisabled()
    expect(queryByRole('status')).not.toBeInTheDocument()
    fireEvent.click(getByText('Send code'))
    expect(sendVerifyEmailCode).toHaveBeenCalledWith({ email: 'user@example.com' })
    expect(usersSave).not.toHaveBeenCalled()
  })

  it.each([null, undefined, ''])('disables send and explains why to a registered user with email %s', (email) => {
    const usersSave = vi.fn()
    ordering.users.mockImplementation(() => ({ save: usersSave }))
    const sendVerifyEmailCode = vi.fn()
    verificationPropsRef.current = makeVerificationProps({ sendVerifyEmailCode })

    const { getByText, queryByText, getByRole } = renderVerification({
      session: { auth: true, user: { ...baseUser, email }, token: 'sess-token-1' }
    })
    expect(getByText('Email')).toBeInTheDocument()
    expect(queryByText('Save')).not.toBeInTheDocument()
    expect(queryByText('Change')).not.toBeInTheDocument()
    expect(getByRole('status')).toHaveTextContent('This account has no email address. An email address is required to send a verification code.')
    const sendButton = buttonOf(getByText('Send code'))
    expect(sendButton).toBeDisabled()
    fireEvent.click(sendButton)
    expect(sendVerifyEmailCode).not.toHaveBeenCalled()
    expect(usersSave).not.toHaveBeenCalled()
  })

  it('resets the email verification flow after a correction so an abandoned OTP is never checked', async () => {
    useRealVerification.current = true
    const guest = { ...guestUser, email: 'old@guest.test' }
    const usersSave = vi.fn().mockResolvedValue({
      content: { error: false, result: { id: 21, email: 'new@guest.test', guest_id: 'guest-token' } }
    })
    ordering.users.mockImplementation(() => ({ save: usersSave }))
    global.fetch = vi.fn(async (url) => ({
      ok: true,
      status: 200,
      json: async () => String(url).includes('/verify')
        ? { error: false, result: { id: 21, email_verified: true } }
        : { error: false, result: { available: true } }
    }))

    const { getByText, getByLabelText, getByRole, queryByRole } = renderVerification({
      session: { auth: true, user: guest, token: 'sess-token-1' }
    })

    fireEvent.click(getByText('Send code'))
    await waitFor(() => expect(getByRole('group', CODE_GROUP)).toBeInTheDocument())
    fireEvent.click(getByText('Cancel'))
    await waitFor(() => expect(getByText('old@guest.test')).toBeInTheDocument())

    fireEvent.click(getByText('Change'))
    fireEvent.change(getByLabelText('Email'), { target: { value: 'new@guest.test' } })
    fireEvent.click(getByText('Save'))
    await waitFor(() => expect(usersSave).toHaveBeenCalledTimes(1))

    const emailDisplay = await waitFor(() => getByText('new@guest.test'))
    expect(emailDisplay).toBeInTheDocument()
    expect(queryByRole('group', CODE_GROUP)).not.toBeInTheDocument()
    expect(global.fetch.mock.calls.filter(([url]) => String(url).includes('/verify'))).toHaveLength(0)

    fireEvent.click(getByText('Send code'))
    await waitFor(() => {
      const generateCalls = global.fetch.mock.calls.filter(([url]) => String(url).includes('/codes/generate'))
      expect(generateCalls).toHaveLength(2)
      expect(JSON.parse(generateCalls[0][1].body).email).toBe('old@guest.test')
      expect(JSON.parse(generateCalls[1][1].body).email).toBe('new@guest.test')
    })

    const otp = await waitFor(() => getByRole('group', CODE_GROUP))
    pasteCode(otp, '654321')
    await waitFor(() => {
      const verifyCalls = global.fetch.mock.calls.filter(([url]) => String(url).includes('/users/21/verify'))
      expect(verifyCalls).toHaveLength(1)
      expect(JSON.parse(verifyCalls[0][1].body).code).toBe('654321')
    })
  })

  it('does not reuse the old email code result when sending to the corrected email fails', async () => {
    useRealVerification.current = true
    const guest = { ...guestUser, email: 'old@guest.test' }
    const usersSave = vi.fn().mockResolvedValue({
      content: { error: false, result: { id: 21, email: 'new@guest.test', guest_id: 'guest-token' } }
    })
    ordering.users.mockImplementation(() => ({ save: usersSave }))
    global.fetch = vi.fn()
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ error: false, result: { available: true } }) })
      .mockRejectedValueOnce(new Error('Connection lost'))
    const { getByText, getByLabelText, getByRole, queryByRole } = renderVerification({
      session: { auth: true, user: guest, token: 'sess-token-1' }
    })
    fireEvent.click(getByText('Send code'))
    const oldOtp = await waitFor(() => getByRole('group', CODE_GROUP))
    pasteCode(oldOtp, '12')
    fireEvent.click(getByText('Cancel'))
    fireEvent.click(getByText('Change'))
    fireEvent.change(getByLabelText('Email'), { target: { value: 'new@guest.test' } })
    fireEvent.click(getByText('Save'))
    await waitFor(() => expect(getByText('new@guest.test')).toBeInTheDocument())
    fireEvent.click(getByText('Send code'))
    await waitFor(() => expect(getByRole('alert')).toBeInTheDocument())
    expect(global.fetch).toHaveBeenCalledTimes(2)
    expect(JSON.parse(global.fetch.mock.calls[0][1].body).email).toBe('old@guest.test')
    expect(JSON.parse(global.fetch.mock.calls[1][1].body).email).toBe('new@guest.test')
    expect(queryByRole('group', CODE_GROUP)).not.toBeInTheDocument()
    expect(getByText('new@guest.test')).toBeInTheDocument()
    expect(getByText('Send code')).toBeInTheDocument()
  })

  it('prefills the draft from guest_email and still requires Save before send', async () => {
    const guest = { ...guestUser, email: null, guest_email: 'hint@guest.test' }
    const usersSave = vi.fn().mockResolvedValue({
      content: { error: false, result: { id: 21, email: 'hint@guest.test', guest_id: 'guest-token' } }
    })
    ordering.users.mockImplementation(() => ({ save: usersSave }))
    const sendVerifyEmailCode = vi.fn()
    verificationPropsRef.current = makeVerificationProps({ sendVerifyEmailCode })

    const { getByText, getByLabelText, queryByText } = renderVerification({
      session: { auth: true, user: guest, token: 'sess-token-1' }
    })
    const input = getByLabelText('Email')
    expect(input).toHaveValue('hint@guest.test')
    expect(queryByText('Send code')).not.toBeInTheDocument()
    fireEvent.click(getByText('Save'))
    await waitFor(() => expect(usersSave).toHaveBeenCalledTimes(1))
    expect(usersSave).toHaveBeenCalledWith(
      { email: 'hint@guest.test', guest_token: 'guest-token' },
      { accessToken: 'sess-token-1' }
    )
    expect(await waitFor(() => getByText('hint@guest.test'))).toBeInTheDocument()
    fireEvent.click(getByText('Send code'))
    expect(sendVerifyEmailCode).toHaveBeenCalledWith({ email: 'hint@guest.test' })
  })

  it('prefers the stored email over guest_email for the draft', () => {
    const guest = { ...guestUser, email: 'stored@guest.test', guest_email: 'hint@guest.test' }
    const { getByText, getByLabelText } = renderVerification({
      session: { auth: true, user: guest, token: 'sess-token-1' }
    })
    expect(getByText('stored@guest.test')).toBeInTheDocument()
    fireEvent.click(getByText('Change'))
    expect(getByLabelText('Email')).toHaveValue('stored@guest.test')
  })

  describe('guest email save failure recovery', () => {
    const saveOccupiedEmail = () => {
      const guest = { ...guestUser, email: 'old@guest.test' }
      const logoutApi = vi.fn().mockResolvedValue({ content: { error: false, result: true } })
      const usersSave = vi.fn().mockResolvedValue({
        content: { error: true, result: ['Email already registered'] }
      })
      ordering.users.mockImplementation(() => ({ save: usersSave, get: vi.fn(), logout: logoutApi }))
      const sendVerifyEmailCode = vi.fn()
      verificationPropsRef.current = makeVerificationProps({ sendVerifyEmailCode })
      const rendered = renderVerification({
        session: { auth: true, user: guest, token: 'sess-token-1' }
      })
      fireEvent.click(rendered.getByText('Change'))
      fireEvent.change(rendered.getByLabelText('Email'), { target: { value: 'taken@guest.test' } })
      fireEvent.click(rendered.getByText('Save'))
      return { ...rendered, guest, usersSave, logoutApi, sendVerifyEmailCode }
    }

    it('shows safe save feedback, a recovery hint and Logout while keeping the draft and no OTP', async () => {
      const { getByRole, getByLabelText, getByText, queryByRole } = saveOccupiedEmail()
      await waitFor(() => expect(getByRole('alert')).toHaveTextContent('Please try again'))
      expect(getByText('If this email is already in use, enter another email or log out, then log in or sign up with this email.')).toBeInTheDocument()
      expect(getByText('Logout')).toBeInTheDocument()
      expect(getByLabelText('Email')).toHaveValue('taken@guest.test')
      expect(queryByRole('group', CODE_GROUP)).not.toBeInTheDocument()
      expect(verificationPropsRef.current.sendVerifyEmailCode).not.toHaveBeenCalled()
    })

    it('logout success clears the session and resets order through the real controller', async () => {
      const { getByText, logoutApi, sendVerifyEmailCode } = saveOccupiedEmail()
      await waitFor(() => expect(getByText('Logout')).toBeInTheDocument())
      fireEvent.click(getByText('Logout'))
      await waitFor(() => expect(logoutApi).toHaveBeenCalledTimes(1))
      await waitFor(() => expect(sessionStateRef.current.auth).toBe(false))
      expect(sessionStateRef.current.user).toBeNull()
      expect(orderTuple[1].setStateInitialValues).toHaveBeenCalled()
      expect(ordering.setAccessToken).toHaveBeenCalledWith(null)
      expect(sendVerifyEmailCode).not.toHaveBeenCalled()
    })

    it('logout failure keeps the guest session, shows the error and re-enables Save and Logout', async () => {
      const guest = { ...guestUser, email: 'old@guest.test' }
      const logoutApi = vi.fn().mockResolvedValue({ content: { error: true, result: 'Cannot logout' } })
      const usersSave = vi.fn().mockResolvedValue({
        content: { error: true, result: ['Email already registered'] }
      })
      ordering.users.mockImplementation(() => ({ save: usersSave, get: vi.fn(), logout: logoutApi }))
      const rendered = renderVerification({
        session: { auth: true, user: guest, token: 'sess-token-1' }
      })
      fireEvent.click(rendered.getByText('Change'))
      fireEvent.change(rendered.getByLabelText('Email'), { target: { value: 'taken@guest.test' } })
      fireEvent.click(rendered.getByText('Save'))
      await waitFor(() => expect(rendered.getByText('Logout')).toBeInTheDocument())

      fireEvent.click(rendered.getByText('Logout'))
      await waitFor(() => expect(logoutApi).toHaveBeenCalledTimes(1))
      await waitFor(() => expect(buttonOf(rendered.getByText('Logout'))).not.toBeDisabled())
      expect(sessionStateRef.current.auth).toBe(true)
      expect(sessionStateRef.current.user?.guest_id).toBe('guest-token')
      expect(rendered.getByLabelText('Email')).not.toBeDisabled()
      expect(buttonOf(rendered.getByText('Save'))).not.toBeDisabled()
      expect(rendered.getByText('Logout. Please try again')).toBeInTheDocument()
    })

    it('disables Save, Cancel and the email input while logout is pending', async () => {
      const guest = { ...guestUser, email: 'old@guest.test' }
      let resolveLogout
      const logoutApi = vi.fn(() => new Promise((resolve) => { resolveLogout = resolve }))
      const usersSave = vi.fn().mockResolvedValue({
        content: { error: true, result: ['Email already registered'] }
      })
      ordering.users.mockImplementation(() => ({ save: usersSave, get: vi.fn(), logout: logoutApi }))
      const rendered = renderVerification({
        session: { auth: true, user: guest, token: 'sess-token-1' }
      })
      fireEvent.click(rendered.getByText('Change'))
      fireEvent.change(rendered.getByLabelText('Email'), { target: { value: 'taken@guest.test' } })
      fireEvent.click(rendered.getByText('Save'))
      await waitFor(() => expect(rendered.getByText('Logout')).toBeInTheDocument())

      fireEvent.click(rendered.getByText('Logout'))
      await waitFor(() => expect(rendered.getByLabelText('Email')).toBeDisabled())
      expect(buttonOf(rendered.getByText('Save'))).toBeDisabled()
      expect(buttonOf(rendered.getByText('Cancel'))).toBeDisabled()
      expect(buttonOf(rendered.getByText('Logout'))).toBeDisabled()

      await act(async () => {
        resolveLogout({ content: { error: false, result: true } })
      })
      await waitFor(() => expect(sessionStateRef.current.auth).toBe(false))
    })

    it('takes the slots of components.auth_form: Save is slots.submit; Change and Cancel are slots.cancel, Logout its ghost', async () => {
      const guest = { ...guestUser, email: 'old@guest.test' }
      const usersSave = vi.fn().mockResolvedValue({
        content: { error: true, result: ['Email already registered'] }
      })
      ordering.users.mockImplementation(() => ({ save: usersSave, get: vi.fn(), logout: vi.fn() }))
      const rendered = renderVerification({
        session: { auth: true, user: guest, token: 'sess-token-1' }
      })
      expectSlotLook(buttonOf(rendered.getByText('Change')), { size: 'lg', color: 'secondary', appearance: 'solid' })
      fireEvent.click(rendered.getByText('Change'))
      fireEvent.change(rendered.getByLabelText('Email'), { target: { value: 'taken@guest.test' } })
      fireEvent.click(rendered.getByText('Save'))
      await waitFor(() => expect(rendered.getByText('Logout')).toBeInTheDocument())

      expectSlotLook(buttonOf(rendered.getByText('Save')), { size: 'lg', color: 'primary', appearance: 'solid' })
      expectSlotLook(buttonOf(rendered.getByText('Cancel')), { size: 'lg', color: 'secondary', appearance: 'solid' })
      // Logout is quiet, a ghost of the same slot
      expectSlotLook(buttonOf(rendered.getByText('Logout')), { size: 'lg', color: 'secondary', appearance: 'ghost' })
    })
  })
})

describe('UserVerification — its buttons and fields are the base pieces', () => {
  beforeEach(() => {
    verificationPropsRef.current = makeVerificationProps()
    configTuple[0].configs = emailRequiredConfigs()
    sessionTuple[0] = { auth: true, user: { ...baseUser }, token: 'test-token' }
    ordering.users.mockReset()
    ordering.users.mockImplementation(() => ({ save: vi.fn(), get: vi.fn() }))
    sessionActionsRef.current = null
    sessionStateRef.current = null
    useRealVerification.current = false
  })

  const phoneOnly = (user = {}) => {
    configTuple[0].configs = {
      verification_email_required: { value: '0' },
      verification_phone_required: { value: '1' }
    }
    sessionTuple[0] = { auth: true, user: { ...baseUser, ...user }, token: 'test-token' }
  }

  it('the destination is text: what it is and the whole email, not a locked field', () => {
    const { getByText, queryByRole, container } = renderVerification()
    expect(getByText('Email').tagName).toBe('SPAN')
    expect(getByText('user@example.com').tagName).toBe('STRONG')
    expect(queryByRole('textbox')).not.toBeInTheDocument()
    expect(container.querySelector('[data-doc-control=verification-destination]')).not.toBeNull()
  })

  it('Send code is the base Button of slots.submit: a main action, type button, disabled without an email', () => {
    const { getByText } = renderVerification()
    const send = buttonOf(getByText('Send code'))
    expect(send).toHaveAttribute('data-slot', 'button')
    expect(send).toHaveAttribute('type', 'button')
    expect(send).toHaveAttribute('data-doc-control', 'verification-send-email')
    expectSlotLook(send, { size: 'lg', color: 'primary', appearance: 'solid' })
  })

  it('a main action is full width when the theme says so (cta), the cancel one is not', () => {
    const theme = rebuildTheme(classicTheme, (values) => {
      values.components.button.base.cta_full_width = true
      return values
    })
    const first = renderVerification({ theme })
    expect(buttonOf(first.getByText('Send code')).className).toContain('ui:w-full')
    first.unmount()
    sessionTuple[0] = { auth: true, user: { ...guestUser, email: 'old@guest.test' }, token: 'test-token' }
    const second = renderVerification({ theme })
    expect(buttonOf(second.getByText('Change')).className).not.toContain('ui:w-full')
  })

  it('the editable email is a base Input: invalid with aria-invalid when the email is wrong, disabled while it saves', () => {
    sessionTuple[0] = { auth: true, user: { ...guestUser }, token: 'test-token' }
    const first = renderVerification()
    const input = first.getByLabelText('Email')
    expect(input).toHaveAttribute('data-slot', 'input')
    expect(input).not.toHaveAttribute('aria-invalid')
    fireEvent.change(input, { target: { value: 'not-an-email' } })
    fireEvent.click(first.getByText('Save'))
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(first.getByRole('alert')).toHaveTextContent('Invalid email address')
    fireEvent.change(input, { target: { value: 'ok@example.com' } })
    expect(input).not.toHaveAttribute('aria-invalid')
    expect(input.parentElement.querySelector('[data-slot="input-prefix"] svg')).not.toBeNull()
    first.unmount()
    verificationPropsRef.current = makeVerificationProps({ verifyEmailState: { ...idleEmailState(), loadingSendCode: true } })
    const second = renderVerification()
    expect(second.getByLabelText('Email')).toBeDisabled()
    const save = buttonOf(second.getByText('Save'))
    expect(save).toBeDisabled()
    expect(save).toHaveAttribute('data-slot', 'button')
  })

  it('after a code goes out the resend waits (a countdown), then it is the cancel slot; Cancel stays a quiet ghost', async () => {
    verificationPropsRef.current = makeVerificationProps({ verifyEmailState: { ...idleEmailState(), codeOutcome: { action: 'send', success: true, response: { error: false } } } })
    const { getByText, queryByText } = renderVerification()
    expect(getByText('Resend in 1:00')).toBeInTheDocument()
    expect(queryByText('Resend code')).not.toBeInTheDocument()
    await act(async () => { vi.advanceTimersByTime(18_000) })
    expect(getByText('Resend in 0:42')).toBeInTheDocument()
    await afterResendWait()
    expect(queryByText(/Resend in/)).not.toBeInTheDocument()
    const resend = buttonOf(getByText('Resend code'))
    expect(resend).toHaveAttribute('data-slot', 'button')
    expect(resend).toHaveAttribute('type', 'button')
    expectSlotLook(resend, { size: 'lg', color: 'secondary', appearance: 'solid' })
    const cancel = buttonOf(getByText('Cancel'))
    expectSlotLook(cancel, { size: 'lg', color: 'secondary', appearance: 'ghost' })
  })

  it('the phone with WhatsApp: SMS | WhatsApp is a radio group and one Send code sends by the chosen channel', () => {
    phoneOnly()
    const sendVerifyPhoneCode = vi.fn()
    verificationPropsRef.current = makeVerificationProps({ useWhatsappVerification: true, sendVerifyPhoneCode })
    const { getByRole, getAllByRole, getAllByText } = renderVerification()
    const group = getByRole('radiogroup', { name: 'Send the code by' })
    expect(within(group).getAllByRole('radio').map((radio) => radio.textContent)).toEqual(['SMS', 'WhatsApp'])
    expect(getByRole('radio', { name: 'SMS' })).toBeChecked()
    expect(getAllByText('Send code')).toHaveLength(1)
    expect(getAllByRole('button', { name: 'Send code' })).toHaveLength(1)
    fireEvent.click(getByRole('radio', { name: 'WhatsApp' }))
    fireEvent.click(getByRole('button', { name: 'Send code' }))
    expect(sendVerifyPhoneCode).toHaveBeenCalledWith(expect.objectContaining({ channel: 4 }))
  })

  it('a site without WhatsApp shows no channel choice', () => {
    phoneOnly()
    const { queryByRole } = renderVerification()
    expect(queryByRole('radiogroup')).not.toBeInTheDocument()
  })

  it('the phone without a number: Update profile is a base Button of slots.submit', () => {
    phoneOnly({ cellphone: null, country_phone_code: null })
    const { getByText } = renderVerification()
    const update = buttonOf(getByText('Update profile'))
    expect(update).toHaveAttribute('data-slot', 'button')
    expect(update).toHaveAttribute('data-doc-control', 'verification-update-contact')
    expectSlotLook(update, { size: 'lg', color: 'primary', appearance: 'solid' })
  })

  it('while the code is being sent, Send code is busy and the channel cannot change', () => {
    phoneOnly()
    verificationPropsRef.current = makeVerificationProps({ useWhatsappVerification: true, verifyPhoneState: { ...idlePhoneState(), loadingSendCode: true } })
    const { getByText, getByRole } = renderVerification()
    expect(buttonOf(getByText('Send code'))).toHaveAttribute('aria-busy', 'true')
    expect(getByRole('radio', { name: 'WhatsApp' })).toHaveAttribute('aria-disabled', 'true')
  })

  it('a slot of the theme with shape icon does not turn the text buttons into icons', () => {
    const theme = rebuildTheme(classicTheme, (values) => {
      values.components.auth_form.slots.submit.shape = 'icon'
      values.components.auth_form.slots.cancel.shape = 'icon'
      return values
    })
    const { getByText, unmount } = renderVerification({ theme })
    const send = buttonOf(getByText('Send code'))
    expect(send).toHaveTextContent('Send code')
    expect(send.className).not.toContain('ui:p-none')
    expect(send.className).toContain('ui:px-(--ui-button-padding-x)')
    unmount()
    sessionTuple[0] = { auth: true, user: { ...guestUser, email: 'old@guest.test' }, token: 'test-token' }
    const second = renderVerification({ theme })
    expect(buttonOf(second.getByText('Change')).className).toContain('ui:px-(--ui-button-padding-x)')
  })
})

const phoneConfigs = () => ({ verification_email_required: { value: '0' }, verification_phone_required: { value: '1' } })
const bothConfigs = () => ({ verification_email_required: { value: '1' }, verification_phone_required: { value: '1' } })
const sentOutcome = { action: 'send', success: true, response: { error: false } }

describe('UserVerification — classic, refined', () => {
  beforeEach(() => {
    verificationPropsRef.current = makeVerificationProps()
    configTuple[0].configs = emailRequiredConfigs()
    sessionTuple[0] = { auth: true, user: { ...baseUser }, token: 'test-token' }
    ordering.users.mockReset()
    ordering.users.mockImplementation(() => ({ save: vi.fn(), get: vi.fn() }))
    useRealVerification.current = false
  })

  it.each([['1', '1'], [1, 1], [true, true]])('a project that sends its verification settings as %j is asked for both (the same reading as the route)', (email, phone) => {
    configTuple[0].configs = { verification_email_required: { value: email }, verification_phone_required: { value: phone } }
    const view = renderVerification()
    expect(view.getByText('Step 1 of 2')).toBeInTheDocument()
    expect(view.getByRole('heading', { level: 1 })).toHaveTextContent('Verify your email')
  })

  it('the title says what is verified and changes when the code is sent', () => {
    const first = renderVerification()
    expect(first.getByRole('heading', { level: 1 })).toHaveTextContent('Verify your email')
    first.unmount()
    verificationPropsRef.current = makeVerificationProps({ verifyEmailState: { ...idleEmailState(), codeOutcome: sentOutcome } })
    const second = renderVerification()
    expect(second.getByRole('heading', { level: 1 })).toHaveTextContent('Check your email')
    second.unmount()
    configTuple[0].configs = phoneConfigs()
    verificationPropsRef.current = makeVerificationProps()
    const third = renderVerification()
    expect(third.getByRole('heading', { level: 1 })).toHaveTextContent('Verify your phone')
  })

  it('reads the phone in full, and says when the code expires with a countdown that reaches the end', async () => {
    configTuple[0].configs = phoneConfigs()
    verificationPropsRef.current = makeVerificationProps({ verifyPhoneState: { ...idlePhoneState(), codeOutcome: sentOutcome } })
    const { getByText, queryByText, getByRole } = renderVerification()
    expect(getByText('+1 5551234567')).toBeInTheDocument()
    expect(getByRole('timer')).toHaveTextContent('The code expires in 10:00')
    await act(async () => { vi.advanceTimersByTime(60_000) })
    expect(getByRole('timer')).toHaveTextContent('The code expires in 9:00')
    await act(async () => { vi.advanceTimersByTime(540_000) })
    expect(getByRole('timer')).toHaveTextContent('The code expired.')
    expect(queryByText(/The code expires in/)).not.toBeInTheDocument()
    expect(getByRole('button', { name: 'Send a new code' })).toBeEnabled()
  })

  it('says "Step 1 of 2" when the site asks for the email and the phone', () => {
    configTuple[0].configs = bothConfigs()
    const { getByText } = renderVerification()
    expect(getByText('Step 1 of 2')).toBeInTheDocument()
  })

  it('has no step line when the site asks for one thing', () => {
    const { queryByText } = renderVerification()
    expect(queryByText(/Step \d of/)).not.toBeInTheDocument()
  })

  it('has the way out on the page (never only in the header menu), for an account too', () => {
    const { getByText } = renderVerification()
    expect(getByText('Not your account?')).toBeInTheDocument()
    expect(buttonOf(getByText('Logout'))).toBeEnabled()
  })

  it('a wrong code says so under the boxes and keeps the digits; nothing opens a window', async () => {
    useRealVerification.current = true
    mockFetch({ error: false, result: { available: true } })
    const view = renderVerification()
    fireEvent.click(view.getByText('Send code'))
    const code = await view.findByRole('group', CODE_GROUP)
    mockFetch({ error: true, error_codes: ['ERROR_VERIFICATION_CODE_INVALID'] })
    pasteCode(code, '123456')
    await view.findByText('Check the verification code or request a new one.')
    expect(within(view.getByRole('group', CODE_GROUP)).getAllByRole('textbox').map((box) => box.value).join('')).toBe('123456')
    expect(view.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('a check that fails with no field to blame says so with a way to ask for a new code', async () => {
    verificationPropsRef.current = makeVerificationProps({
      verifyEmailState: { ...idleEmailState(), codeOutcome: sentOutcome }
    })
    const sendVerifyEmailCode = vi.fn()
    verificationPropsRef.current.sendVerifyEmailCode = sendVerifyEmailCode
    const view = renderVerification()
    verificationPropsRef.current = makeVerificationProps({
      sendVerifyEmailCode,
      verifyEmailState: { ...idleEmailState(), codeOutcome: { action: 'check', success: false, response: { error: true, result: ['Mail down'] } } }
    })
    // a failure that names no field is the general message
    view.rerender(<UserVerification />)
    const note = await view.findByRole('alert')
    expect(note).toHaveTextContent('Please try again')
    fireEvent.click(view.getByRole('button', { name: 'Send a new code' }))
    expect(sendVerifyEmailCode).toHaveBeenCalledWith({ email: 'user@example.com' })
  })
})

describe('UserVerification — the finish of the classic page', () => {
  beforeEach(() => {
    verificationPropsRef.current = makeVerificationProps()
    configTuple[0].configs = emailRequiredConfigs()
    sessionTuple[0] = { auth: true, user: { ...baseUser, email_verified: true }, token: 'test-token' }
    useRealVerification.current = false
  })

  const finish = (state) => renderWithProviders(
    <Switch>
      <Route path='/checkout'><p>the checkout</p></Route>
      <Route path='/search'><p>the stores</p></Route>
      <Route path='/verify'><UserVerification done fallbackTo='/search' /></Route>
    </Switch>,
    { theme: classicTheme, initialEntries: [{ pathname: '/verify', state }] }
  )

  it('goes back to the page the customer was going to (the checkout), not to the home', async () => {
    const view = finish({ from: { pathname: '/checkout', search: '?id=3' } })
    expect(await view.findByText('the checkout')).toBeInTheDocument()
  })

  it('goes where the route says when it came from nowhere', async () => {
    const view = finish(undefined)
    expect(await view.findByText('the stores')).toBeInTheDocument()
  })

  it('never goes to an address outside the site (a //host path) nor back to /verify', async () => {
    const outside = finish({ from: { pathname: '//evil.example' } })
    expect(await outside.findByText('the stores')).toBeInTheDocument()
    outside.unmount()
    const same = finish({ from: { pathname: '/verify' } })
    expect(await same.findByText('the stores')).toBeInTheDocument()
  })
})

describe('UserVerification — checklist', () => {
  beforeEach(() => {
    verificationPropsRef.current = makeVerificationProps()
    configTuple[0].configs = emailRequiredConfigs()
    sessionTuple[0] = { auth: true, user: { ...baseUser }, token: 'test-token' }
    orderTuple[0].carts = {}
    ordering.users.mockReset()
    ordering.users.mockImplementation(() => ({ save: vi.fn(), get: vi.fn() }))
    useRealVerification.current = false
  })

  const rows = (view) => view.container.querySelectorAll('[data-doc-control^=verification-row-]')

  it('is the default design: the list of what the site asks for, one row per thing, with its state', () => {
    configTuple[0].configs = bothConfigs()
    const view = renderWithProviders(<UserVerification />)
    expect(view.container.querySelector('[data-doc-template=checklist]')).not.toBeNull()
    expect(view.getByRole('heading', { level: 1 })).toHaveTextContent('Verify to continue')
    expect(view.getByText('2 things left to verify.')).toBeInTheDocument()
    const [email, phone] = rows(view)
    expect(email).toHaveAttribute('data-state', 'active')
    expect(email).toHaveAttribute('aria-current', 'step')
    expect(phone).toHaveAttribute('data-state', 'idle')
    expect(within(email).getByText('To verify')).toBeInTheDocument()
    expect(within(phone).getByText('Next')).toBeInTheDocument()
    expect(within(email).getByText('user@example.com')).toBeInTheDocument()
  })

  it('only the current row is open: the next one has no button and no field', () => {
    configTuple[0].configs = bothConfigs()
    const view = renderWithProviders(<UserVerification />)
    const [email, phone] = rows(view)
    expect(within(email).getByRole('button', { name: 'Send code' })).toBeInTheDocument()
    expect(within(phone).queryByRole('button')).not.toBeInTheDocument()
    expect(within(phone).queryByRole('textbox')).not.toBeInTheDocument()
  })

  it('a verified thing is marked done and the next one opens', () => {
    configTuple[0].configs = bothConfigs()
    sessionTuple[0] = { auth: true, user: { ...baseUser, email_verified: true }, token: 'test-token' }
    const view = renderWithProviders(<UserVerification />)
    const [email, phone] = rows(view)
    expect(email).toHaveAttribute('data-state', 'complete')
    expect(within(email).getByText('Verified')).toBeInTheDocument()
    expect(phone).toHaveAttribute('data-state', 'active')
    expect(view.getByText('One thing left to verify.')).toBeInTheDocument()
  })

  it('the code is ONE field with a box for each digit: a paste fills it and checks it', async () => {
    const checkVerifyEmailCode = vi.fn()
    verificationPropsRef.current = makeVerificationProps({
      checkVerifyEmailCode,
      verifyEmailState: { ...idleEmailState(), codeOutcome: sentOutcome }
    })
    const view = renderWithProviders(<UserVerification />)
    const field = view.getByRole('textbox', { name: 'Verification Code' })
    expect(view.getAllByRole('textbox')).toHaveLength(1)
    expect(field).toHaveAttribute('autocomplete', 'one-time-code')
    fireEvent.change(field, { target: { value: '123 456' } })
    await waitFor(() => expect(checkVerifyEmailCode).toHaveBeenCalledWith({ code: '123456' }))
    expect(within(rows(view)[0]).getByText('Waiting for the code')).toBeInTheDocument()
  })

  it('a wrong code is an error inside the open row, the digits stay, and the resend waits 60 s', async () => {
    useRealVerification.current = true
    mockFetch({ error: false, result: { available: true } })
    const view = renderWithProviders(<UserVerification />)
    fireEvent.click(view.getByRole('button', { name: 'Send code' }))
    const field = await view.findByRole('textbox', { name: 'Verification Code' })
    expect(view.getByText('Resend in 1:00')).toBeInTheDocument()
    mockFetch({ error: true, error_codes: ['ERROR_VERIFICATION_CODE_INVALID'] })
    fireEvent.change(field, { target: { value: '123456' } })
    const error = await view.findByText('Check the verification code or request a new one.')
    expect(rows(view)[0]).toContainElement(error)
    expect(field).toHaveAccessibleDescription(error.textContent)
    expect(view.getByRole('textbox', { name: 'Verification Code' })).toHaveValue('123456')
  })

  it('a failed send says so in the row with Retry', async () => {
    const sendVerifyEmailCode = vi.fn()
    verificationPropsRef.current = makeVerificationProps({
      sendVerifyEmailCode,
      verifyEmailState: { ...idleEmailState(), codeOutcome: { action: 'send', success: false, response: { error: true, result: ['Mail down'] } } }
    })
    const view = renderWithProviders(<UserVerification />)
    const note = await view.findByRole('alert')
    expect(rows(view)[0]).toContainElement(note)
    fireEvent.click(view.getByRole('button', { name: 'Retry' }))
    expect(sendVerifyEmailCode).toHaveBeenCalledWith({ email: 'user@example.com' })
  })

  it('shows what the customer comes back to: the store of the order, or the site', () => {
    const first = renderWithProviders(<UserVerification />)
    expect(first.getByText('Verify your account to start ordering.')).toBeInTheDocument()
    first.unmount()
    orderTuple[0].carts = { business_1: { products: [{ id: 1 }], business: { name: 'Hokkaido Ramen', logo: null } } }
    const second = renderWithProviders(<UserVerification />)
    expect(second.getByRole('heading', { level: 2, name: 'Hokkaido Ramen' })).toBeInTheDocument()
    expect(second.getByText('Your order is saved. Verify to continue it.')).toBeInTheDocument()
    // a store with no photo shows its initial
    expect(second.container.querySelector('[data-doc-control=verification-context] span')).toHaveTextContent('H')
  })

  it('has Logout on the page', () => {
    const view = renderWithProviders(<UserVerification />)
    expect(view.getByRole('button', { name: 'Logout' })).toBeEnabled()
  })

  it('the phone: SMS | WhatsApp and one Send code, in the open row', () => {
    configTuple[0].configs = phoneConfigs()
    verificationPropsRef.current = makeVerificationProps({ useWhatsappVerification: true })
    const view = renderWithProviders(<UserVerification />)
    expect(view.getByRole('radiogroup', { name: 'Send the code by' })).toBeInTheDocument()
    expect(view.getAllByRole('button', { name: 'Send code' })).toHaveLength(1)
  })

  it('when everything is verified: says so and goes back to the order the customer came from', async () => {
    sessionTuple[0] = { auth: true, user: { ...baseUser, email_verified: true }, token: 'test-token' }
    orderTuple[0].carts = { business_1: { products: [{ id: 1 }], business: { name: 'Hokkaido Ramen' } } }
    const view = renderWithProviders(
      <Switch>
        <Route path='/checkout'><p>the checkout</p></Route>
        <Route path='/verify'><UserVerification done fallbackTo='/search' /></Route>
      </Switch>,
      { initialEntries: [{ pathname: '/verify', state: { from: { pathname: '/checkout' } } }] }
    )
    expect(view.getByText('Everything is verified.')).toBeInTheDocument()
    expect(view.getByText('You are verified. Your order is where you left it.')).toBeInTheDocument()
    expect(view.getByRole('button', { name: 'Logout' })).toBeInTheDocument()
    fireEvent.click(view.getByRole('button', { name: 'Back to your order' }))
    expect(await view.findByText('the checkout')).toBeInTheDocument()
  })

  it('a guest with no email types it in the open row, and Change is offered to a guest who has one', () => {
    sessionTuple[0] = { auth: true, user: { ...guestUser }, token: 'test-token' }
    const first = renderWithProviders(<UserVerification />)
    expect(first.getByLabelText('Email')).toBeRequired()
    first.unmount()
    sessionTuple[0] = { auth: true, user: { ...guestUser, email: 'old@guest.test' }, token: 'test-token' }
    const second = renderWithProviders(<UserVerification />)
    expect(second.getByRole('button', { name: 'Change' })).toBeInTheDocument()
  })
})

describe('verificationReturnPath', () => {
  const from = (value) => ({ state: { from: value } })

  it('goes back to the page of this site the customer was going to, with its search and hash', () => {
    expect(verificationReturnPath(from({ pathname: '/checkout/abc', search: '?step=2', hash: '#pay' }), '/search')).toBe('/checkout/abc?step=2#pay')
    expect(verificationReturnPath(from('/profile'), '/search')).toBe('/profile')
  })

  it.each([
    ['another site', { pathname: '//evil.example' }],
    ['another site with a backslash', { pathname: '/\\evil.example' }],
    ['another site with a backslash as a string', '/\\evil.example'],
    ['a tab inside the slashes', { pathname: '/\t/evil.example' }],
    ['no slash', { pathname: 'evil.example' }],
    ['the verification page itself', { pathname: '/verify', search: '?x=1' }]
  ])('takes the fallback for %s', (_name, value) => {
    expect(verificationReturnPath(from(value), '/search')).toBe('/search')
  })

  it('takes the fallback when the page was not sent from anywhere', () => {
    expect(verificationReturnPath(undefined, '/search')).toBe('/search')
    expect(verificationReturnPath({ state: null }, '/search')).toBe('/search')
  })
})

// The focus follows what the customer did: it does not move when the page opens or draws again, and it moves when the control
// they used is gone (Cancel), when the phone follows the email and when everything is verified
describe.each([
  ['classic', classicTheme],
  ['checklist', undefined]
])('UserVerification — focus, %s', (design, theme) => {
  beforeEach(() => {
    configTuple[0].configs = emailRequiredConfigs()
    sessionTuple[0] = { auth: true, user: { ...baseUser }, token: 'test-token' }
    orderTuple[0].carts = {}
    verificationPropsRef.current = makeVerificationProps()
    ordering.users.mockReset()
    ordering.users.mockImplementation(() => ({ save: vi.fn(), get: vi.fn() }))
    useRealVerification.current = false
  })
  const draw = () => renderWithProviders(<UserVerification done />, { theme })

  it('stays where it was when the page opens and when it draws again', () => {
    const view = draw()
    expect(document.activeElement).toBe(document.body)
    view.rerender(<UserVerification done />)
    expect(document.activeElement).toBe(document.body)
    // a control the customer focused is not taken away by another draw
    view.getByRole('button', { name: 'Logout' }).focus()
    view.rerender(<UserVerification done />)
    expect(document.activeElement).toBe(view.getByRole('button', { name: 'Logout' }))
  })

  it('Cancel puts it on the first control of the step: Send code', () => {
    verificationPropsRef.current = makeVerificationProps({ verifyEmailState: { ...idleEmailState(), codeOutcome: sentOutcome } })
    const view = draw()
    expect(view.container.querySelector('input[autocomplete=one-time-code]')).toBe(document.activeElement)
    fireEvent.click(view.getByRole('button', { name: 'Cancel' }))
    expect(view.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument()
    expect(document.activeElement).toBe(view.getByRole('button', { name: 'Send code' }))
  })

  it('when the phone follows the email it goes to the first control of the phone step', () => {
    configTuple[0].configs = bothConfigs()
    const view = draw()
    expect(document.activeElement).toBe(document.body)
    sessionTuple[0] = { auth: true, user: { ...baseUser, email_verified: true }, token: 'test-token' }
    view.rerender(<UserVerification done />)
    expect(view.container.querySelector('[data-doc-state=phone-pre-send]')).not.toBeNull()
    expect(document.activeElement).toBe(view.getByRole('button', { name: 'Send code' }))
  })

  if (design === 'checklist') {
    it('when everything is verified it goes to the way back to the order', () => {
      orderTuple[0].carts = { business_1: { products: [{ id: 1 }], business: { name: 'Hokkaido Ramen' } } }
      const view = draw()
      expect(document.activeElement).toBe(document.body)
      sessionTuple[0] = { auth: true, user: { ...baseUser, email_verified: true }, token: 'test-token' }
      view.rerender(<UserVerification done />)
      expect(view.getByText('Everything is verified.')).toBeInTheDocument()
      expect(document.activeElement).toBe(view.getByRole('button', { name: 'Back to your order' }))
    })

    it('the way back replaces the page in the history: Back from the checkout does not return to /verify', () => {
      sessionTuple[0] = { auth: true, user: { ...baseUser, email_verified: true }, token: 'test-token' }
      const history = createMemoryHistory({ initialEntries: ['/home', { pathname: '/verify', state: { from: { pathname: '/checkout' } } }], initialIndex: 1 })
      const view = renderWithProviders(
        <Router history={history}>
          <Route path='/verify'><UserVerification done fallbackTo='/search' /></Route>
        </Router>
      )
      fireEvent.click(view.getByRole('button', { name: 'Continue' }))
      expect(history.location.pathname).toBe('/checkout')
      expect(history.entries.map((entry) => entry.pathname)).toEqual(['/home', '/checkout'])
    })
  }
})
