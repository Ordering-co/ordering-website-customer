import React from 'react'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { createLanguageWrapper } from '../../../../../__tests__/helpers/languageTestUtils'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { ApiContext } from '~components/contexts/ApiContext'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { SavedCards } from '../index'
import { whenLoaded } from '../../AddressList/__tests__/loadableNow'

// the page's words come from the store's language (the real LanguageProvider and its dictionary, not a
// mock of it): the removal in Spanish names the card and says what changes.

vi.mock('@loadable/component', async () => ({ default: (await import('../../AddressList/__tests__/loadableNow')).loadableNow }))
vi.mock('react-loading-skeleton/dist/skeleton.css', () => ({}))
vi.mock('../useSavedCardsGateway', async (importOriginal) => ({
  ...(await importOriginal()),
  useSavedCardsGateway: () => ({ status: 'ready', gateway: 'braintree', paymethodId: 9, isAvailable: true, loading: false, error: false, retry: vi.fn() })
}))

beforeAll(() => whenLoaded())

const DICTIONARY = {
  WEBSITE_CARD_REMOVE: 'Quitar',
  WEBSITE_CARD_REMOVE_NAMED: 'Quitar _CARD_',
  WEBSITE_CARD_ENDING_IN: '_BRAND_ terminada en _LAST4_',
  WEBSITE_CARD_REMOVE_TITLE: '¿Quitar _CARD_?',
  WEBSITE_CARD_REMOVE_BODY: 'Se quita de tu cuenta y no aparecerá al pagar. No se deshace: tendrás que volver a añadirla.',
  WEBSITE_CARD_REMOVE_CONFIRM: 'Quitar tarjeta',
  WEBSITE_CARD_EXPIRES_ON: 'Vence _DATE_',
  WEBSITE_CARD_DEFAULT: 'Predeterminada',
  WEBSITE_MY_CARDS: 'Mis tarjetas',
  WEBSITE_SAVED_CARDS_TRUST: 'Tus tarjetas las guarda la pasarela de pago, no este sitio.'
}
const Language = createLanguageWrapper(DICTIONARY, 'es')
const api = [{ root: 'https://api.test', project: 'demo', appId: 'app', appInternalName: 'web', language: 'es' }]
const Wrapper = ({ children }) => <Language><ApiContext.Provider value={api}>{children}</ApiContext.Provider></Language>

describe('SavedCards in Spanish (the real LanguageProvider)', () => {
  beforeAll(() => {
    global.fetch = vi.fn(() => Promise.resolve({
      ok: true,
      json: async () => ({ error: false, result: [{ id: 1, external_id: 'tok', type_data: { brand: 'visa', last4: '1881', exp_month: 8, exp_year: 2099, default: true } }] })
    }))
  })

  it.each(['list', 'wallet'])('%s: the card, its expiry and its removal are named in the store\'s language', async (template) => {
    const theme = themeWithValues((values) => { values.components.saved_cards.base.template = template; return values })
    const { findByRole, findByText } = renderWithProviders(<SavedCards />, { theme, wrapper: Wrapper })
    expect(await findByText('Mis tarjetas')).toBeInTheDocument()
    expect(await findByRole('button', { name: 'Quitar Visa terminada en 1881' })).toBeInTheDocument()
    expect(await findByText('Tus tarjetas las guarda la pasarela de pago, no este sitio.')).toBeInTheDocument()
    expect(document.body).toHaveTextContent('Vence 08/99')
    expect(document.body).toHaveTextContent('Predeterminada')
  })
})
