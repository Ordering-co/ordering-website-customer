import React from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent } from '@testing-library/react'
import { ApiProvider } from '~components/contexts/ApiContext'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { cssFor, themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { ResetPassword } from '../index'
import { whenLoaded } from '../../AddressList/__tests__/loadableNow'
import { calls, FakeXhr } from './fakeXhr'

// the classic design of the new-password page, refined, with the real form library and the real controllers of
// ordering-components over the real API client (only the browser's XMLHttpRequest is a stand-in). The hero and the sections
// of the theme are in resetPasswordTheme.test.jsx.

vi.unmock('~components/contexts/ApiContext')
vi.mock('@loadable/component', async () => ({ default: (await import('../../AddressList/__tests__/loadableNow')).loadableNow }))
beforeAll(() => whenLoaded())

const SETTINGS = { url: 'https://api.example.test', version: 'v400', project: 'demo', language: 'en', appId: 'web-app', appInternalName: 'website' }
const classic = themeWithValues((values) => {
  values.components.reset_password.base.template = 'classic'
  return values
})

const saved = { status: 200, body: { error: false, result: ['The password was changed'] } }
const badLink = { status: 200, body: { error: true, error_codes: ['ERROR_RESET_ERROR'], result: ['ERROR_RESET_ERROR'] } }

const Api = ({ children }) => <ApiProvider settings={SETTINGS}>{children}</ApiProvider>
const renderPage = (props = { code: 'abc', random: 'xyz' }) => renderWithProviders(<ResetPassword {...props} />, { wrapper: Api, theme: classic })
const type = (view, label, value) => fireEvent.change(view.getByLabelText(label), { target: { value } })

let realXhr
beforeEach(() => {
  realXhr = window.XMLHttpRequest
  window.XMLHttpRequest = FakeXhr
  FakeXhr.requests = []
  FakeXhr.routes = {}
})
afterEach(() => {
  window.XMLHttpRequest = realXhr
})

describe('classic: the form says what it asks and lets the password manager help', () => {
  it('the rule is in view from the start and is marked when it is met, live', () => {
    const view = renderPage()
    const rule = view.getByText('At least 8 characters').closest('li')
    expect(rule).not.toHaveAttribute('data-met')
    type(view, 'New password', 'abcdefg')
    expect(rule).not.toHaveAttribute('data-met')
    type(view, 'New password', 'abcdefgh')
    expect(rule).toHaveAttribute('data-met')
    expect(view.getByLabelText('New password')).toHaveAccessibleDescription(/At least 8 characters done/)
    // the classic one has no strength meter
    expect(view.container.querySelector('[data-level]')).toBeNull()
  })

  it('both fields are a new password for the manager, and the eye shows what is typed', () => {
    const view = renderPage()
    ;['New password', 'Confirm Password'].forEach((label) => {
      expect(view.getByLabelText(label)).toHaveAttribute('autocomplete', 'new-password')
    })
    const eye = view.getByRole('button', { name: 'Show password' })
    expect(eye).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(eye)
    expect(view.getByRole('button', { name: 'Hide password' })).toHaveAttribute('aria-pressed', 'true')
    ;['New password', 'Confirm Password'].forEach((label) => expect(view.getByLabelText(label)).toHaveAttribute('type', 'text'))
    fireEvent.click(view.getByRole('button', { name: 'Hide password' }))
    expect(view.getByLabelText('New password')).toHaveAttribute('type', 'password')
  })

  it('says the passwords match once they do', () => {
    const view = renderPage()
    type(view, 'New password', 'correct horse')
    type(view, 'Confirm Password', 'correct hors')
    expect(view.queryByText('Passwords match')).toBeNull()
    type(view, 'Confirm Password', 'correct horse')
    expect(view.getByText('Passwords match')).toBeInTheDocument()
  })

  it('asks nothing of the link before the password is sent (no check)', async () => {
    renderPage()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(FakeXhr.requests).toHaveLength(0)
  })

  it('the hero is narrower than the form side and, on a phone, a strip (no 40 % of the screen)', () => {
    const view = renderPage()
    const hero = view.getByRole('heading', { level: 1 }).parentElement.parentElement
    const css = cssFor(hero)
    expect(css).toMatch(/@media \(min-width:\s*992px\)\s*\{[^}]*width:\s*40%/)
    // no height of its own under 992px: it is as tall as its title and text
    expect(css.split('@media')[0]).not.toMatch(/height:/)
  })
})

describe('classic: what the API says, in the page and with a way out', () => {
  it('a saved password: confirmation in the form\'s place, one title, sign in on a button and no window', async () => {
    FakeXhr.routes['/users/reset'] = saved
    const view = renderPage()
    type(view, 'New password', 'correct horse')
    type(view, 'Confirm Password', 'correct horse')
    fireEvent.click(view.getByRole('button', { name: 'Change password' }))
    expect(await view.findByText('Password changed successfully')).toBeInTheDocument()
    expect(calls('/users/reset')).toHaveLength(1)
    expect(view.queryByLabelText('New password')).toBeNull()
    expect(view.queryByRole('dialog')).toBeNull()
    expect(view.container.querySelectorAll('h1')).toHaveLength(1)
    expect(view.getByRole('button', { name: 'Sign in' })).toBeInTheDocument()
  })

  it('an expired link: said where the form was, with Request a new link that sends the recovery, and no window', async () => {
    FakeXhr.routes['/users/reset'] = badLink
    FakeXhr.routes['/users/forgot'] = { status: 200, body: { error: false, result: 'sent' } }
    const view = renderPage()
    type(view, 'New password', 'correct horse')
    type(view, 'Confirm Password', 'correct horse')
    fireEvent.click(view.getByRole('button', { name: 'Change password' }))
    expect(await view.findByText('This link no longer works')).toBeInTheDocument()
    expect(view.getByText('This password reset link is invalid or expired. Request a new one.')).toBeInTheDocument()
    expect(view.queryByLabelText('New password')).toBeNull()
    expect(view.queryByRole('dialog')).toBeNull()
    fireEvent.change(view.getByRole('textbox', { name: 'Email' }), { target: { value: 'ana@example.com' } })
    fireEvent.click(view.getByRole('button', { name: 'Request a new link' }))
    expect(await view.findByText(/we sent a new link/)).toBeInTheDocument()
    expect(calls('/users/forgot')[0].body).toEqual({ email: 'ana@example.com' })
  })

  it('a request for a new link the API refuses says so under the button', async () => {
    FakeXhr.routes['/users/reset'] = badLink
    FakeXhr.routes['/users/forgot'] = { status: 200, body: { error: true, result: ['x'] } }
    const view = renderPage()
    type(view, 'New password', 'correct horse')
    type(view, 'Confirm Password', 'correct horse')
    fireEvent.click(view.getByRole('button', { name: 'Change password' }))
    await view.findByText('This link no longer works')
    fireEvent.change(view.getByRole('textbox', { name: 'Email' }), { target: { value: 'ana@example.com' } })
    fireEvent.click(view.getByRole('button', { name: 'Request a new link' }))
    expect(await view.findByText('Please try again')).toBeInTheDocument()
  })

  it('without the code and random of the link: the way to another link and the codes folded; typing them goes on', async () => {
    const view = renderPage({})
    expect(view.getByRole('button', { name: 'Request a new link' })).toBeInTheDocument()
    expect(view.queryByLabelText('Code')).toBeNull()
    fireEvent.click(view.getByRole('button', { name: 'I have the codes from the email' }))
    fireEvent.click(view.getByRole('button', { name: 'Submit codes' }))
    // the required fields speak for themselves
    expect(await view.findByText('The field code is required')).toBeInTheDocument()
    expect(view.getByText('The field random is required')).toBeInTheDocument()
  })
})
