import React from 'react'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { ApiContext } from '~components/contexts/ApiContext'
import { SessionContext } from '~components/contexts/SessionContext'
import { WebsocketContext } from '~components/contexts/WebsocketContext'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { SessionsList } from '../index'
import { whenLoaded } from '../../AddressList/__tests__/loadableNow'

// the page with the REAL `Sessions` controller of ordering-components (not mocked) and the real Api,
// Session and Websocket contexts; only the network is simulated. What the page asks of the controller (sign out one,
// the others, all, and asking again after a failed load) is what the controller really does with it.

vi.unmock('~components/contexts/ApiContext')
vi.unmock('~components/contexts/SessionContext')
vi.mock('@loadable/component', async () => ({ default: (await import('../../AddressList/__tests__/loadableNow')).loadableNow }))
vi.mock('react-loading-skeleton/dist/skeleton.css', () => ({}))

beforeAll(() => whenLoaded())

const ROOT = 'https://api.test'
const logout = vi.fn()
const login = vi.fn()
const MAC = { id: 1, current: true, created_at: '2026-11-25 12:00:00', valid_thru: '2026-12-25 12:00:00', device: { type: 'desktop', os: 'macOS', browser: 'Chrome' } }
const IPHONE = { id: 2, current: false, created_at: '2026-11-24 12:00:00', valid_thru: '2026-12-24 12:00:00', device: { type: 'mobile', os: 'iOS', browser: 'Safari' } }
const WINDOWS = { id: 3, current: false, created_at: '2026-11-22 12:00:00', valid_thru: '2026-12-22 12:00:00', device: { type: 'desktop', os: 'Windows', browser: 'Edge' } }

const api = [{ root: ROOT, project: 'demo', appId: 'app', appInternalName: 'web', language: 'en' }, {}]
const session = [{ token: 'tok', user: { id: 7, session_strategy: 'jwt_session' } }, { login, logout }]
const Wrapper = ({ children }) => (
  <ApiContext.Provider value={api}>
    <SessionContext.Provider value={session}>
      <WebsocketContext.Provider value={{ getId: () => 'socket-1' }}>{children}</WebsocketContext.Provider>
    </SessionContext.Provider>
  </ApiContext.Provider>
)

const net = { list: null, sent: [] }
const json = (body) => Promise.resolve({ ok: true, json: async () => body })
beforeEach(() => {
  logout.mockClear()
  net.sent = []
  net.list = () => json({ error: false, result: [MAC, IPHONE, WINDOWS].map((item) => ({ ...item })) })
  global.fetch = vi.fn((url, options = {}) => {
    net.sent.push({ url, method: options.method, body: options.body })
    if (options.method === 'DELETE') return json({ error: false, result: 'ok' })
    return net.list()
  })
})

const deletes = () => net.sent.filter((call) => call.method === 'DELETE')
const gets = () => net.sent.filter((call) => call.method === 'GET')

describe.each(['list', 'device'])('SessionsList (%s) with the real Sessions controller', (template) => {
  const theme = themeWithValues((values) => { values.components.sessions.base.template = template; return values })
  const renderPage = () => renderWithProviders(<SessionsList />, { theme, wrapper: Wrapper })
  // the confirmation: another device's is in its row (device) or in a window (list); both end in a "Sign out"
  const confirmSignOut = async () => {
    const question = template === 'list' ? await screen.findByTestId('confirm') : await screen.findByRole('group', { name: /^Sign out/ })
    fireEvent.click(within(question).getByRole('button', { name: 'Sign out' }))
  }

  it('lists what the API sends, this device first, asking with the user and the token', async () => {
    const { findByRole } = renderPage()
    await findByRole('button', { name: 'Sign out iPhone · Safari' })
    expect(gets()[0].url).toBe(`${ROOT}/users/7/sessions`)
    expect(document.querySelector('[data-doc-state="ready"]')).toBeInTheDocument()
  })

  it('signs out one session: DELETE of that session, and the list drops it', async () => {
    const { findByRole, queryByRole } = renderPage()
    fireEvent.click(await findByRole('button', { name: 'Sign out iPhone · Safari' }))
    await confirmSignOut()
    await waitFor(() => expect(queryByRole('button', { name: 'Sign out iPhone · Safari' })).toBeNull())
    expect(deletes()).toEqual([{ url: `${ROOT}/users/7/sessions/2`, method: 'DELETE', body: undefined }])
    expect(screen.getByRole('button', { name: 'Sign out Windows · Edge' })).toBeInTheDocument()
    expect(logout).not.toHaveBeenCalled()
  })

  it('signs out the others: DELETE all without this one, and only this device is left', async () => {
    const { findByRole, queryByRole } = renderPage()
    fireEvent.click(await findByRole('button', { name: 'Sign out the other sessions' }))
    fireEvent.click(within(await screen.findByTestId('confirm')).getByRole('button', { name: 'Sign out the others' }))
    await waitFor(() => expect(queryByRole('button', { name: 'Sign out iPhone · Safari' })).toBeNull())
    expect(deletes()).toHaveLength(1)
    expect(deletes()[0]).toMatchObject({ url: `${ROOT}/users/7/sessions/all` })
    expect(JSON.parse(deletes()[0].body)).toEqual({ delete_current: false })
    expect(queryByRole('button', { name: 'Sign out Windows · Edge' })).toBeNull()
    expect(document.querySelectorAll('[data-doc-control="session-item"]')).toHaveLength(1)
    expect(logout).not.toHaveBeenCalled()
  })

  it('signs out everywhere: DELETE all with this one, and the customer leaves the account', async () => {
    const { findByRole, container } = renderPage()
    // this device's card folds it (device); the list has it under the sessions
    if (template === 'device') fireEvent.click(await findByRole('button', { name: 'Sign out everywhere' }))
    await findByRole('button', { name: 'Sign out iPhone · Safari' })
    fireEvent.click(container.querySelector('[data-doc-control="sessions-delete-all"]'))
    fireEvent.click(within(await screen.findByTestId('confirm')).getByRole('button', { name: 'Sign out everywhere' }))
    await waitFor(() => expect(logout).toHaveBeenCalledTimes(1))
    expect(JSON.parse(deletes()[0].body)).toEqual({ delete_current: true })
  })

  it('a list that fails to load is an error, and Retry mounts the controller again and loads it', async () => {
    net.list = () => json({ error: true, result: ['Unauthorized'] })
    const { findByText, getByRole, findByRole } = renderPage()
    expect(await findByText('We could not load your sessions.')).toBeInTheDocument()
    expect(document.querySelector('[data-doc-state="error"]')).toBeInTheDocument()
    expect(gets()).toHaveLength(1)
    net.list = () => json({ error: false, result: [MAC, IPHONE].map((item) => ({ ...item })) })
    fireEvent.click(getByRole('button', { name: 'Retry' }))
    await findByRole('button', { name: 'Sign out iPhone · Safari' })
    expect(gets()).toHaveLength(2)
    expect(document.querySelector('[data-doc-state="ready"]')).toBeInTheDocument()
  })

  it('a network failure is also an error with Retry, not an empty list', async () => {
    net.list = () => Promise.reject(new Error('offline'))
    const { findByText, queryByText } = renderPage()
    expect(await findByText('We could not load your sessions.')).toBeInTheDocument()
    expect(queryByText('You don\'t have any sessions')).toBeNull()
  })

  it('a sign out the API refuses is told where the list is, and Retry sends it again', async () => {
    let refuse = true
    global.fetch = vi.fn((url, options = {}) => {
      net.sent.push({ url, method: options.method, body: options.body })
      if (options.method === 'DELETE') return json(refuse ? { error: true, result: ['Session not found'] } : { error: false, result: 'ok' })
      return net.list()
    })
    const { findByRole, queryByRole } = renderPage()
    fireEvent.click(await findByRole('button', { name: 'Sign out iPhone · Safari' }))
    await confirmSignOut()
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('We could not sign out. Try again. Session not found')
    refuse = false
    fireEvent.click(within(alert).getByRole('button', { name: 'Retry' }))
    await waitFor(() => expect(queryByRole('button', { name: 'Sign out iPhone · Safari' })).toBeNull())
    expect(deletes()).toHaveLength(2)
  })
})
