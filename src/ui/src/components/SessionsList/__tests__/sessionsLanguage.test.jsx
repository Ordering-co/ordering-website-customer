import React from 'react'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createLanguageWrapper } from '../../../../../__tests__/helpers/languageTestUtils'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { SessionsList } from '../index'
import { whenLoaded } from '../../AddressList/__tests__/loadableNow'

// the page's words and dates come from the store's language (the real LanguageProvider and its dictionary,
// not a mock of it): the relative dates are the language's own (Intl.RelativeTimeFormat), the texts the dictionary's.

vi.mock('@loadable/component', async () => ({ default: (await import('../../AddressList/__tests__/loadableNow')).loadableNow }))
vi.mock('react-loading-skeleton/dist/skeleton.css', () => ({}))
// dates from the simulated "now" (25 Nov 2026, 15:00 in the machine's zone), in the API's format (UTC)
const at = (days, hours = 0) => new Date(new Date(2026, 10, 25, 15).getTime() + (days * 24 + hours) * 3600 * 1000).toISOString().slice(0, 19).replace('T', ' ')
vi.mock('~components/components/Sessions', () => ({
  Sessions: ({ UIComponent, ...rest }) => (
    <UIComponent
      sessionsList={{
        loading: false,
        error: null,
        sessions: [
          { id: 1, current: true, created_at: at(0, -3), valid_thru: at(27), device: { type: 'desktop', os: 'macOS', browser: 'Chrome' } },
          { id: 2, current: false, created_at: at(-5), valid_thru: at(22) }
        ]
      }}
      actionState={{ loading: false, error: null }}
      handleDeleteSession={vi.fn()}
      handleDeleteAllSessions={vi.fn()}
      {...rest}
    />
  )
}))
vi.mock('~components/contexts/SessionContext', () => ({
  useSession: () => [{ user: { session_strategy: 'jwt_session' } }]
}))

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 10, 25, 15, 0, 0))
  await whenLoaded()
})
afterAll(() => vi.useRealTimers())

const DICTIONARY = {
  WEBSITE_SESSIONS: 'Sesiones',
  WEBSITE_SESSIONS_THIS_DEVICE: 'Este dispositivo',
  WEBSITE_SESSION_EXPIRES: 'Caduca _WHEN_',
  WEBSITE_SESSION_STARTED: 'Iniciada _WHEN_',
  WEBSITE_SESSION_FROM_DATE: 'Sesión del _DATE_',
  WEBSITE_SESSION_SIGN_OUT: 'Cerrar sesión',
  WEBSITE_SESSION_SIGN_OUT_NAMED: 'Cerrar sesión de _DEVICE_',
  WEBSITE_SESSIONS_OTHERS_TITLE: 'Otros dispositivos',
  WEBSITE_SESSION_SIGN_OUT_HERE: 'Cerrar sesión aquí'
}
const Language = createLanguageWrapper(DICTIONARY, 'es')

describe('SessionsList in Spanish (the real LanguageProvider)', () => {
  it.each(['list', 'device'])('%s: the title, the buttons and the dates are in the store\'s language', async (template) => {
    const theme = themeWithValues((values) => { values.components.sessions.base.template = template; return values })
    const { findByRole, findByText } = renderWithProviders(<SessionsList />, { theme, wrapper: Language })
    expect(await findByRole('heading', { level: 1, name: 'Sesiones' })).toBeInTheDocument()
    expect(await findByRole('button', { name: 'Cerrar sesión de Sesión del 20 nov' })).toBeInTheDocument()
    // the relative date is Spanish whatever the dictionary says: "dentro de 27 días"
    expect((await findByText('Caduca dentro de 27 días', { selector: 'span' }))).toBeInTheDocument()
    expect(document.body).toHaveTextContent('Iniciada hoy, ')
    expect(document.body).toHaveTextContent('Este dispositivo')
  })
})
