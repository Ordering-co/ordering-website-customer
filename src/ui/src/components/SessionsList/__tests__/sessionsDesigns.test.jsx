import React from 'react'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { SessionsList } from '../index'
import { whenLoaded } from '../../AddressList/__tests__/loadableNow'

// the page of sessions in its two designs (`list`, `device`): this device first, a name or a day for each
// session, the confirmations that name the device and say what happens, and the states (loading, error, empty, an
// account without session control). The controller is simulated; the rest is the page's own.

vi.mock('@loadable/component', async () => ({ default: (await import('../../AddressList/__tests__/loadableNow')).loadableNow }))
vi.mock('react-loading-skeleton/dist/skeleton.css', () => ({}))
vi.mock('~ui/src/components/Confirm', () => ({
  Confirm: ({ open, title, content, acceptText, cancelText = 'Cancel', onAccept, onCancel }) => (
    open
      ? (
        <div role='alertdialog' aria-label={title} data-testid='confirm'>
          <p>{content}</p>
          <button type='button' onClick={onAccept}>{acceptText}</button>
          <button type='button' onClick={onCancel}>{cancelText}</button>
        </div>
        )
      : null
  )
}))
const controller = vi.hoisted(() => ({
  strategy: 'jwt_session',
  sessions: [],
  error: null,
  loading: false,
  actionState: { loading: false, error: null },
  mounts: 0,
  deleteOne: null,
  deleteAll: null
}))
vi.mock('~components/components/Sessions', () => ({
  Sessions: ({ UIComponent, ...rest }) => {
    React.useEffect(() => { controller.mounts += 1 }, [])
    return (
      <UIComponent
        sessionsList={{ loading: controller.loading, error: controller.error, sessions: controller.sessions }}
        actionState={controller.actionState}
        handleDeleteSession={controller.deleteOne}
        handleDeleteAllSessions={controller.deleteAll}
        {...rest}
      />
    )
  }
}))
vi.mock('~components/contexts/SessionContext', () => ({
  useSession: () => [{ user: { session_strategy: controller.strategy } }]
}))
const screenSize = vi.hoisted(() => ({ width: 1024 }))
vi.mock('~ui/hooks/useWindowSize', () => ({ useWindowSize: () => ({ width: screenSize.width, height: 800 }) }))

// 25 Nov 2026, 15:00 in the machine's zone (only the date is simulated, so the waits still run)
const NOW = new Date(2026, 10, 25, 15, 0, 0)
beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  await whenLoaded()
})
afterAll(() => vi.useRealTimers())

const utc = (date) => date.toISOString().slice(0, 19).replace('T', ' ')
const ahead = (days) => utc(new Date(NOW.getTime() + days * 24 * 3600 * 1000))
const session = (id, created, extra = {}) => ({ id, created_at: utc(created), valid_thru: ahead(27), current: false, ...extra })
const MAC = session(1, new Date(2026, 10, 25, 12, 0), { current: true, device: { type: 'desktop', os: 'macOS', browser: 'Chrome' } })
const IPHONE = session(2, new Date(2026, 10, 24, 9, 0), { device: { type: 'mobile', os: 'iOS', browser: 'Safari' } })
const WINDOWS = session(3, new Date(2026, 10, 22, 9, 0), { device: '{"type":"desktop","os":"Windows","browser":"Edge"}' })
// what api-core gives until it saves the device: dates only
const OLD = session(4, new Date(2026, 10, 15, 9, 0))
const ALL = [OLD, MAC, WINDOWS, IPHONE]

beforeEach(() => {
  Object.assign(controller, {
    strategy: 'jwt_session',
    sessions: ALL,
    error: null,
    loading: false,
    actionState: { loading: false, error: null },
    mounts: 0,
    deleteOne: vi.fn(),
    deleteAll: vi.fn()
  })
  screenSize.width = 1024
})

const themeFor = (template, mutate = (values) => values) => themeWithValues((values) => {
  values.components.sessions.base.template = template
  return mutate(values)
})
const renderPage = (template, mutate) => renderWithProviders(<SessionsList />, { theme: themeFor(template, mutate) })
const hideBulk = (values) => { values.pages.sessions = { ...values.pages.sessions, sections: [{ key: 'bulk_actions', visible: false }] }; return values }

describe('SessionsList: the design the theme chooses', () => {
  it('a theme without one is this device and the others; list is the clear list', async () => {
    const device = renderWithProviders(<SessionsList />, { theme: themeWithValues() })
    await device.findByText('Other devices')
    expect(device.container.querySelector('[data-doc-template="device"]')).toBeInTheDocument()
    device.unmount()
    const list = renderPage('list')
    await list.findByText('Mac · Chrome')
    expect(list.container.querySelector('[data-doc-template="list"]')).toBeInTheDocument()
    expect(list.container.querySelector('[data-doc-template="device"]')).toBeNull()
  })

  it('the title is Sessions, as the menu says', async () => {
    const { findByRole } = renderPage('list')
    expect(await findByRole('heading', { level: 1, name: 'Sessions' })).toBeInTheDocument()
  })
})

describe('SessionsList: the clear list (list)', () => {
  it('this device first, then the newest; a name for each, or its day when api-core gave no device', async () => {
    const { findAllByRole } = renderPage('list')
    const items = await findAllByRole('listitem')
    expect(items.map((item) => item.querySelector('bdi').textContent)).toEqual(['Mac · Chrome', 'iPhone · Safari', 'Windows · Edge', 'Session from Nov 15'])
    expect(within(items[0]).getByText('This device')).toBeInTheDocument()
    expect(items[0]).toHaveAttribute('data-doc-current', 'true')
    expect(within(items[1]).queryByText('This device')).toBeNull()
    expect(within(items[1]).getByText(/^Signed in yesterday, /)).toBeInTheDocument()
    expect(within(items[1]).getByText('Expires in 27 days')).toBeInTheDocument()
    // no device: only the day in its name and when it expires, and nothing that looks like an error
    expect(within(items[3]).getByText('Expires in 27 days')).toBeInTheDocument()
    expect(within(items[3]).queryByText(/Signed in/)).toBeNull()
  })

  it('Sign out is a button with text and a name for its device', async () => {
    const { findByRole } = renderPage('list')
    const button = await findByRole('button', { name: 'Sign out iPhone · Safari' })
    expect(button).toHaveTextContent('Sign out')
    expect(button).toHaveAttribute('data-slot', 'button')
  })

  it('signing out another device asks first: it names the device and says it will have to sign in again', async () => {
    const { findByRole } = renderPage('list')
    fireEvent.click(await findByRole('button', { name: 'Sign out iPhone · Safari' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Sign out iPhone · Safari?' })
    expect(dialog).toHaveTextContent('will have to sign in again')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(controller.deleteOne).not.toHaveBeenCalled()
    fireEvent.click(await findByRole('button', { name: 'Sign out iPhone · Safari' }))
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Sign out' }))
    expect(controller.deleteOne).toHaveBeenCalledWith(IPHONE)
  })

  it('a session with no device is named by its day in the question', async () => {
    const { findByRole } = renderPage('list')
    fireEvent.click(await findByRole('button', { name: 'Sign out Session from Nov 15' }))
    expect(screen.getByRole('alertdialog', { name: 'Sign out the session from Nov 15?' })).toBeInTheDocument()
  })

  it('this device\'s question says you leave your account here', async () => {
    const { findByRole } = renderPage('list')
    fireEvent.click(await findByRole('button', { name: 'Sign out Mac · Chrome' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Sign out of this device?' })
    expect(dialog).toHaveTextContent('leave your account on this device')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Sign out' }))
    expect(controller.deleteOne).toHaveBeenCalledWith(MAC)
  })

  it('"Sign out the other sessions" is the main action and keeps this one; "everywhere" is the discreet, red one', async () => {
    const { findByRole } = renderPage('list')
    const others = await findByRole('button', { name: 'Sign out the other sessions' })
    const all = screen.getByRole('button', { name: 'Sign out everywhere, this device included' })
    // the main one is solid primary; the other is a ghost danger
    expect(others.style.getPropertyValue('--ui-button-background')).not.toBe('transparent')
    expect(all.style.getPropertyValue('--ui-button-background')).toBe('transparent')
    expect(all.style.getPropertyValue('--ui-button-color')).not.toBe(others.style.getPropertyValue('--ui-button-color'))
    fireEvent.click(others)
    const dialog = screen.getByRole('alertdialog', { name: 'Sign out the other sessions?' })
    expect(dialog).toHaveTextContent('This device stays signed in')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Sign out the others' }))
    expect(controller.deleteAll).toHaveBeenCalledWith(false)
    fireEvent.click(all)
    const everywhere = screen.getByRole('alertdialog', { name: 'Sign out everywhere?' })
    expect(everywhere).toHaveTextContent('this one included')
    fireEvent.click(within(everywhere).getByRole('button', { name: 'Sign out everywhere' }))
    expect(controller.deleteAll).toHaveBeenCalledWith(true)
  })

  it('with only this device there is nothing "other" to sign out', async () => {
    controller.sessions = [MAC]
    const { findByRole, queryByRole } = renderPage('list')
    await findByRole('button', { name: 'Sign out everywhere, this device included' })
    expect(queryByRole('button', { name: 'Sign out the other sessions' })).toBeNull()
  })

  it('the bulk_actions section of pages.sessions hides both group actions, the sessions stay', async () => {
    const { findByText, queryByRole } = renderPage('list', hideBulk)
    await findByText('Mac · Chrome')
    expect(queryByRole('button', { name: 'Sign out the other sessions' })).toBeNull()
    expect(queryByRole('button', { name: /Sign out everywhere/ })).toBeNull()
    expect(screen.getByRole('button', { name: 'Sign out iPhone · Safari' })).toBeInTheDocument()
  })
})

describe('SessionsList: this device and the others (device)', () => {
  it('this device in its own card with its name, badge and dates; the others under it, grouped by when they signed in', async () => {
    const { findByRole, container } = renderPage('device')
    const card = (await findByRole('heading', { level: 2, name: /Mac · Chrome/ })).closest('section')
    expect(card).toHaveAttribute('data-doc-current', 'true')
    expect(within(card).getByText('This device')).toBeInTheDocument()
    expect(within(card).getByText(/^Signed in today, /)).toBeInTheDocument()
    expect(within(card).getByRole('button', { name: 'Sign out here' })).toBeInTheDocument()
    const week = container.querySelector('[data-doc-section="sessions-group-week"]')
    const month = container.querySelector('[data-doc-section="sessions-group-month"]')
    expect(within(week).getByRole('heading', { level: 3, name: 'This week' })).toBeInTheDocument()
    expect(within(week).getAllByRole('listitem').map((item) => item.querySelector('bdi').textContent)).toEqual(['iPhone · Safari', 'Windows · Edge'])
    expect(within(month).getAllByRole('listitem').map((item) => item.querySelector('bdi').textContent)).toEqual(['Session from Nov 15'])
    expect(container.querySelector('[data-doc-section="sessions-group-today"]')).toBeNull()
  })

  it('"Sign out here" asks in a window (it leaves your account)', async () => {
    const { findByRole } = renderPage('device')
    fireEvent.click(await findByRole('button', { name: 'Sign out here' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Sign out of this device?' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Sign out' }))
    expect(controller.deleteOne).toHaveBeenCalledWith(MAC)
  })

  it('signing out another device is confirmed in its own row, with no window', async () => {
    const { findByRole } = renderPage('device')
    fireEvent.click(await findByRole('button', { name: 'Sign out iPhone · Safari' }))
    expect(screen.queryByTestId('confirm')).toBeNull()
    const question = screen.getByRole('group', { name: 'Sign out iPhone · Safari?' })
    expect(question.closest('li')).toHaveTextContent('iPhone · Safari')
    expect(question).toHaveTextContent('will have to sign in again')
    expect(document.activeElement).toHaveTextContent('Sign out iPhone · Safari?')
    // the other rows keep their own button
    expect(screen.getByRole('button', { name: 'Sign out Windows · Edge' })).toBeInTheDocument()
    fireEvent.click(within(question).getByRole('button', { name: 'Sign out' }))
    expect(controller.deleteOne).toHaveBeenCalledWith(IPHONE)
    expect(screen.queryByRole('group', { name: 'Sign out iPhone · Safari?' })).toBeNull()
  })

  it('Cancel and Esc close the row\'s question and the focus returns to its button', async () => {
    const { findByRole } = renderPage('device')
    fireEvent.click(await findByRole('button', { name: 'Sign out Windows · Edge' }))
    fireEvent.click(within(screen.getByRole('group', { name: 'Sign out Windows · Edge?' })).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Sign out Windows · Edge' })))
    fireEvent.click(screen.getByRole('button', { name: 'Sign out Windows · Edge' }))
    fireEvent.keyDown(document.activeElement, { key: 'Escape' })
    expect(screen.queryByRole('group', { name: 'Sign out Windows · Edge?' })).toBeNull()
    expect(controller.deleteOne).not.toHaveBeenCalled()
  })

  it('"Sign out the other sessions" (in the head of the others) and "everywhere" (folded in this device\'s card) ask in a window', async () => {
    const { findByRole } = renderPage('device')
    const toggle = await findByRole('button', { name: 'Sign out everywhere' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('button', { name: 'Sign out everywhere', expanded: true })).toBeNull()
    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    const region = document.getElementById(toggle.getAttribute('aria-controls'))
    fireEvent.click(within(region).getByRole('button', { name: 'Sign out everywhere' }))
    fireEvent.click(within(screen.getByRole('alertdialog', { name: 'Sign out everywhere?' })).getByRole('button', { name: 'Sign out everywhere' }))
    expect(controller.deleteAll).toHaveBeenCalledWith(true)
    fireEvent.click(screen.getByRole('button', { name: 'Sign out the other sessions' }))
    fireEvent.click(within(screen.getByRole('alertdialog', { name: 'Sign out the other sessions?' })).getByRole('button', { name: 'Sign out the others' }))
    expect(controller.deleteAll).toHaveBeenCalledWith(false)
  })

  it('with only this device it says so as good news, with nothing to sign out', async () => {
    controller.sessions = [MAC]
    const { findByText, queryByRole } = renderPage('device')
    expect(await findByText('Your account is open only on this device.')).toBeInTheDocument()
    expect(queryByRole('button', { name: 'Sign out the other sessions' })).toBeNull()
  })

  it('"Do not recognize a device?" sits beside the list on a desktop and under it on a phone (the same markup, the layout decides)', async () => {
    const { findByRole } = renderPage('device')
    const help = (await findByRole('complementary')).closest('[data-doc-section="sessions-help"]') || document.querySelector('[data-doc-section="sessions-help"]')
    expect(help).toHaveTextContent('Do not recognize a device?')
    expect(help).toHaveTextContent('change your password in your profile')
    const others = document.getElementById('sessions-others-title')
    expect(others.compareDocumentPosition(help) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('the bulk_actions section hides the group actions and the fold, not the sessions or their sign out', async () => {
    const { findByRole, queryByRole } = renderPage('device', hideBulk)
    await findByRole('button', { name: 'Sign out here' })
    expect(queryByRole('button', { name: 'Sign out everywhere' })).toBeNull()
    expect(queryByRole('button', { name: 'Sign out the other sessions' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Sign out iPhone · Safari' })).toBeInTheDocument()
  })

  it('sessions with no device at all (api-core before it saves it) draw with their day, no error', async () => {
    controller.sessions = [session(5, new Date(2026, 10, 25, 9, 0), { current: true }), session(6, new Date(2026, 10, 23, 9, 0))]
    const { findByRole, container } = renderPage('device')
    expect(await findByRole('heading', { level: 2, name: /Session from Nov 25/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign out Session from Nov 23' })).toBeInTheDocument()
    expect(container.querySelector('[role="alert"]')).toBeNull()
  })
})

describe.each(['list', 'device'])('SessionsList (%s): the states', (template) => {
  it('loading shows the skeleton and no session', () => {
    controller.loading = true
    const { container } = renderPage(template)
    expect(container.querySelector('[data-doc-state="loading"]')).toBeInTheDocument()
    expect(screen.getAllByTestId('skeleton').length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: /Sign out/ })).toBeNull()
  })

  it('a list that fails to load is an error with Retry, not "no sessions"; Retry mounts the controller again', async () => {
    controller.error = ['Unauthorized']
    controller.sessions = []
    const { container, findByText, getByRole, queryByText } = renderPage(template)
    expect(await findByText('We could not load your sessions.')).toBeInTheDocument()
    expect(container.querySelector('[data-doc-state="error"]')).toBeInTheDocument()
    expect(queryByText('You don\'t have any sessions')).toBeNull()
    expect(controller.mounts).toBe(1)
    fireEvent.click(getByRole('button', { name: 'Retry' }))
    await waitFor(() => expect(controller.mounts).toBe(2))
  })

  it('no sessions is the empty state, apart from the error', async () => {
    controller.sessions = []
    const { container, findByText, queryByRole } = renderPage(template)
    expect(await findByText('You don\'t have any sessions')).toBeInTheDocument()
    expect(container.querySelector('[data-doc-state="empty"]')).toBeInTheDocument()
    expect(queryByRole('button', { name: 'Retry' })).toBeNull()
  })

  it('an account without session control says what turning it on does; Turn on asks, then closes the others and turns it on', async () => {
    controller.strategy = 'session'
    const { container, findByRole } = renderPage(template)
    expect(await findByRole('heading', { level: 2, name: 'Control where your account is open' })).toBeInTheDocument()
    expect(container.querySelector('[data-doc-state="inactive"]')).toBeInTheDocument()
    expect(container).toHaveTextContent('Turning it on signs out your other devices')
    fireEvent.click(screen.getByRole('button', { name: 'Turn on' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Turn on session control?' })
    expect(dialog).toHaveTextContent('they will have to sign in again')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Turn on' }))
    expect(controller.deleteAll).toHaveBeenCalledWith(false)
  })

  it('a sign out that fails says so where the list is and Retry runs it again', async () => {
    const { findByRole, rerender } = renderPage(template)
    fireEvent.click(await findByRole('button', { name: 'Sign out iPhone · Safari' }))
    // the list asks in a window; the device design asks in the row of another device
    const question = template === 'list' ? await screen.findByRole('alertdialog') : await screen.findByRole('group', { name: 'Sign out iPhone · Safari?' })
    fireEvent.click(within(question).getByRole('button', { name: 'Sign out' }))
    expect(controller.deleteOne).toHaveBeenCalledTimes(1)
    controller.actionState = { loading: false, error: ['Session not found'] }
    rerender(<SessionsList />)
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('We could not sign out. Try again. Session not found')
    fireEvent.click(within(alert).getByRole('button', { name: 'Retry' }))
    expect(controller.deleteOne).toHaveBeenCalledTimes(2)
    expect(controller.deleteOne).toHaveBeenLastCalledWith(IPHONE)
  })

  it('while a sign out runs, the group actions and each Sign out are disabled', async () => {
    controller.actionState = { loading: true, error: null }
    const { findAllByRole } = renderPage(template)
    const buttons = await findAllByRole('button', { name: /^Sign out/ })
    expect(buttons.length).toBeGreaterThan(3)
    buttons.filter((button) => button.getAttribute('data-doc-control') !== 'sessions-everywhere-toggle').forEach((button) => expect(button).toBeDisabled())
  })
})
