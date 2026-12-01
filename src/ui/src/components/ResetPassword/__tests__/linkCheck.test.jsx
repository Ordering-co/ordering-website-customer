import React from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, waitFor } from '@testing-library/react'
import { ApiProvider } from '~components/contexts/ApiContext'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { ResetPassword } from '../index'
import { whenLoaded } from '../../AddressList/__tests__/loadableNow'
import { calls, FakeXhr } from './fakeXhr'

// the new-password page of "We check the link first" (`link_check`, the schema's default). The API provider is
// the submodule's real one, its Ordering client and the real controllers of ordering-components (reset, forgot password) run
// on it, and only the browser's XMLHttpRequest is a stand-in: what these tests read is the request the page really sends
// and what it does with each answer.

vi.unmock('~components/contexts/ApiContext')
vi.mock('@loadable/component', async () => ({ default: (await import('../../AddressList/__tests__/loadableNow')).loadableNow }))
beforeAll(() => whenLoaded())

const SETTINGS = { url: 'https://api.example.test', version: 'v400', project: 'demo', language: 'en', appId: 'web-app', appInternalName: 'website' }

const valid = { status: 200, body: { error: false, result: { status: 'valid', email: 'ana@example.com' } } }
const expired = { status: 200, body: { error: false, result: { status: 'expired', email: null } } }
const invalid = { status: 200, body: { error: false, result: { status: 'invalid', email: null } } }
// (the API's answer to a saved password is a list, as the page has always read it)
const saved = { status: 200, body: { error: false, result: ['The password was changed'] } }
const badLink = { status: 200, body: { error: true, error_codes: ['ERROR_RESET_ERROR'], result: ['ERROR_RESET_ERROR'] } }
const sentNewLink = { status: 200, body: { error: false, result: 'sent' } }

const Api = ({ children }) => <ApiProvider settings={SETTINGS}>{children}</ApiProvider>

const renderPage = (props = { code: 'abc', random: 'xyz' }, options = {}) => renderWithProviders(
  <ResetPassword {...props} />,
  { wrapper: Api, ...options }
)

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
  vi.useRealTimers()
})

describe('the link is checked when the page opens', () => {
  it('asks the API once, with the code and the random of the link (the real client and its headers)', async () => {
    FakeXhr.routes['/users/reset/check'] = valid
    const view = renderPage()
    await view.findByText(/Link verified for/)
    expect(calls('/users/reset/check')).toHaveLength(1)
    const [request] = calls('/users/reset/check')
    expect(request.method).toBe('POST')
    expect(request.body).toEqual({ code: 'abc', random: 'xyz' })
    expect(request.headers['X-APP-X']).toBe('web-app')
    expect(request.headers['X-INTERNAL-PRODUCT-X']).toBe('website')
    expect(request.headers['Content-Type']).toBe('application/json')
  })

  it('a valid link: the form with the account it is for, its rule in view and a password manager that can propose', async () => {
    FakeXhr.routes['/users/reset/check'] = valid
    const view = renderPage()
    const verified = await view.findByText(/Link verified for/)
    expect(verified).toHaveTextContent('Link verified for ana@example.com')
    expect(view.getByRole('heading', { level: 1 })).toHaveTextContent('Choose a new password')
    ;['New password', 'Confirm Password'].forEach((label) => {
      expect(view.getByLabelText(label)).toHaveAttribute('autocomplete', 'new-password')
      expect(view.getByLabelText(label)).toHaveAttribute('type', 'password')
    })
    // the email goes in the form for the password manager, not on the screen
    expect(view.container.querySelector('input[autocomplete="username"]')).toHaveValue('ana@example.com')
    expect(view.getByText('At least 8 characters')).toBeInTheDocument()
    expect(view.getByRole('button', { name: 'Save password' })).toBeEnabled()
  })

  it('an expired link says so before anything is typed and lets the customer ask for another one right there', async () => {
    FakeXhr.routes['/users/reset/check'] = expired
    FakeXhr.routes['/users/forgot'] = sentNewLink
    const view = renderPage()
    expect(await view.findByText('This link has expired')).toBeInTheDocument()
    expect(view.getByRole('heading', { level: 1 })).toHaveTextContent('This link has expired')
    expect(view.queryByLabelText('New password')).toBeNull()
    expect(view.queryByRole('button', { name: 'Save password' })).toBeNull()
    fireEvent.change(view.getByRole('textbox', { name: 'Email' }), { target: { value: 'Ana@Example.com' } })
    fireEvent.click(view.getByRole('button', { name: 'Request a new link' }))
    await view.findByText(/we sent a new link/)
    // the recovery of ordering-components: the same request the "forgot password" window makes
    expect(calls('/users/forgot')).toHaveLength(1)
    expect(calls('/users/forgot')[0].body).toEqual({ email: 'ana@example.com' })
    expect(view.getByRole('button', { name: 'Link Sent' })).toBeDisabled()
    // nothing was sent to change a password
    expect(calls('/users/reset')).toHaveLength(0)
  })

  it('asking for a link with something that is not an email says so and sends nothing', async () => {
    FakeXhr.routes['/users/reset/check'] = expired
    const view = renderPage()
    await view.findByText('This link has expired')
    fireEvent.change(view.getByRole('textbox', { name: 'Email' }), { target: { value: 'ana' } })
    fireEvent.click(view.getByRole('button', { name: 'Request a new link' }))
    expect(await view.findByText('Invalid email address')).toBeInTheDocument()
    expect(calls('/users/forgot')).toHaveLength(0)
  })

  it('an invalid link says it does not work, and also offers another one', async () => {
    FakeXhr.routes['/users/reset/check'] = invalid
    const view = renderPage()
    expect(await view.findByText('This link no longer works')).toBeInTheDocument()
    expect(view.getByText(/incomplete or no longer valid/)).toBeInTheDocument()
    expect(view.getByRole('button', { name: 'Request a new link' })).toBeInTheDocument()
    expect(view.queryByLabelText('New password')).toBeNull()
  })

  it('while the API has not answered it says it is checking and shows no form: an expired link never looks like one', async () => {
    FakeXhr.routes['/users/reset/check'] = 'hang'
    const view = renderPage()
    expect(await view.findByText('Checking your link…')).toBeInTheDocument()
    expect(view.getByRole('heading', { level: 1 })).toHaveTextContent('Choose a new password')
    expect(view.queryByLabelText('New password')).toBeNull()
    expect(view.queryByRole('button', { name: 'Save password' })).toBeNull()
  })
})

// Where the check gives no answer the page works as it always did: the form, and the API tells at submit if the link was bad
describe('without an answer from the check the page is the classic flow, with no error on screen', () => {
  const fillAndSave = async (view) => {
    type(view, 'New password', 'correct horse')
    type(view, 'Confirm Password', 'correct horse')
    fireEvent.click(view.getByRole('button', { name: 'Save password' }))
  }

  it.each([
    ['a 404 (the API has no check yet)', undefined],
    ['a 429 (too many requests)', { status: 429, body: { error: true, result: ['Too many requests'] } }],
    ['a server error', { status: 500, body: { error: true, result: ['x'] } }],
    ['no network', 'network'],
    ['an answer it cannot use', { status: 200, body: { error: false, result: { status: 'maybe' } } }]
  ])('%s', async (_name, route) => {
    if (route) FakeXhr.routes['/users/reset/check'] = route
    FakeXhr.routes['/users/reset'] = badLink
    const view = renderPage()
    await waitFor(() => expect(calls('/users/reset/check')).toHaveLength(1))
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)) })
    // no error, no status, no dialog: the form
    expect(view.queryByRole('alert')).toBeNull()
    expect(view.queryByText('Checking your link…')).toBeNull()
    expect(view.queryByText(/Link verified/)).toBeNull()
    expect(view.queryByRole('dialog')).toBeNull()
    expect(view.getByLabelText('New password')).toBeInTheDocument()
    // and at submit the API says the link was bad: the page says it, in its place
    await fillAndSave(view)
    expect(await view.findByText('This link no longer works')).toBeInTheDocument()
    expect(view.getByText('This password reset link is invalid or expired. Request a new one.')).toBeInTheDocument()
    expect(view.getByRole('button', { name: 'Request a new link' })).toBeInTheDocument()
    expect(calls('/users/reset')).toHaveLength(1)
  })

  it('a check that never answers is let go after a few seconds', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    FakeXhr.routes['/users/reset/check'] = 'hang'
    const view = renderPage()
    await vi.waitFor(() => expect(view.getByText('Checking your link…')).toBeInTheDocument())
    await act(async () => { await vi.advanceTimersByTimeAsync(5100) })
    expect(view.queryByText('Checking your link…')).toBeNull()
    expect(view.getByLabelText('New password')).toBeEnabled()
    expect(FakeXhr.requests[0].aborted).toBe(true)
  })

  it('no link in the address: nothing is checked', async () => {
    const view = renderPage({})
    expect(view.getByRole('heading', { level: 1 })).toHaveTextContent('Open the link from your email')
    expect(view.getByRole('button', { name: 'I have the codes from the email' })).toHaveAttribute('aria-expanded', 'false')
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)) })
    expect(FakeXhr.requests).toHaveLength(0)
  })
})

describe('saving the password', () => {
  it('sends the new password once, and then offers Sign in with the email of the link and the home to come back to', async () => {
    FakeXhr.routes['/users/reset/check'] = valid
    FakeXhr.routes['/users/reset'] = saved
    const view = renderPage()
    await view.findByText(/Link verified for/)
    type(view, 'New password', 'correct horse')
    type(view, 'Confirm Password', 'correct horse')
    fireEvent.click(view.getByRole('button', { name: 'Save password' }))
    expect(await view.findByText('Password saved')).toBeInTheDocument()
    expect(calls('/users/reset')).toHaveLength(1)
    expect(calls('/users/reset')[0].body).toMatchObject({ code: 'abc', random: 'xyz', password: 'correct horse' })
    const signIn = view.getByRole('link', { name: 'Sign in' })
    expect(signIn).toHaveAttribute('href', '/acceso?correo=ana%40example.com&volver=%2F')
    // the reset gives no session and no window opens: it is a link
    expect(view.queryByRole('dialog')).toBeNull()
    expect(view.queryByLabelText('New password')).toBeNull()
  })

  it('Sign in comes back to the page the customer came from, if it is a page of this site', async () => {
    FakeXhr.routes['/users/reset/check'] = valid
    FakeXhr.routes['/users/reset'] = saved
    const view = renderPage(undefined, { initialEntries: [{ pathname: '/password/reset', state: { from: '/checkout' } }] })
    await view.findByText(/Link verified for/)
    type(view, 'New password', 'correct horse')
    type(view, 'Confirm Password', 'correct horse')
    fireEvent.click(view.getByRole('button', { name: 'Save password' }))
    const signIn = await view.findByRole('link', { name: 'Sign in' })
    expect(signIn).toHaveAttribute('href', '/acceso?correo=ana%40example.com&volver=%2Fcheckout')
  })

  it('an address that leaves the site is not a place to come back to', async () => {
    FakeXhr.routes['/users/reset/check'] = valid
    FakeXhr.routes['/users/reset'] = saved
    const view = renderPage(undefined, { initialEntries: [{ pathname: '/password/reset', state: { from: '//evil.example/x' } }] })
    await view.findByText(/Link verified for/)
    type(view, 'New password', 'correct horse')
    type(view, 'Confirm Password', 'correct horse')
    fireEvent.click(view.getByRole('button', { name: 'Save password' }))
    const signIn = await view.findByRole('link', { name: 'Sign in' })
    expect(signIn).toHaveAttribute('href', '/acceso?correo=ana%40example.com&volver=%2F')
  })

  it('without the email in the check, Sign in has no correo', async () => {
    FakeXhr.routes['/users/reset'] = saved
    const view = renderPage()
    await waitFor(() => expect(calls('/users/reset/check')).toHaveLength(1))
    type(view, 'New password', 'correct horse')
    type(view, 'Confirm Password', 'correct horse')
    fireEvent.click(view.getByRole('button', { name: 'Save password' }))
    const signIn = await view.findByRole('link', { name: 'Sign in' })
    expect(signIn).toHaveAttribute('href', '/acceso?volver=%2F')
  })

  it('a failure that is not the link stays in the form, in the page, with what was typed', async () => {
    FakeXhr.routes['/users/reset/check'] = valid
    FakeXhr.routes['/users/reset'] = { status: 200, body: { error: true, result: ['Something broke'] } }
    const view = renderPage()
    await view.findByText(/Link verified for/)
    type(view, 'New password', 'correct horse')
    type(view, 'Confirm Password', 'correct horse')
    fireEvent.click(view.getByRole('button', { name: 'Save password' }))
    expect(await view.findByRole('alert')).toHaveTextContent('Please try again')
    expect(view.queryByRole('dialog')).toBeNull()
    expect(view.getByLabelText('New password')).toHaveValue('correct horse')
  })

  it('does not send a password that is too short or that does not match', async () => {
    FakeXhr.routes['/users/reset/check'] = valid
    const view = renderPage()
    await view.findByText(/Link verified for/)
    type(view, 'New password', 'short')
    type(view, 'Confirm Password', 'other')
    fireEvent.click(view.getByRole('button', { name: 'Save password' }))
    expect(await view.findByText('The Password must be at least 8 characters.')).toBeInTheDocument()
    expect(view.getByText('The passwords do not match')).toBeInTheDocument()
    expect(calls('/users/reset')).toHaveLength(0)
  })
})

describe('the rule and the strength follow what is typed', () => {
  it('the rule is met at 8 characters, the strength grows, the eye shows both fields, the match is said when it is so', async () => {
    FakeXhr.routes['/users/reset/check'] = valid
    const view = renderPage()
    await view.findByText(/Link verified for/)
    const rule = () => view.getByText('At least 8 characters').closest('li')
    const bars = () => view.container.querySelector('[data-level]')
    expect(rule()).not.toHaveAttribute('data-met')
    expect(bars()).toHaveAttribute('data-level', '0')
    type(view, 'New password', 'abcdefg')
    expect(rule()).not.toHaveAttribute('data-met')
    expect(bars()).toHaveAttribute('data-level', '1')
    type(view, 'New password', 'abcdefgh')
    expect(rule()).toHaveAttribute('data-met')
    expect(bars()).toHaveAttribute('data-level', '2')
    expect(view.getByText('Fair')).toBeInTheDocument()
    type(view, 'New password', 'abcdefgh1234')
    expect(bars()).toHaveAttribute('data-level', '3')
    expect(view.getByText('Strong')).toBeInTheDocument()
    // the rule is the description of the field, for who cannot see the mark
    expect(view.getByLabelText('New password')).toHaveAccessibleDescription(/At least 8 characters done/)

    type(view, 'Confirm Password', 'abcdefgh')
    expect(view.queryByText('Passwords match')).toBeNull()
    type(view, 'Confirm Password', 'abcdefgh1234')
    expect(view.getByText('Passwords match')).toBeInTheDocument()

    const eye = view.getByRole('button', { name: 'Show password' })
    expect(eye).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(eye)
    expect(view.getByRole('button', { name: 'Hide password' })).toHaveAttribute('aria-pressed', 'true')
    expect(view.getByLabelText('New password')).toHaveAttribute('type', 'text')
    expect(view.getByLabelText('Confirm Password')).toHaveAttribute('type', 'text')
  })
})

describe('the design keeps the hero and the sections of the theme saved, and draws neither', () => {
  it('a theme with its hero and its sections: the page is the panel, with one h1', async () => {
    FakeXhr.routes['/users/reset/check'] = valid
    const theme = themeWithValues((values) => {
      values.components.reset_password.base = { ...values.components.reset_password.base, background: '#123456', color: '#ABCDEF' }
      values.pages.reset_password = { ...values.pages.reset_password, sections: [{ key: 'form', visible: true }, { key: 'hero', visible: true }] }
      return values
    })
    const view = renderPage(undefined, { theme })
    await view.findByText(/Link verified for/)
    expect(view.container.querySelectorAll('h1')).toHaveLength(1)
    expect(view.queryByText('Reset password')).toBeNull()
    expect(view.container.querySelector('[data-doc-section="password-reset"]')).toHaveAttribute('data-doc-state', 'new-password')
    // saved, not rewritten
    expect(theme.values.components.reset_password.base.background).toBe('#123456')
  })
})
