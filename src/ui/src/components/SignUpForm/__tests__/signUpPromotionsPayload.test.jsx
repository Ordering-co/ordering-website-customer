import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, waitFor } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'

import { SignUpForm } from '../index'

// Base UI forwards a pointer event to the checkbox's native input.
if (!window.PointerEvent) window.PointerEvent = class PointerEvent extends MouseEvent {}

// the opt-in of the sign up, through the REAL controller (SignupForm of the components
// submodule): what leaves toward the API (`ordering.users().save`) is checked, not a handler's arguments.

const { save, ordering, configTuple } = vi.hoisted(() => {
  const saveFn = vi.fn()
  return {
    save: saveFn,
    ordering: { users: () => ({ save: saveFn }), root: 'https://api.ordering.test' },
    configTuple: [{ configs: { terms_and_conditions: { value: 'false' } } }]
  }
})

vi.mock('react-hook-form', () => {
  const { createStableUseFormMock } = require('../../__tests__/helpers/authUiTestMocks.js')
  return createStableUseFormMock()
})
vi.mock('~components/contexts/ApiContext', () => ({
  useApi: () => [ordering]
}))
vi.mock('~components/contexts/ConfigContext', () => ({
  useConfig: () => configTuple
}))
vi.mock('~components/contexts/ValidationsFieldsContext', () => ({
  useValidationFields: () => [{
    loading: false,
    fields: {
      checkout: {
        email: { id: 1, code: 'email', name: 'Email', type: 'email', enabled: true, required: true }
      }
    }
  }]
}))
vi.mock('~components/contexts/WebsocketContext', () => ({
  useWebsocket: () => ({ getId: () => 'socket-1' })
}))
vi.mock('~components/contexts/ReferralContext', () => ({
  useReferral: () => [{}, { getReferralCode: async () => null, consumeReferralCode: async () => {} }]
}))

const LABEL = 'Receive newsletters and exclusive promotions'
const channels = (accepted) => ({
  email: { newsletter: accepted, promotions: accepted },
  notification: { newsletter: accepted, promotions: accepted },
  sms: { newsletter: accepted, promotions: accepted }
})

const renderSignup = (options) => renderWithProviders(<SignUpForm />, options)

// types an email and a password, then sends the form
const fillAndSubmit = async ({ container, getByText }) => {
  fireEvent.change(container.querySelector('input[name="email"]'), { target: { name: 'email', value: 'new@test.com' } })
  fireEvent.change(container.querySelector('input[name="password"]'), { target: { name: 'password', value: 'secret123' } })
  fireEvent.click(getByText('Create an account'))
  await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
  return save.mock.calls[0][0]
}

describe('SignUpForm opt-in payload with the real controller', () => {
  beforeEach(() => {
    save.mockReset()
    save.mockResolvedValue({ content: { error: false, result: { id: 9, session: { access_token: 'tok' } } } })
  })

  it('the box is checked when the form opens', () => {
    const view = renderSignup()
    expect(view.getByRole('checkbox', { name: LABEL })).toBeChecked()
  })

  it('untouched: the three channels leave in true and the typed data is kept', async () => {
    const view = renderSignup()
    const payload = await fillAndSubmit(view)
    expect(payload).toEqual({ email: 'new@test.com', password: 'secret123', settings: channels(true) })
  })

  it('unchecked by the guest: the three channels leave in false, email included', async () => {
    const view = renderSignup()
    fireEvent.click(view.getByRole('checkbox', { name: LABEL }))
    expect(view.getByRole('checkbox', { name: LABEL })).not.toBeChecked()
    const payload = await fillAndSubmit(view)
    expect(payload.settings).toEqual(channels(false))
    expect(payload).toMatchObject({ email: 'new@test.com', password: 'secret123' })
  })

  it('unchecked and checked again: true', async () => {
    const view = renderSignup()
    const box = view.getByRole('checkbox', { name: LABEL })
    fireEvent.click(box)
    fireEvent.click(box)
    expect(box).toBeChecked()
    const payload = await fillAndSubmit(view)
    expect(payload.settings).toEqual(channels(true))
  })

  it('the theme hides the box: no settings leave', async () => {
    const theme = themeWithValues((values) => {
      values.visibility['signup.promotions_optin'] = false
      return values
    })
    const view = renderSignup({ theme })
    expect(view.queryByRole('checkbox', { name: LABEL })).toBeNull()
    const payload = await fillAndSubmit(view)
    expect(payload).toEqual({ email: 'new@test.com', password: 'secret123' })
    expect(payload).not.toHaveProperty('settings')
  })
})
