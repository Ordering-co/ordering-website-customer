import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, waitFor, within } from '@testing-library/react'
import { renderWithProviders as renderWithTheme } from '../../../../../__tests__/helpers/testUtils'
import { baseResetPasswordUIProps } from '../../__tests__/helpers/authTestUtils'
import { componentVars } from '~ui/src/design-system/lib/componentVars'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'

import { ResetPassword } from '../index'

// the classic design (the default is the link check one, in its own tests)
const classic = themeWithValues((values) => {
  values.components.reset_password.base.template = 'classic'
  return values
})
const classicWith = (mutate) => themeWithValues((values) => {
  values.components.reset_password.base.template = 'classic'
  return mutate(values) ?? values
})
const renderWithProviders = (ui, options) => renderWithTheme(ui, { theme: classic, ...options })

const { resetPropsRef } = vi.hoisted(() => ({ resetPropsRef: { current: null } }))

vi.mock('react-hook-form', () => {
  const { createStableUseFormMock } = require('../../__tests__/helpers/authUiTestMocks.js')
  return createStableUseFormMock()
})
vi.mock('~components/components/ResetPassword', () => ({
  ResetPassword: ({ UIComponent, ...rest }) => (
    <UIComponent {...rest} {...resetPropsRef.current} />
  )
}))
vi.mock('~ui/src/components/LoginForm', () => ({
  LoginForm: () => <div data-testid='login-form-modal' />
}))

describe('ResetPassword UI', () => {
  it('renders reset password form when code and random exist', () => {
    resetPropsRef.current = { ...baseResetPasswordUIProps }
    const { getByText } = renderWithProviders(<ResetPassword code='abc' random='xyz' />)
    expect(getByText('Reset password')).toBeInTheDocument()
    expect(getByText('Change password')).toBeInTheDocument()
  })

  it('without a link: asks to open it, offers another one and keeps the codes folded', () => {
    resetPropsRef.current = {
      ...baseResetPasswordUIProps,
      code: null,
      random: null
    }
    const { getByText, getByRole, queryByLabelText, queryByRole } = renderWithProviders(<ResetPassword />)
    expect(getByText(/Open the link from your email/)).toBeInTheDocument()
    expect(getByRole('button', { name: 'Request a new link' })).toBeInTheDocument()
    const folded = getByRole('button', { name: 'I have the codes from the email' })
    expect(folded).toHaveAttribute('aria-expanded', 'false')
    expect(queryByLabelText('Code')).toBeNull()
    expect(queryByRole('button', { name: 'Submit codes' })).toBeNull()
    fireEvent.click(folded)
    expect(folded).toHaveAttribute('aria-expanded', 'true')
    expect(queryByLabelText('Code')).toBeInTheDocument()
    expect(queryByLabelText('Random')).toBeInTheDocument()
  })

  it('the codes of the email go to the page of the link (what the page does with them)', () => {
    const redirectResetPassword = vi.fn()
    resetPropsRef.current = {
      ...baseResetPasswordUIProps,
      code: null,
      random: null,
      resetPasswordData: { code: 'c1', random: 'r1' },
      redirectResetPassword
    }
    const { getByRole } = renderWithProviders(<ResetPassword />)
    fireEvent.click(getByRole('button', { name: 'I have the codes from the email' }))
    fireEvent.submit(getByRole('button', { name: 'Submit codes' }).closest('form'))
    expect(redirectResetPassword).toHaveBeenCalledWith({ code: 'c1', random: 'r1' })
  })

  it('with only the code in the address, only the random is asked', () => {
    resetPropsRef.current = { ...baseResetPasswordUIProps, code: 'abc', random: null }
    const { getByRole, queryByLabelText } = renderWithProviders(<ResetPassword />)
    fireEvent.click(getByRole('button', { name: 'I have the codes from the email' }))
    expect(queryByLabelText('Code')).toBeNull()
    expect(queryByLabelText('Random')).toBeInTheDocument()
  })

  it('one title: the hero says what the page is, its text does not repeat it', () => {
    resetPropsRef.current = { ...baseResetPasswordUIProps }
    const { container, queryByText } = renderWithProviders(<ResetPassword code='abc' random='xyz' />)
    expect(container.querySelectorAll('h1')).toHaveLength(1)
    expect(queryByText('Reset your password')).toBeNull()
  })

  it('submits password reset', () => {
    const handleResetPassword = vi.fn()
    resetPropsRef.current = {
      ...baseResetPasswordUIProps,
      handleResetPassword
    }
    const { container, getByText } = renderWithProviders(<ResetPassword code='abc' random='xyz' />)
    expect(getByText('Change password')).toBeInTheDocument()
    fireEvent.submit(container.querySelector('form'))
    expect(handleResetPassword).toHaveBeenCalled()
  })

  it('shows error alert when reset fails', async () => {
    resetPropsRef.current = {
      ...baseResetPasswordUIProps,
      formState: { loading: false, result: { error: true, result: ['Invalid code'] } }
    }
    const { getByTestId } = renderWithProviders(<ResetPassword code='abc' random='xyz' />)
    await waitFor(() => {
      expect(getByTestId('alert')).toHaveTextContent('Please try again')
      expect(getByTestId('alert')).not.toHaveTextContent('Invalid code')
    })
  })

  it('associates structured API validation with the password and keeps the submit enabled', () => {
    resetPropsRef.current = {
      ...baseResetPasswordUIProps,
      formState: { loading: false, result: { error: true, error_codes: ['password.min'], result: ['raw password validation'] } }
    }
    const { getByLabelText, getByRole, queryByTestId } = renderWithProviders(<ResetPassword code='abc' random='xyz' />)
    expect(getByLabelText('New password')).toHaveAccessibleDescription(/^Check this field and try again\./)
    expect(queryByTestId('alert')).toBeNull()
    expect(getByRole('button', { name: 'Change password' })).toBeEnabled()
  })

  it('a saved password takes the form\'s place and opens no window: sign in is one button away', () => {
    resetPropsRef.current = {
      ...baseResetPasswordUIProps,
      formState: { loading: false, result: { error: null, result: ['ok'] } }
    }
    const { getByText, getByRole, queryByRole, queryByLabelText, queryByTestId } = renderWithProviders(<ResetPassword code='abc' random='xyz' />)
    expect(getByText('Password changed successfully')).toBeInTheDocument()
    expect(queryByLabelText('New password')).toBeNull()
    expect(queryByRole('button', { name: 'Change password' })).toBeNull()
    expect(queryByRole('dialog')).toBeNull()
    expect(queryByTestId('alert')).toBeNull()
    expect(getByRole('button', { name: 'Sign in' })).toBeInTheDocument()
  })

  it('a link the API refuses takes the form\'s place, with the way to ask for another one and no window', () => {
    resetPropsRef.current = {
      ...baseResetPasswordUIProps,
      formState: { loading: false, result: { error: true, error_codes: ['ERROR_RESET_ERROR'], result: ['ERROR_RESET_ERROR'] } }
    }
    const { getByText, getByRole, queryByLabelText, queryByRole, queryByTestId, container } = renderWithProviders(<ResetPassword code='abc' random='xyz' />)
    expect(getByText('This link no longer works')).toBeInTheDocument()
    expect(getByText('This password reset link is invalid or expired. Request a new one.')).toBeInTheDocument()
    expect(queryByLabelText('New password')).toBeNull()
    expect(getByRole('button', { name: 'Request a new link' })).toBeInTheDocument()
    expect(getByRole('textbox', { name: 'Email' })).toBeInTheDocument()
    expect(queryByRole('dialog')).toBeNull()
    expect(queryByTestId('alert')).toBeNull()
    expect(container.querySelector('[data-doc-section="password-reset"]')).toHaveAttribute('data-doc-state', 'link-expired')
  })

  it('opens login modal on Sign in after a saved password: the base dialog, whose close closes it ', async () => {
    resetPropsRef.current = {
      ...baseResetPasswordUIProps,
      formState: { loading: false, result: { error: null, result: ['ok'] } }
    }
    const { findByRole, queryByRole, getByRole } = renderWithProviders(<ResetPassword code='abc' random='xyz' />)
    fireEvent.click(getByRole('button', { name: 'Sign in' }))
    const dialog = await findByRole('dialog')
    expect(dialog.getAttribute('data-slot')).toBe('dialog-content')
    expect(document.querySelector('#app-modals .popup-component')).toBeNull()
    expect(within(dialog).getByTestId('login-form-modal')).toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(queryByRole('dialog')).toBeNull())
  })
})

describe('ResetPassword — pieces of the design system ', () => {
  const submitOf = (container) => container.querySelector('button[type="submit"]')

  it('the new password fields and the submit are the base Input and Button', () => {
    resetPropsRef.current = { ...baseResetPasswordUIProps }
    const { getByLabelText, container } = renderWithProviders(<ResetPassword code='abc' random='xyz' />)
    ;['New password', 'Confirm Password'].forEach((name) => {
      expect(getByLabelText(name)).toHaveAttribute('data-slot', 'input')
      expect(getByLabelText(name)).toHaveAttribute('type', 'password')
    })
    expect(submitOf(container)).toHaveAttribute('data-slot', 'button')
    expect(submitOf(container)).toHaveAttribute('data-doc-control', 'password-reset-submit')
    expect(submitOf(container)).not.toBeDisabled()
  })

  it('the code and random fields and "Submit codes" are pieces too', () => {
    resetPropsRef.current = { ...baseResetPasswordUIProps, code: null, random: null }
    const { getByLabelText, getByRole } = renderWithProviders(<ResetPassword />)
    fireEvent.click(getByRole('button', { name: 'I have the codes from the email' }))
    expect(getByLabelText('Code')).toHaveAttribute('data-slot', 'input')
    expect(getByLabelText('Random')).toHaveAttribute('data-slot', 'input')
    const submit = getByRole('button', { name: 'Submit codes' })
    expect(submit).toBe(submit.closest('form').querySelector('button[type="submit"]'))
    expect(submit).toHaveAttribute('data-slot', 'button')
    expect(submit).not.toBeDisabled()
  })

  it('both submits take the slot the theme chose', () => {
    const theme = classicWith((values) => {
      values.components.auth_form.slots.submit = { component: 'button', size: 'md', appearance: 'outline', color: 'secondary', shape: null }
      return values
    })
    const chosen = componentVars(theme, 'button', { size: 'md', color: 'secondary', appearance: 'outline' })
    ;[{ code: 'abc', random: 'xyz' }, { code: null, random: null }].forEach((ids) => {
      resetPropsRef.current = { ...baseResetPasswordUIProps, ...ids }
      const { getByRole, unmount } = renderWithProviders(<ResetPassword />, { theme })
      if (!ids.code) fireEvent.click(getByRole('button', { name: 'I have the codes from the email' }))
      const style = getByRole('button', { name: ids.code ? 'Change password' : 'Submit codes' }).style
      expect(style.getPropertyValue('--ui-button-height')).toBe(chosen['--ui-button-height'])
      expect(style.getPropertyValue('--ui-button-background')).toBe(chosen['--ui-button-background'])
      expect(style.getPropertyValue('--ui-button-border')).toBe(chosen['--ui-button-border'])
      unmount()
    })
  })

  it('while it sends: busy, secondary (where the slot leaves its color open), keeps its name and shows no "Loading" text', () => {
    resetPropsRef.current = { ...baseResetPasswordUIProps, formState: { loading: true, result: null } }
    const theme = classicWith((values) => {
      values.components.auth_form.slots.submit = { ...values.components.auth_form.slots.submit, color: null }
      return values
    })
    const { container, getByRole, queryByText } = renderWithProviders(<ResetPassword />, { theme })
    const submit = getByRole('button', { name: 'Change password' })
    expect(submit).toBe(submitOf(container))
    expect(submit).toHaveAttribute('aria-busy', 'true')
    expect(submit.querySelector('[data-slot="button-spinner"]')).not.toBeNull()
    expect(queryByText('Loading')).toBeNull()
    const secondary = componentVars(theme, 'button', { size: 'lg', color: 'secondary', appearance: 'solid' })
    expect(submit.style.getPropertyValue('--ui-button-background')).toBe(secondary['--ui-button-background'])
  })

  it('while it sends it answers no click', () => {
    resetPropsRef.current = { ...baseResetPasswordUIProps, formState: { loading: true, result: null } }
    const { container } = renderWithProviders(<ResetPassword />)
    expect(submitOf(container)).toHaveAttribute('aria-disabled', 'true')
  })
})
