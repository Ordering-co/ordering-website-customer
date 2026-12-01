import React from 'react'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { fireEvent } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { SessionsList } from '../index'
import { baseSessionsUIProps } from '../../__tests__/helpers/authTestUtils'
import { whenLoaded } from '../../AddressList/__tests__/loadableNow'

// implementation notes, the sign out of each session, the two group actions and "Turn on" are the design system's
// Button. The badge of this device is not a control.

vi.mock('@loadable/component', async () => ({ default: (await import('../../AddressList/__tests__/loadableNow')).loadableNow }))
const { state } = vi.hoisted(() => ({ state: { strategy: 'jwt_session', sessions: [], actionState: { loading: false } } }))

vi.mock('~components/components/Sessions', () => ({
  Sessions: ({ UIComponent, ...rest }) => (
    <UIComponent
      {...baseSessionsUIProps}
      handleDeleteSession={vi.fn()}
      handleDeleteAllSessions={vi.fn()}
      sessionsList={{ loading: false, sessions: state.sessions }}
      actionState={state.actionState}
      {...rest}
    />
  )
}))
vi.mock('~components/contexts/LanguageContext', () => ({
  useLanguage: () => [{}, (_key, fallback) => fallback]
}))
vi.mock('~components/contexts/SessionContext', () => ({
  useSession: () => [{ user: { session_strategy: state.strategy } }]
}))

beforeAll(() => whenLoaded())

const sessions = [
  { id: 1, created_at: '2026-01-01 12:00:00', valid_thru: '2026-02-01 12:00:00', current: false },
  { id: 2, created_at: '2026-01-02 12:00:00', valid_thru: '2026-02-02 12:00:00', current: true }
]
const listTheme = themeWithValues((values) => { values.components.sessions.base.template = 'list'; return values })

describe('SessionsList: the pieces', () => {
  it('each session signs out with a Button that has text, a base Icon and a name for its session', async () => {
    state.strategy = 'jwt_session'
    state.sessions = sessions
    const { findByRole, container } = renderWithProviders(<SessionsList />, { theme: listTheme })
    const signOut = await findByRole('button', { name: 'Sign out Session from Jan 1' })
    expect(signOut).toHaveAttribute('data-slot', 'button')
    expect(signOut).toHaveAttribute('type', 'button')
    expect(signOut).toHaveTextContent('Sign out')
    expect(signOut.querySelector('svg.lucide-log-out')).toHaveAttribute('aria-hidden', 'true')
    expect(container.querySelectorAll('[data-doc-control="session-delete"]')).toHaveLength(2)
    container.querySelectorAll('[data-doc-control="session-delete"]').forEach((button) => {
      expect(button).toHaveAttribute('data-slot', 'button')
    })
  })

  it('the two group actions are base Buttons and stay disabled while an action runs', async () => {
    state.sessions = sessions
    state.actionState = { loading: true }
    const { findByRole, container } = renderWithProviders(<SessionsList />, { theme: listTheme })
    await findByRole('button', { name: 'Sign out the other sessions' })
    const all = container.querySelector('[data-doc-control="sessions-delete-all"]')
    const others = container.querySelector('[data-doc-control="sessions-delete-others"]')
    ;[all, others].forEach((button) => {
      expect(button).toHaveAttribute('data-slot', 'button')
      expect(button).toHaveAttribute('type', 'button')
      expect(button).toBeDisabled()
    })
    state.actionState = { loading: false }
  })

  it('"Turn on" is an outline base Button and asks what turning it on does', async () => {
    state.strategy = 'session'
    const { container, findByRole, getByText } = renderWithProviders(<SessionsList />, { theme: listTheme })
    const activate = await findByRole('button', { name: 'Turn on' })
    expect(activate).toBe(container.querySelector('[data-doc-control="sessions-activate"]'))
    expect(activate).toHaveAttribute('data-slot', 'button')
    expect(activate).toHaveAttribute('type', 'button')
    // outline: no fill
    expect(activate.style.getPropertyValue('--ui-button-background')).toBe('transparent')
    fireEvent.click(activate)
    expect(getByText(/Turning it on signs out your other devices: they will have to sign in again/)).toBeInTheDocument()
    state.strategy = 'jwt_session'
  })
})
