import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { EventProvider } from '~components/contexts/EventContext'
import { UtilsProviders } from '~components/contexts/UtilsContext'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { Wallets } from '../index'

// The wallet page with what it shares with the rest of the app all real: the wallet controller (its requests), the events
// (a gift card redeemed reaches the wallet), the price and the date formatters of the UtilsContext, and the controller of the
// redeem. Only the network is a stand-in. A gift card redeemed in the page must raise the balance and show its movement.

vi.mock('~components/contexts/EventContext', async (importOriginal) => await importOriginal())
vi.mock('~components/contexts/UtilsContext', async (importOriginal) => await importOriginal())
vi.mock('react-loading-skeleton/dist/skeleton.css', () => ({}))
vi.mock('~components/contexts/WebsocketContext', () => ({ useWebsocket: () => null }))
vi.mock('~components/contexts/SessionContext', () => ({ useSession: () => [{ auth: true, user: { id: 10 }, token: 'test-token' }] }))
vi.mock('~components/contexts/ApiContext', () => ({
  useApi: () => [{
    root: 'https://api.test',
    appId: 'app',
    appInternalName: 'web',
    users: () => ({ select: () => ({ get: async () => ({ content: { result: { loyalty_level: { name: 'Gold', image: null }, loyalty_level_points: 420 } } }) }) })
  }]
}))
const ON = { value: '1' }
vi.mock('~components/contexts/ConfigContext', () => ({
  useConfig: () => [{ configs: { cash_wallet: ON, wallet_enabled: ON, wallet_cash_enabled: ON, wallet_credit_point_enabled: ON } }]
}))

const server = vi.hoisted(() => ({ cash: 25, movements: [], eventRequests: 0, posts: [], walletsDown: false }))
const reply = (body) => Promise.resolve({ json: async () => body })

beforeEach(() => {
  server.cash = 25
  server.walletsDown = false
  server.eventRequests = 0
  server.posts = []
  server.movements = [{ id: 1, amount: 25, created_at: '2026-11-10 12:00:00', description: 'Top up' }]
  vi.stubGlobal('PointerEvent', class extends MouseEvent {})
  Element.prototype.scrollIntoView = vi.fn()
  vi.stubGlobal('fetch', vi.fn((url, options = {}) => {
    const path = String(url).replace('https://api.test', '')
    if (options.method === 'POST') {
      server.posts.push({ path, body: JSON.parse(options.body) })
      // the card is applied: the balance rises and the wallet has a new movement
      server.cash = 30
      server.movements = [{ id: 2, amount: 5, created_at: '2026-11-20 12:00:00', description: 'Gift card redeemed' }, ...server.movements]
      return reply({ error: false, result: { type: 'cash', amount: 5, author: { name: 'Ana' } } })
    }
    if (path === '/users/10/wallets' && server.walletsDown) return reply({ error: true, result: ['Service unavailable'] })
    if (path === '/users/10/wallets') {
      return reply({ error: false, result: [{ id: 1, type: 'cash', balance: server.cash }, { id: 2, type: 'credit_point', balance: 100, redemption_rate: 10 }] })
    }
    if (path.startsWith('/users/10/wallets/1/events')) {
      server.eventRequests += 1
      return reply({ error: false, result: server.movements })
    }
    if (path.startsWith('/users/10/wallets/2/events')) return reply({ error: false, result: [] })
    if (path.startsWith('/gift_cards?')) return reply({ error: false, result: [], pagination: { current_page: 1, page_size: 10, total_pages: 1, total: 0 } })
    if (path.startsWith('/platform_products')) return reply({ error: false, result: [{ id: 1, name: 'Gift $10', price: 10 }] })
    return reply({ error: true, result: ['Unexpected request'] })
  }))
})
afterEach(() => vi.unstubAllGlobals())

const renderPage = () => renderWithProviders(
  <EventProvider>
    <UtilsProviders strategy={{ getItem: async () => null }}>
      <Wallets />
    </UtilsProviders>
  </EventProvider>,
  // the theme shows what a point is worth (checkout.wallet.points_equivalence, off by default)
  { initialEntries: ['/wallets'], theme: themeWithValues((values) => { values.visibility['checkout.wallet.points_equivalence'] = true; return values }) }
)

describe('/wallets with the app\'s own controllers and formatters', () => {
  it('shows the money the way the store writes it, the points with their value and the movements of the first wallet', async () => {
    renderPage()
    expect(await screen.findByText('You have $ 25,00 and 100 points for your orders.')).toBeInTheDocument()
    expect(screen.getByText('Worth $ 10,00 when you pay')).toBeInTheDocument()
    expect(await screen.findByText('Top up')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 3, name: 'November 2026' })).toBeInTheDocument()
    // the loyalty level of the customer, from the real request
    expect(screen.getByText('Gold')).toBeInTheDocument()
    // the gift cards are in the page too, the ones the customer bought included
    expect(await screen.findByText('You have not bought any gift cards yet.')).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Buy a $ 10,00 gift card' })).toBeInTheDocument()
  })

  it('a gift card redeemed in the page raises the balance and puts its movement in the list', async () => {
    renderPage()
    await screen.findByText('Top up')
    expect(server.eventRequests).toBe(1)
    fireEvent.change(screen.getByLabelText('Gift card code'), { target: { value: 'gift7q4m2kxd' } })
    fireEvent.change(screen.getByLabelText('Gift card password'), { target: { value: 'feliz2026' } })
    fireEvent.click(screen.getByRole('button', { name: 'Apply to your balance' }))

    expect(await screen.findByText('You redeemed $ 5,00 from Ana. It is in your wallet now.')).toBeInTheDocument()
    expect(server.posts).toEqual([{ path: '/gift_cards/redeem', body: { code: 'GIFT-7Q4M-2KXD', password: 'feliz2026' } }])
    expect(await screen.findByText('You have $ 30,00 and 100 points for your orders.')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByText('Gift card redeemed')).toBeInTheDocument())
    expect(server.eventRequests).toBe(2)
  })
})

describe('a gift card redeemed when the wallets cannot be read again', () => {
  it('keeps the page, the balances it had and what it told the customer, with a notice to retry', async () => {
    renderPage()
    await screen.findByText('Top up')
    fireEvent.change(screen.getByLabelText('Gift card code'), { target: { value: 'gift7q4m2kxd' } })
    fireEvent.change(screen.getByLabelText('Gift card password'), { target: { value: 'feliz2026' } })
    // the card is applied, then the wallets are asked again and the server does not answer
    server.walletsDown = true
    fireEvent.click(screen.getByRole('button', { name: 'Apply to your balance' }))

    expect(await screen.findByText('You redeemed $ 5,00 from Ana. It is in your wallet now.')).toBeInTheDocument()
    await waitFor(() => expect(screen.getAllByRole('alert').some((node) => node.getAttribute('data-doc-section') === 'wallets-refresh-error')).toBe(true))
    // the balances of before are still there and the page is the same one
    expect(screen.getByText('You have $ 25,00 and 100 points for your orders.')).toBeInTheDocument()
    expect(screen.getByRole('radiogroup')).toBeInTheDocument()
    expect(screen.getByText('You redeemed $ 5,00 from Ana. It is in your wallet now.')).toBeInTheDocument()
  })
})
