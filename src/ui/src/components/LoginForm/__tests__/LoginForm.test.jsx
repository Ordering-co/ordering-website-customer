import React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, renderHook, waitFor } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { baseLoginUIProps } from '../../__tests__/helpers/authTestUtils'

import { LoginForm } from '../index'
import { useAuthDraft } from '../authDraft'

// Base UI forwards a pointer event to the radio's native input.
if (!window.PointerEvent) window.PointerEvent = class PointerEvent extends MouseEvent {}

const { loginUIPropsRef, configTuple, optimizationTuple } = vi.hoisted(() => {
  const configs = {
    google_login_client_id: { value: 'google-id' }
  }
  const optimizationConfigs = {
    google_login_enabled: { value: '0' },
    facebook_login_enabled: { value: '0' },
    apple_login_enabled: { value: '0' }
  }
  return {
    loginUIPropsRef: { current: null },
    configTuple: [{ configs }],
    optimizationTuple: [{ loading: false, result: { configs: optimizationConfigs } }]
  }
})

vi.mock('react-hook-form', () => {
  const { createStableUseFormMock } = require('../../__tests__/helpers/authUiTestMocks.js')
  return createStableUseFormMock()
})
// the loader reports its size and height, so what each screen asks for can be read (the global mock does not)
vi.mock('~ui/src/components/SpinnerLoader', () => ({
  SpinnerLoader: ({ size, style }) => <div data-testid='spinner' data-size={size} data-height={style?.height}>loading</div>
}))
vi.mock('~components/components/LoginForm', () => ({
  LoginForm: ({ UIComponent, ...rest }) => (
    <UIComponent {...rest} {...loginUIPropsRef.current} />
  )
}))
vi.mock('~components/contexts/ConfigContext', () => ({
  useConfig: () => configTuple
}))
vi.mock('~components/contexts/OptimizationLoadContext', () => ({
  useOptimizationLoad: () => optimizationTuple
}))
vi.mock('~ui/src/components/FacebookLogin', () => ({
  FacebookLoginButton: () => <button type='button'>fb</button>
}))
vi.mock('~ui/src/components/GoogleLogin', () => ({
  GoogleLoginButton: () => <button type='button'>google</button>
}))
vi.mock('~ui/src/components/AppleLogin', () => ({
  AppleLogin: () => <button type='button'>apple</button>
}))
vi.mock('~ui/src/components/SmsLogin', () => ({
  SmsLoginButton: () => <button type='button'>sms</button>
}))

const setSocialLoginConfigs = ({ facebookFlag, googleFlag }) => {
  const configs = {
    google_login_client_id: { value: 'google-id' },
    google_login_auth_domain: { value: 'google.example.com' },
    google_login_api_key: { value: 'google-api-key' },
    facebook_id: { value: '1234567890' },
    apple_login_enabled: { value: '0', enabled: true }
  }
  const optimizationConfigs = {
    apple_login_enabled: { value: '0', enabled: true }
  }

  if (facebookFlag !== undefined) {
    configs.facebook_login_enabled = facebookFlag
    optimizationConfigs.facebook_login_enabled = facebookFlag
  }
  if (googleFlag !== undefined) {
    configs.google_login_enabled = googleFlag
    optimizationConfigs.google_login_enabled = googleFlag
  }

  configTuple[0].configs = configs
  optimizationTuple[0].result.configs = optimizationConfigs
}

describe('LoginForm', () => {
  afterEach(() => {
    delete window.__FIRST_LOAD__
    delete window.__CONFIG__
    setSocialLoginConfigs({
      facebookFlag: { value: '0' },
      googleFlag: { value: '0' }
    })
  })

  it('renders email login fields', () => {
    loginUIPropsRef.current = { ...baseLoginUIProps, loginTab: 'email', useLoginByEmail: true, isCustomerMode: false }
    const { getByLabelText, getAllByText, queryByRole } = renderWithProviders(<LoginForm useLoginByEmail />)
    expect(getAllByText('Sign in').length).toBeGreaterThan(0)
    // the label is over the field and tied to it; what the browser fills in is named
    expect(getByLabelText('Email')).toHaveAttribute('autocomplete', 'username')
    expect(getByLabelText('Password')).toHaveAttribute('autocomplete', 'current-password')
    // one method: no segmented control
    expect(queryByRole('radiogroup')).toBeNull()
  })

  it('offers Email and Phone as one segmented control when the site has both, never a row of tabs', () => {
    const handleChangeTab = vi.fn()
    loginUIPropsRef.current = {
      ...baseLoginUIProps,
      loginTab: 'email',
      useLoginByEmail: true,
      useLoginByCellphone: true,
      useLoginOtpEmail: true,
      useLoginOtpCellphone: true,
      handleChangeTab
    }
    const { getByRole, getAllByRole } = renderWithProviders(<LoginForm />)
    expect(getAllByRole('radio')).toHaveLength(2)
    expect(getByRole('radio', { name: 'Email', checked: true })).toBeInTheDocument()
    fireEvent.click(getByRole('radio', { name: 'Phone', checked: false }))
    expect(handleChangeTab).toHaveBeenCalledWith('cellphone')
  })

  it('the code instead of the password is a link inside the method, and so is the way back', () => {
    const handleChangeTab = vi.fn()
    const setOtpType = vi.fn()
    loginUIPropsRef.current = {
      ...baseLoginUIProps,
      loginTab: 'email',
      useLoginByEmail: true,
      useLoginOtpEmail: true,
      handleChangeTab,
      setOtpType
    }
    const first = renderWithProviders(<LoginForm />)
    fireEvent.click(first.getByRole('button', { name: 'Use a code instead' }))
    expect(handleChangeTab).toHaveBeenCalledWith('otp')
    expect(setOtpType).toHaveBeenCalledWith('email')
    first.unmount()

    loginUIPropsRef.current = { ...loginUIPropsRef.current, loginTab: 'otp', otpType: 'email' }
    const second = renderWithProviders(<LoginForm />)
    // a code asks only for the email: no password field, a link back to it
    expect(second.queryByLabelText('Password')).toBeNull()
    expect(second.getByText('Get verify code')).toBeInTheDocument()
    fireEvent.click(second.getByRole('button', { name: 'Sign in with password' }))
    expect(handleChangeTab).toHaveBeenLastCalledWith('email')
  })

  it('renders cellphone login tab', () => {
    loginUIPropsRef.current = {
      ...baseLoginUIProps,
      loginTab: 'cellphone',
      useLoginByEmail: true,
      useLoginByCellphone: true,
      isCustomerMode: false
    }
    const { getByRole, getByTestId } = renderWithProviders(
      <LoginForm useLoginByEmail useLoginByCellphone />
    )
    expect(getByRole('radio', { name: 'Phone', checked: true })).toBeInTheDocument()
    expect(getByTestId('phone-input')).toBeInTheDocument()
  })

  it('shows project field when useRootPoint is enabled', () => {
    loginUIPropsRef.current = { ...baseLoginUIProps, useRootPoint: true, isCustomerMode: false }
    const { getByLabelText } = renderWithProviders(
      <LoginForm useLoginByEmail useRootPoint />
    )
    expect(getByLabelText('Project')).toBeInTheDocument()
  })

  it('tells the error of the server inside the window, over the button, in the theme\'s words', async () => {
    loginUIPropsRef.current = {
      ...baseLoginUIProps,
      isCustomerMode: false,
      formState: { loading: false, result: { error: true, result: ['Invalid credentials'] } }
    }
    const { getByRole, queryByTestId } = renderWithProviders(<LoginForm useLoginByEmail />)
    await waitFor(() => {
      expect(getByRole('alert')).toHaveTextContent('Please try again')
      expect(getByRole('alert')).not.toHaveTextContent('Invalid credentials')
    })
    // never a second dialog; a Retry that repeats the sign in
    expect(queryByTestId('alert')).toBeNull()
    fireEvent.click(getByRole('button', { name: 'Retry' }))
    expect(loginUIPropsRef.current.handleButtonLoginClick).toHaveBeenCalled()
  })

  it('shows OTP verification UI after requesting verify code on otp tab', () => {
    loginUIPropsRef.current = {
      ...baseLoginUIProps,
      loginTab: 'otp',
      otpType: 'email',
      useLoginByEmail: true,
      useLoginOtpEmail: true,
      isCustomerMode: false
    }
    const { getByText, getByRole, getByLabelText } = renderWithProviders(
      <LoginForm useLoginByEmail useLoginOtpEmail />
    )
    fireEvent.click(getByText('Get verify code'))
    // the code is typed again from the first box; the browser can fill it in
    expect(getByLabelText('Verification Code 1/6')).toHaveAttribute('autocomplete', 'one-time-code')
    // the base InputCode: six boxes on the otp tab, the first one focused
    const group = getByRole('group', { name: 'Verification Code' })
    expect(group).toHaveAttribute('data-slot', 'input-code')
    expect(group.querySelectorAll('input')).toHaveLength(6)
    expect(getByLabelText('Verification Code 1/6')).toHaveFocus()
    fireEvent.paste(getByLabelText('Verification Code 1/6'), { clipboardData: { getData: () => '123456' } })
    expect(loginUIPropsRef.current.setOtpState).toHaveBeenLastCalledWith('123456')
  })

  it('shows spinner when verify phone is loading', () => {
    loginUIPropsRef.current = {
      ...baseLoginUIProps,
      loginTab: 'cellphone',
      useLoginByCellphone: true,
      isCustomerMode: false,
      verifyPhoneState: { loading: true }
    }
    const { getByTestId } = renderWithProviders(<LoginForm useLoginByCellphone />)
    expect(getByTestId('spinner')).toBeInTheDocument()
    // a spinner inside the form: the md ring, no height of its own
    expect(getByTestId('spinner')).toHaveAttribute('data-size', 'md')
    expect(getByTestId('spinner')).not.toHaveAttribute('data-height')
  })

  it('toggles password visibility and renders auth links', () => {
    loginUIPropsRef.current = {
      ...baseLoginUIProps,
      loginTab: 'email',
      useLoginByEmail: true,
      isCustomerMode: false,
      elementLinkToSignup: <a href='/signup'>Sign up</a>,
      elementLinkToForgotPassword: <a href='/forgot'>Forgot password</a>
    }
    const { getByLabelText, getByText } = renderWithProviders(
      <LoginForm useLoginByEmail />
    )
    fireEvent.click(getByLabelText('Show password'))
    expect(getByLabelText('Password')).toHaveAttribute('type', 'text')
    expect(getByText('Forgot password')).toBeInTheDocument()
    expect(getByText('Sign up')).toBeInTheDocument()
    // the site's name, never the vendor's ("My Site" without one)
    expect(getByText('New to My Site?')).toBeInTheDocument()
  })

  it('submits login form', () => {
    const handleButtonLoginClick = vi.fn()
    loginUIPropsRef.current = {
      ...baseLoginUIProps,
      loginTab: 'email',
      useLoginByEmail: true,
      isCustomerMode: false,
      handleButtonLoginClick
    }
    const { getAllByText } = renderWithProviders(<LoginForm useLoginByEmail />)
    fireEvent.click(getAllByText('Sign in').pop())
    expect(handleButtonLoginClick).toHaveBeenCalled()
  })

  it('renders social login buttons when worker-injected optimization enables them', () => {
    window.__CONFIG__ = { project: 'buzzgrabit' }
    window.__FIRST_LOAD__ = { result: { configs: {} } }
    optimizationTuple[0].result.configs = {
      google_login_enabled: { value: '1' },
      facebook_login_enabled: { value: '1' },
      apple_login_enabled: { value: '1' }
    }
    configTuple[0].configs = {
      google_login_client_id: { value: 'g-id' },
      google_login_auth_domain: { value: 'domain' },
      google_login_api_key: { value: 'api-key' },
      facebook_id: { value: '1234567890' },
      facebook_login_enabled: { value: '1' },
      apple_login_client_id: { value: 'apple-id' }
    }
    loginUIPropsRef.current = {
      ...baseLoginUIProps,
      loginTab: 'email',
      useLoginByEmail: true,
      isCustomerMode: false
    }
    const { getByText } = renderWithProviders(<LoginForm useLoginByEmail />)
    expect(getByText('google')).toBeInTheDocument()
    expect(getByText('fb')).toBeInTheDocument()
    expect(getByText('apple')).toBeInTheDocument()
  })

  describe('the social buttons read the configs, the optimized load is only an early value', () => {
    const socialConfigs = {
      google_login_client_id: { value: 'g-id' },
      google_login_auth_domain: { value: 'domain' },
      google_login_api_key: { value: 'api-key' },
      facebook_id: { value: '1234567890' },
      apple_login_client_id: { value: 'apple-id' }
    }
    const enabled = { google_login_enabled: { value: '1' }, facebook_login_enabled: { value: '1' }, apple_login_enabled: { value: '1' } }
    const renderLogin = () => {
      loginUIPropsRef.current = { ...baseLoginUIProps, loginTab: 'email', useLoginByEmail: true, isCustomerMode: false }
      return renderWithProviders(<LoginForm useLoginByEmail />)
    }

    it('with the optimized load off (no result), the buttons the configs enable show', () => {
      const result = optimizationTuple[0].result
      optimizationTuple[0].result = null
      try {
        configTuple[0].configs = { ...socialConfigs, ...enabled }
        const { getByText } = renderLogin()
        expect(getByText('google')).toBeInTheDocument()
        expect(getByText('fb')).toBeInTheDocument()
        expect(getByText('apple')).toBeInTheDocument()
      } finally {
        optimizationTuple[0].result = result
      }
    })

    it('with the optimized load off, the buttons the configs disable stay out', () => {
      const result = optimizationTuple[0].result
      optimizationTuple[0].result = null
      try {
        configTuple[0].configs = {
          ...socialConfigs,
          google_login_enabled: { value: '0' },
          facebook_login_enabled: { value: '0' },
          apple_login_enabled: { value: '0' }
        }
        const { queryByText } = renderLogin()
        expect(queryByText('google')).not.toBeInTheDocument()
        expect(queryByText('fb')).not.toBeInTheDocument()
        expect(queryByText('apple')).not.toBeInTheDocument()
      } finally {
        optimizationTuple[0].result = result
      }
    })

    it('the optimized load is the early value while the configs do not have the setting yet', () => {
      optimizationTuple[0].result.configs = enabled
      configTuple[0].configs = socialConfigs
      const { getByText } = renderLogin()
      expect(getByText('google')).toBeInTheDocument()
      expect(getByText('fb')).toBeInTheDocument()
      expect(getByText('apple')).toBeInTheDocument()
    })

    it('the configs win over the optimized load once they have the setting', () => {
      optimizationTuple[0].result.configs = enabled
      configTuple[0].configs = {
        ...socialConfigs,
        google_login_enabled: { value: '0' },
        facebook_login_enabled: { value: '0' },
        apple_login_enabled: { value: '0' }
      }
      const { queryByText } = renderLogin()
      expect(queryByText('google')).not.toBeInTheDocument()
      expect(queryByText('fb')).not.toBeInTheDocument()
      expect(queryByText('apple')).not.toBeInTheDocument()
    })

    it('Facebook keeps needing a valid app id ', () => {
      optimizationTuple[0].result.configs = enabled
      configTuple[0].configs = { ...socialConfigs, ...enabled, facebook_id: { value: 'Add your Facebook ID' } }
      const { queryByText, getByText } = renderLogin()
      expect(queryByText('fb')).not.toBeInTheDocument()
      expect(getByText('google')).toBeInTheDocument()
    })
  })

  it('does not render Facebook login when optimize-load disables it', () => {
    optimizationTuple[0].result.configs = {
      google_login_enabled: { value: '0' },
      facebook_login_enabled: { value: '0' },
      apple_login_enabled: { value: '0' }
    }
    configTuple[0].configs = {
      facebook_id: { value: 'fb-id' },
      facebook_login_enabled: { value: '1' }
    }
    loginUIPropsRef.current = {
      ...baseLoginUIProps,
      loginTab: 'email',
      useLoginByEmail: true,
      isCustomerMode: false
    }
    const { queryByText } = renderWithProviders(<LoginForm useLoginByEmail />)
    expect(queryByText('fb')).not.toBeInTheDocument()
  })

  it.each([
    ['1', true],
    ['0', false]
  ])("falls back to config Facebook flag %s when optimize-load omits it", (facebookValue, showFacebook) => {
    setSocialLoginConfigs({ googleFlag: { value: '0' } })
    configTuple[0].configs.facebook_login_enabled = { value: facebookValue }
    loginUIPropsRef.current = {
      ...baseLoginUIProps,
      loginTab: 'email',
      useLoginByEmail: true,
      isCustomerMode: false
    }

    const { queryByText } = renderWithProviders(<LoginForm useLoginByEmail />)

    expect(Boolean(queryByText('fb'))).toBe(showFacebook)
    expect(queryByText('google')).not.toBeInTheDocument()
  })

  it.each([
    ['0', '0', false, false],
    ['0', '1', false, true],
    ['1', '0', true, false],
    ['1', '1', true, true]
  ])("gates Facebook and Google independently for flags %s/%s", (facebookValue, googleValue, showFacebook, showGoogle) => {
    setSocialLoginConfigs({
      facebookFlag: { value: facebookValue },
      googleFlag: { value: googleValue }
    })
    loginUIPropsRef.current = {
      ...baseLoginUIProps,
      loginTab: 'email',
      useLoginByEmail: true,
      isCustomerMode: false
    }

    const { queryByText } = renderWithProviders(<LoginForm useLoginByEmail />)

    expect(Boolean(queryByText('fb'))).toBe(showFacebook)
    expect(Boolean(queryByText('google'))).toBe(showGoogle)
    expect(queryByText('apple')).not.toBeInTheDocument()
  })

  it.each([
    ['1234567890', true],
    ['', false],
    ['0', false],
    ['Add your Facebook ID', false]
  ])('shows Facebook login only for a valid numeric facebook_id (%s) [implementation notes]', (facebookId, showFacebook) => {
    setSocialLoginConfigs({ facebookFlag: { value: '1' } })
    configTuple[0].configs.facebook_id = { value: facebookId }
    loginUIPropsRef.current = {
      ...baseLoginUIProps,
      loginTab: 'email',
      useLoginByEmail: true,
      isCustomerMode: false
    }

    const { queryByText } = renderWithProviders(<LoginForm useLoginByEmail />)

    expect(Boolean(queryByText('fb'))).toBe(showFacebook)
  })

  it.each([
    ['reduced zero', { value: '0' }],
    ['dictionary zero', { value: '0', enabled: true }],
    ['missing flags', undefined]
  ])("keeps Facebook and Google disabled for %s", (_label, flag) => {
    setSocialLoginConfigs({ facebookFlag: flag, googleFlag: flag })
    loginUIPropsRef.current = {
      ...baseLoginUIProps,
      loginTab: 'email',
      useLoginByEmail: true,
      isCustomerMode: false
    }

    const { queryByText } = renderWithProviders(<LoginForm useLoginByEmail />)

    expect(queryByText('fb')).not.toBeInTheDocument()
    expect(queryByText('google')).not.toBeInTheDocument()
    expect(queryByText('apple')).not.toBeInTheDocument()
  })

  it("removes Facebook and Google after their flags change from on to off", () => {
    setSocialLoginConfigs({
      facebookFlag: { value: '1' },
      googleFlag: { value: '1' }
    })
    loginUIPropsRef.current = {
      ...baseLoginUIProps,
      loginTab: 'email',
      useLoginByEmail: true,
      isCustomerMode: false
    }
    const view = renderWithProviders(<LoginForm useLoginByEmail />)
    expect(view.getByText('fb')).toBeInTheDocument()
    expect(view.getByText('google')).toBeInTheDocument()

    setSocialLoginConfigs({
      facebookFlag: { value: '0', enabled: true },
      googleFlag: { value: '0', enabled: true }
    })
    view.rerender(<LoginForm useLoginByEmail />)

    expect(view.queryByText('fb')).not.toBeInTheDocument()
    expect(view.queryByText('google')).not.toBeInTheDocument()
  })

  it('changes email input on login form', () => {
    const handleChangeInput = vi.fn()
    loginUIPropsRef.current = {
      ...baseLoginUIProps,
      loginTab: 'email',
      useLoginByEmail: true,
      isCustomerMode: false,
      handleChangeInput
    }
    const { getByLabelText } = renderWithProviders(<LoginForm useLoginByEmail />)
    fireEvent.change(getByLabelText('Email'), { target: { value: 'user@test.com' } })
    expect(handleChangeInput).toHaveBeenCalled()
  })
})

describe('LoginForm — A refined ', () => {
  const codeStep = () => {
    loginUIPropsRef.current = {
      ...baseLoginUIProps,
      loginTab: 'otp',
      otpType: 'email',
      useLoginByEmail: true,
      useLoginOtpEmail: true,
      isCustomerMode: false,
      credentials: { email: 'ana@example.com' }
    }
    const view = renderWithProviders(<LoginForm useLoginByEmail useLoginOtpEmail />)
    fireEvent.click(view.getByText('Get verify code'))
    return view
  }

  it('the code step says where it went, never "OTP", and Send again waits before it can be pressed', () => {
    const { getByText, container } = codeStep()
    expect(getByText('Enter the code we sent to ana@example.com')).toBeInTheDocument()
    // (the styles are the mock's here: the resend's disabled state is in loginFormLinks)
    expect(getByText('Send again in 1:00')).toBeInTheDocument()
    expect(container).not.toHaveTextContent(/otp/i)
    // no "Send again?" with a question mark
    expect(container).not.toHaveTextContent('Send again?')
  })

  it('the email typed in the form they came from is already here', () => {
    const holder = renderHook(() => useAuthDraft())
    holder.result.current.save('email', 'ana@example.com')
    const handleChangeInput = vi.fn()
    loginUIPropsRef.current = { ...baseLoginUIProps, loginTab: 'email', useLoginByEmail: true, isCustomerMode: false, handleChangeInput }
    renderWithProviders(<LoginForm useLoginByEmail />)
    expect(handleChangeInput).toHaveBeenCalledWith({ target: { name: 'email', value: 'ana@example.com' } })
    holder.unmount()
  })

  it('what the person types is kept for the next form, and forgotten once the window closes', () => {
    vi.useFakeTimers()
    const holder = renderHook(() => useAuthDraft())
    holder.result.current.save('phone', '+12125550148')
    holder.unmount()
    // another form mounts in the same commit: the draft is still there
    const next = renderHook(() => useAuthDraft())
    vi.runAllTimers()
    expect(next.result.current.saved.phone).toBe('+12125550148')
    // the last one leaves: it is forgotten
    next.unmount()
    vi.runAllTimers()
    const later = renderHook(() => useAuthDraft())
    expect(later.result.current.saved.phone).toBe('')
    later.unmount()
    vi.useRealTimers()
  })

  it('a form that loads late (a lazy chunk) still finds what was typed in the one before', () => {
    vi.useFakeTimers()
    const holder = renderHook(() => useAuthDraft())
    holder.result.current.save('email', 'ana@example.com')
    holder.unmount()
    vi.advanceTimersByTime(1000)
    const next = renderHook(() => useAuthDraft())
    expect(next.result.current.saved.email).toBe('ana@example.com')
    next.unmount()
    vi.runAllTimers()
    vi.useRealTimers()
  })
})
