import React from 'react'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { SessionsList } from '../index'
import { baseSessionsUIProps } from '../../__tests__/helpers/authTestUtils'
import { whenLoaded } from '../../AddressList/__tests__/loadableNow'

vi.mock('@loadable/component', async () => ({ default: (await import('../../AddressList/__tests__/loadableNow')).loadableNow }))
const { sessionsPropsRef } = vi.hoisted(() => ({
  sessionsPropsRef: { current: null }
}))

let sessionsListState = { loading: false, sessions: [] }

vi.mock('~components/components/Sessions', () => ({
  Sessions: ({ UIComponent, ...rest }) => (
    <UIComponent
      {...baseSessionsUIProps}
      {...sessionsPropsRef.current}
      sessionsList={sessionsListState}
      {...rest}
    />
  )
}))
vi.mock('~components/contexts/LanguageContext', () => ({
  useLanguage: () => [{}, (_key, fallback) => fallback]
}))
vi.mock('~components/contexts/SessionContext', () => ({
  useSession: () => [{ user: { session_strategy: 'jwt_session' } }]
}))

beforeAll(() => whenLoaded())

// the clear list: the page of before, with the words of now
const theme = themeWithValues((values) => {
  values.components.sessions.base.template = 'list'
  return values
})

describe('SessionsList', () => {
  beforeEach(() => {
    sessionsListState = { loading: false, sessions: [] }
    sessionsPropsRef.current = {
      handleDeleteSession: vi.fn(),
      handleDeleteAllSessions: vi.fn()
    }
  })

  it('renders empty sessions message for jwt strategy', () => {
    const { getByText } = renderWithProviders(<SessionsList />, { theme })
    expect(getByText("You don't have any sessions")).toBeInTheDocument()
  })

  it('lists sessions and wires "sign out everywhere" to delete all, current included', async () => {
    sessionsListState = {
      loading: false,
      sessions: [{ id: 1, created_at: '2026-01-01 12:00:00', valid_thru: '2026-02-01 12:00:00', current: true }]
    }

    const { findByText, getByText } = renderWithProviders(<SessionsList />, { theme })
    fireEvent.click(await findByText('Sign out everywhere, this device included'))
    fireEvent.click(getByText('Sign out everywhere'))
    expect(sessionsPropsRef.current.handleDeleteAllSessions).toHaveBeenCalledWith(true)
  })

  it('signs out a single session after confirmation', async () => {
    const other = { id: 1, created_at: '2026-01-01 12:00:00', valid_thru: '2026-02-01 12:00:00', current: false }
    sessionsListState = {
      loading: false,
      sessions: [other, { id: 2, created_at: '2026-01-02 12:00:00', valid_thru: '2026-02-02 12:00:00', current: true }]
    }
    const { findByRole, getByText } = renderWithProviders(<SessionsList />, { theme })
    fireEvent.click(await findByRole('button', { name: 'Sign out Session from Jan 1' }))
    fireEvent.click(getByText('Sign out', { selector: 'button' }))
    expect(sessionsPropsRef.current.handleDeleteSession).toHaveBeenCalledWith(other)
  })

  it('hides session actions while loading', () => {
    sessionsListState = { loading: true, sessions: [] }
    const { queryByText } = renderWithProviders(<SessionsList />, { theme })
    expect(queryByText('Sign out everywhere, this device included')).not.toBeInTheDocument()
  })
})
