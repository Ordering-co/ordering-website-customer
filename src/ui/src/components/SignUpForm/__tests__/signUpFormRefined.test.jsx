import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, renderHook, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { baseSignupUIProps } from '../../__tests__/helpers/authTestUtils'
import { useAuthDraft } from '../../LoginForm/authDraft'

import { SignUpForm } from '../index'

// implementation notes, A refined: the sign up window with the real react-hook-form (the errors are the field's own, under it)

const { signupUIPropsRef, configTuple } = vi.hoisted(() => ({
  signupUIPropsRef: { current: null },
  configTuple: [{ configs: { business_signup_allow: { value: '1' }, driver_signup_allow: { value: '1' } } }]
}))

vi.mock('~components/components/SignupForm', () => ({
  SignupForm: ({ UIComponent, ...rest }) => <UIComponent {...rest} {...signupUIPropsRef.current} />
}))
vi.mock('~components/contexts/ConfigContext', () => ({ useConfig: () => configTuple }))
// the phone field of the app (its error under it), not the setup's bare input
vi.mock('~ui/src/components/InputPhoneNumber', () => ({
  InputPhoneNumber: ({ label, errorText }) => <div><span>{label}</span>{errorText && <p>{errorText}</p>}</div>
}))

const field = (code, extra = {}) => ({ id: code, code, name: code, enabled: true, required: false, type: 'text', ...extra })
const fieldsOf = (...codes) => Object.fromEntries(codes.map((code) => [code, field(code, code === 'email' ? { type: 'email', required: true } : {})]))

const render = (props = {}, options) => {
  signupUIPropsRef.current = {
    ...baseSignupUIProps,
    isCustomerMode: false,
    useChekoutFileds: true,
    isRequiredField: (code) => ['name', 'email', 'password'].includes(code),
    validationFields: { loading: false, fields: { checkout: fieldsOf('name', 'lastname', 'email') } },
    ...props
  }
  return renderWithProviders(<SignUpForm elementLinkToLogin={<a href='#login'>Sign in</a>} />, options)
}

describe('SignUpForm — A refined', () => {
  it('the name and the last name share a row, say what they are to the browser, and the store\'s view of the name is live', () => {
    const { getByLabelText, getByText } = render({ signupData: { name: 'Ana', lastname: 'Martínez', email: '', password: '' } })
    const name = getByLabelText('name')
    const lastname = getByLabelText('lastname (Optional)')
    expect(name).toHaveAttribute('autocomplete', 'given-name')
    expect(lastname).toHaveAttribute('autocomplete', 'family-name')
    expect(name.closest('[data-auth-field]').parentElement).toBe(lastname.closest('[data-auth-field]').parentElement)
    expect(getByText('This is how the store will see you:').closest('[data-auth-name-preview]')).toHaveTextContent('Ana Martínez')
  })

  it('the optional fields say so; the required ones do not', () => {
    const { getByLabelText, queryByLabelText } = render()
    expect(getByLabelText('lastname (Optional)')).toBeInTheDocument()
    expect(queryByLabelText('name (Optional)')).toBeNull()
    expect(getByLabelText('email')).toHaveAttribute('autocomplete', 'username')
  })

  it('the password is a new one for the manager, and what it needs is told live', () => {
    const short = render({ signupData: { password: 'abc' } })
    const rule = () => short.container.querySelector('[data-auth-password-rule]')
    expect(short.container.querySelector('input[name="password"]')).toHaveAttribute('autocomplete', 'new-password')
    expect(rule()).toHaveTextContent('At least 8 characters')
    expect(rule()).toHaveAttribute('data-ok', 'false')
    short.unmount()
    const long = render({ signupData: { password: 'abcdefgh' } })
    expect(long.container.querySelector('[data-auth-password-rule]')).toHaveAttribute('data-ok', 'true')
  })

  it('a field is checked when the person leaves it: the error is under it, in plain words', async () => {
    const { getByLabelText, container } = render()
    const email = getByLabelText('email')
    fireEvent.blur(email)
    await waitFor(() => expect(email).toHaveAttribute('aria-invalid', 'true'))
    expect(container.querySelector(`#${CSS.escape(email.id)}-error`)).toHaveTextContent('Enter your email')
    expect(email.getAttribute('aria-describedby')).toBe(`${email.id}-error`)
    // no asterisk, no raw sentence of the validator
    expect(container).not.toHaveTextContent('is required *')
  })

  it('a phone that is missing is told under the phone, not in a second dialog', async () => {
    const handleButtonSignupClick = vi.fn()
    const { container, findAllByText, queryByTestId } = render({
      handleButtonSignupClick,
      validationFields: { loading: false, fields: { checkout: { ...fieldsOf('email'), cellphone: field('cellphone', { required: true }) } } },
      signupData: { email: 'ana@example.com', password: 'abcdefgh' }
    })
    fireEvent.change(container.querySelector('input[name="email"]'), { target: { value: 'ana@example.com' } })
    fireEvent.change(container.querySelector('input[name="password"]'), { target: { value: 'abcdefgh' } })
    fireEvent.submit(container.querySelector('form'))
    expect((await findAllByText('Enter your phone number')).length).toBeGreaterThan(0)
    expect(queryByTestId('alert')).toBeNull()
    expect(handleButtonSignupClick).not.toHaveBeenCalled()
  })

  it('an email that already has an account is never told so: a neutral sentence with the way to sign in', async () => {
    const { findByRole, queryByRole } = render({
      formState: { loading: false, result: { error: true, error_codes: ['email.unique'], result: ['The email has already been taken.'] } }
    })
    const notice = await findByRole('alert')
    expect(notice).toHaveTextContent('We couldn’t create an account with this email. If you already have one, sign in or reset your password.')
    expect(notice).not.toHaveTextContent(/already been taken|already in use|exists/i)
    expect(within(notice).getByRole('link', { name: 'Sign in' })).toBeInTheDocument()
    expect(queryByRole('button', { name: 'Retry' })).toBeNull()
  })

  it('a server error that is not that one has a Retry, inside the window', async () => {
    const handleButtonSignupClick = vi.fn()
    const { container, findByRole, getByRole, queryByTestId } = render({
      handleButtonSignupClick,
      formState: { loading: false, result: { error: true, result: ['Unknown'] } }
    })
    fireEvent.change(container.querySelector('input[name="name"]'), { target: { value: 'Ana' } })
    fireEvent.change(container.querySelector('input[name="email"]'), { target: { value: 'ana@example.com' } })
    fireEvent.change(container.querySelector('input[name="password"]'), { target: { value: 'abcdefgh' } })
    expect(await findByRole('alert')).toHaveTextContent('Please try again')
    expect(queryByTestId('alert')).toBeNull()
    fireEvent.click(getByRole('button', { name: 'Retry' }))
    await waitFor(() => expect(handleButtonSignupClick).toHaveBeenCalled())
  })

  it('the terms have their label, an error under them and a link that opens apart', async () => {
    configTuple[0].configs = { ...configTuple[0].configs, terms_and_conditions: { value: 'true' }, terms_and_conditions_url: { value: 'https://site.test/terms' } }
    const { container, getByRole, findByText } = render()
    const link = getByRole('link', { name: 'Terms & Conditions' })
    expect(link).toHaveAttribute('target', '_blank')
    expect(link.closest('label')).toHaveTextContent('I accept the')
    fireEvent.submit(container.querySelector('form'))
    expect(await findByText('Accept the Terms & Conditions to create your account')).toBeInTheDocument()
  })

  it('business and driver are two discreet links at the end of the window', () => {
    const { getByRole, container } = render()
    ;['Sign up for business', 'Sign up for driver'].forEach((name) => {
      expect(container.querySelector('[data-auth-partners]')).toContainElement(getByRole('button', { name }))
    })
  })

  it('the code step: where it went, a Send again that waits, and a way back', () => {
    const { getByText, getByRole } = render({
      signUpTab: 'otpEmail',
      willVerifyOtpState: true,
      signupData: { email: 'ana@example.com' }
    })
    expect(getByText('Enter the code we sent to ana@example.com')).toBeInTheDocument()
    expect(getByText('Send again in 1:00')).toBeInTheDocument()
    expect(getByRole('button', { name: 'Cancel' })).toBeInTheDocument()
  })

  it('what the person typed in the sign in they came from is already here', () => {
    // the sign in is on screen while the window changes to this form
    const holder = renderHook(() => useAuthDraft())
    holder.result.current.save('email', 'ana@example.com')
    const handleChangeInput = vi.fn()
    render({ handleChangeInput })
    expect(handleChangeInput).toHaveBeenCalledWith({ email: { name: 'email', value: 'ana@example.com' } }, true)
    holder.unmount()
  })
})
