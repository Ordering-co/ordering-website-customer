import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen, within } from '@testing-library/react'
import { useLocation } from 'react-router-dom'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { Wallets } from '../index'

// /wallets with the controller stubbed (the page's and each wallet's own WalletList): the two designs (single_page by
// default, classic), what `?wallet=` does in each, the states, and the sections of the theme (pages.wallets).

const CASH = { id: 1, type: 'cash', balance: 25.5 }
const POINTS = { id: 2, type: 'credit_point', balance: 1250, redemption_rate: 100 }
const MOVEMENTS = [
  { id: 1, amount: 10, created_at: '2026-11-02 10:00:00', description: 'Top up', event_type: 'credit' },
  { id: 2, amount: -4.25, created_at: '2026-10-30 08:30:00', description: '', event_type: 'debit' }
]

const state = vi.hoisted(() => ({
  configs: {},
  wallets: [],
  loading: false,
  error: null,
  loyalty: null,
  txError: null,
  getWallets: vi.fn(),
  fetched: []
}))

vi.mock('react-loading-skeleton/dist/skeleton.css', () => ({}))
vi.mock('~components/contexts/ConfigContext', () => ({ useConfig: () => [{ configs: state.configs }] }))
vi.mock('~components/components/WalletList', () => ({
  WalletList: ({ UIComponent, ...rest }) => {
    // a test changes `state` and draws the page's controller again, as it does when a reload answers (the ones of each wallet's movements are not the page's)
    const [, draw] = React.useState(0)
    if (!rest.walletType) state.redraw = () => draw((n) => n + 1)
    React.useEffect(() => {
      if (!rest.notFetchTransactionsInWallets) state.fetched.push(rest.walletType)
    }, [rest.notFetchTransactionsInWallets, rest.walletType])
    return (
      <UIComponent
        {...rest}
        walletList={{ loading: state.loading, error: rest.walletType ? null : state.error, wallets: state.wallets }}
        userLoyaltyLevel={{ loading: false, loyaltyLevel: state.loyalty }}
        transactionsList={{ loading: false, error: state.txError, list: { 'wallet:1': MOVEMENTS, 'wallet:2': MOVEMENTS } }}
        getWallets={state.getWallets}
      />
    )
  }
}))
// the gift cards are not this test's: their blocks have their own
vi.mock('../parts/GiftCards', () => ({
  GIFT_CARDS_ID: 'gift-cards',
  MineBlock: () => <div data-testid='mine' />,
  giftCardRenderers: ({ fold, open } = {}) => ({
    gift_card_hero: () => <div data-testid='hero' />,
    gift_card_redeem: () => <h2 data-fold={String(fold)} data-open={String(open)}>Redeem a gift card</h2>,
    gift_card_purchase: () => <h2>Give a gift card</h2>
  })
}))

const ON = { value: '1' }
const configs = (extra = {}) => ({
  cash_wallet: ON, wallet_enabled: ON, wallet_cash_enabled: ON, wallet_credit_point_enabled: ON, ...extra
})

// the points' value in money is a key of the theme (checkout.wallet.points_equivalence, off by default): most tests turn it on
const withTemplate = (template, sections, equivalence = true) => themeWithValues((values) => ({
  ...values,
  visibility: { ...values.visibility, 'checkout.wallet.points_equivalence': equivalence },
  components: { ...values.components, wallets: { base: { template } } },
  ...(sections && { pages: { ...values.pages, wallets: { ...values.pages.wallets, sections } } })
}))

const Where = () => {
  const location = useLocation()
  return <span data-testid='where'>{`${location.pathname}${location.search}`}</span>
}
const renderWallets = ({ template, search = '', sections, equivalence } = {}) => renderWithProviders(
  <><Wallets /><Where /></>,
  { theme: withTemplate(template, sections, equivalence), initialEntries: [`/wallets${search}`] }
)
const where = () => screen.getByTestId('where').textContent

// Base UI builds a PointerEvent to click its radios; jsdom has none
class FakePointerEvent extends MouseEvent {}

beforeEach(() => {
  vi.stubGlobal('PointerEvent', FakePointerEvent)
  state.configs = configs()
  state.wallets = [CASH, POINTS]
  state.loading = false
  state.error = null
  state.loyalty = { name: 'Gold', image: null }
  state.txError = null
  state.getWallets = vi.fn()
  state.fetched = []
  Element.prototype.scrollIntoView = vi.fn()
})
afterEach(() => {
  vi.unstubAllGlobals()
  window.history.replaceState({}, '', '/')
})

describe('single_page, the default design', () => {
  it('the balance cards are one radiogroup that chooses the movements, the summary above them', async () => {
    renderWallets()
    const group = await screen.findByRole('radiogroup', { name: 'Choose which movements to see' })
    const [cash, points] = within(group).getAllByRole('radio')
    expect(cash).toHaveAccessibleName('Cash')
    expect(points).toHaveAccessibleName('Points')
    expect(cash).toBeChecked()
    expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual(['Wallet'])
    expect(screen.getByText('You have $25.5 and 1,250 points for your orders.')).toBeInTheDocument()
    // the money with the app's price formatter, how it is used, what a point is worth
    expect(screen.getByText('$25.5')).toBeInTheDocument()
    expect(screen.getByText('Available for your orders')).toBeInTheDocument()
    expect(screen.getByText('Worth $12.5 when you pay')).toBeInTheDocument()
    expect(screen.getByText('At checkout, choose to pay with your wallet.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Cash movements' })).toBeInTheDocument()
    // the loyalty level, a name and the trophy; no bar (the plan exposes no threshold)
    expect(screen.getByText('Gold')).toBeInTheDocument()
    expect(screen.queryByRole('progressbar')).toBeNull()
  })

  it('?wallet=credit_point chooses the points, a card changes it in the URL and keeps the other wallet\'s movements', async () => {
    renderWallets({ search: '?wallet=credit_point' })
    const points = await screen.findByRole('radio', { name: 'Points' })
    expect(points).toBeChecked()
    expect(screen.getByRole('heading', { level: 2, name: 'Points movements' })).toBeVisible()
    fireEvent.click(screen.getByRole('radio', { name: 'Cash' }))
    expect(where()).toBe('/wallets?wallet=cash')
    expect(await screen.findByRole('heading', { level: 2, name: 'Cash movements' })).toBeVisible()
    // each wallet loads once, when it is first chosen
    expect(state.fetched).toEqual(['credit_point', 'cash'])
    expect(screen.queryByRole('heading', { level: 2, name: 'Points movements' })).toBeNull()
  })

  // (Base UI chooses the focused radio in the browser; jsdom moves the focus only)
  it('the arrows move the focus between the cards, one tab stop for the group', async () => {
    renderWallets()
    const cash = await screen.findByRole('radio', { name: 'Cash' })
    cash.focus()
    await act(async () => { fireEvent.keyDown(cash, { key: 'ArrowRight' }) })
    expect(screen.getByRole('radio', { name: 'Points' })).toHaveFocus()
    expect(screen.getAllByRole('radio').map((radio) => radio.getAttribute('tabindex'))).toContain('-1')
  })

  it('with one wallet there is no group to choose from', async () => {
    state.configs = configs({ wallet_credit_point_enabled: { value: '0' } })
    renderWallets()
    expect(await screen.findByRole('heading', { level: 2, name: 'Movements' })).toBeInTheDocument()
    expect(screen.queryByRole('radiogroup')).toBeNull()
    expect(screen.getByText('You have $25.5 for your orders.')).toBeInTheDocument()
  })

  it('the points show no value when the plan gives none', async () => {
    state.wallets = [CASH, { ...POINTS, redemption_rate: undefined }]
    renderWallets()
    expect(await screen.findByText('Use them to pay your orders')).toBeInTheDocument()
    expect(screen.queryByText(/Worth/)).toBeNull()
  })

  it.each(['classic', 'single_page'])('%s: what a point is worth is shown only when the theme shows it (checkout.wallet.points_equivalence)', async (template) => {
    const hidden = renderWallets({ template, search: '?wallet=credit_point', equivalence: false })
    expect(await screen.findByText('Use them to pay your orders')).toBeInTheDocument()
    expect(screen.queryByText(/Worth/)).toBeNull()
    hidden.unmount()
    renderWallets({ template, search: '?wallet=credit_point' })
    expect(await screen.findByText('Worth $12.5 when you pay')).toBeInTheDocument()
  })

  it('the gift cards sit in the page: ?wallet=gift_card scrolls to their column once, opens the redeem and does not hide the balances', async () => {
    renderWallets({ search: '?wallet=gift_card' })
    const redeem = await screen.findByRole('heading', { level: 2, name: 'Redeem a gift card' })
    expect(redeem).toHaveAttribute('data-open', 'true')
    expect(document.getElementById('gift-cards')).toContainElement(redeem)
    expect(screen.getByTestId('mine')).toBeInTheDocument()
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('radiogroup')).toBeInTheDocument()
  })

  it('a project without gift cards has no column of them', async () => {
    state.configs = configs({ platform_store_giftcard_enabled: { value: '0' } })
    renderWallets()
    await screen.findByRole('radiogroup')
    expect(document.getElementById('gift-cards')).toBeNull()
    expect(screen.queryByText('Redeem a gift card')).toBeNull()
  })
})

describe('classic, the tabs', () => {
  it('a real tablist is always there with two wallets, also when the URL names one, with the amount in each tab', async () => {
    renderWallets({ template: 'classic', search: '?wallet=credit_point' })
    const list = await screen.findByRole('tablist', { name: 'Wallet' })
    expect(list).toBeVisible()
    const tabs = within(list).getAllByRole('tab')
    expect(tabs.map((tab) => tab.textContent)).toEqual(['Cash · $25.5', 'Points · 1,250'])
    expect(tabs[1]).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tabpanel', { name: /Points/ })).toBeVisible()
    expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual(['Wallet'])
  })

  it('a tab changes the URL, the arrows move between them and Home / End go to the first and the last', async () => {
    renderWallets({ template: 'classic' })
    const [cash, points] = await screen.findAllByRole('tab')
    expect(cash).toHaveAttribute('aria-selected', 'true')
    fireEvent.click(points)
    expect(where()).toBe('/wallets?wallet=credit_point')
    points.focus()
    await act(async () => { fireEvent.keyDown(points, { key: 'ArrowLeft' }) })
    expect(screen.getAllByRole('tab')[0]).toHaveFocus()
    expect(where()).toBe('/wallets?wallet=cash')
    await act(async () => { fireEvent.keyDown(screen.getAllByRole('tab')[0], { key: 'End' }) })
    expect(screen.getAllByRole('tab')[1]).toHaveFocus()
    await act(async () => { fireEvent.keyDown(screen.getAllByRole('tab')[1], { key: 'Home' }) })
    expect(screen.getAllByRole('tab')[0]).toHaveFocus()
  })

  it('with one wallet there are no tabs', async () => {
    state.configs = configs({ wallet_cash_enabled: { value: '0' } })
    renderWallets({ template: 'classic' })
    expect(await screen.findByRole('heading', { level: 2, name: 'Movements' })).toBeInTheDocument()
    expect(screen.queryByRole('tablist')).toBeNull()
  })

  it('the gift cards keep a view of their own, with a link to it and a way back', async () => {
    renderWallets({ template: 'classic' })
    fireEvent.click(await screen.findByRole('button', { name: /Have a gift card\?/ }))
    expect(where()).toBe('/wallets?wallet=gift_card')
    expect(await screen.findByRole('heading', { level: 1, name: 'Gift cards' })).toBeInTheDocument()
    expect(document.getElementById('gift-cards')).toBeInTheDocument()
    expect(screen.queryByRole('tablist')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Wallet' }))
    expect(where()).toBe('/wallets')
    expect(await screen.findByRole('tablist')).toBeInTheDocument()
  })
})

describe('the wallets are not there, and the gift cards still are', () => {
  it.each(['classic', 'single_page'])('%s: no wallet or a failed load is said beside the gift cards, not instead of them', async (template) => {
    state.wallets = []
    const empty = renderWallets({ template })
    expect(await screen.findByRole('heading', { level: 2, name: 'No wallets to show at this time.' })).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual(['Wallet'])
    expect(screen.getByRole('heading', { level: 2, name: 'Redeem a gift card' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Give a gift card' })).toBeInTheDocument()
    expect(screen.getByTestId('mine')).toBeInTheDocument()
    expect(screen.queryByRole('tablist')).toBeNull()
    expect(screen.queryByRole('radiogroup')).toBeNull()
    empty.unmount()

    state.error = ['boom']
    renderWallets({ template })
    expect(await screen.findByRole('heading', { level: 2, name: 'Sorry, an error has occurred' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Redeem a gift card' })).toBeInTheDocument()
    expect(screen.getByTestId('mine')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(state.getWallets).toHaveBeenCalledTimes(1)
  })

  it.each(['classic', 'single_page'])('%s: a reload that fails after the balances were there keeps the page, with a notice to retry', async (template) => {
    renderWallets({ template })
    // (the classic design keeps the gift cards in a view of their own: its anchor is the tabs)
    const anchor = await screen.findByRole(template === 'classic' ? 'tablist' : 'heading', template === 'classic' ? { name: 'Wallet' } : { level: 2, name: 'Redeem a gift card' })
    expect(screen.getByText('Available for your orders')).toBeInTheDocument()

    // a gift card was redeemed and the wallets are asked again: the controller answers with an error and no list
    await act(async () => { state.wallets = []; state.error = ['boom']; state.redraw() })
    expect(screen.getByRole('alert')).toHaveTextContent('Sorry, an error has occurred')
    expect(screen.getByText('Available for your orders')).toBeInTheDocument()
    // the same page, not a new one: what the customer was doing in it is still there
    expect(screen.getByRole(template === 'classic' ? 'tablist' : 'heading', template === 'classic' ? { name: 'Wallet' } : { level: 2, name: 'Redeem a gift card' })).toBe(anchor)
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(state.getWallets).toHaveBeenCalledTimes(1)

    await act(async () => { state.wallets = [CASH, POINTS]; state.error = null; state.redraw() })
    expect(screen.queryByRole('alert')).toBeNull()
  })
})

describe('what both designs keep', () => {
  it.each(['classic', 'single_page'])('%s: the states are the page\'s: loading has its shape, an error retries, no wallet is the empty state', async (template) => {
    state.loading = true
    const view = renderWallets({ template })
    expect(screen.getByRole('status')).toHaveTextContent('Loading your wallet')
    expect(screen.queryByRole('tablist')).toBeNull()
    expect(screen.queryByRole('radiogroup')).toBeNull()
    view.unmount()

    // (a project without gift cards: the state is the page's only content; with them, it sits beside them, above)
    state.configs = configs({ platform_store_giftcard_enabled: { value: '0' } })
    state.loading = false
    state.wallets = []
    state.error = ['boom']
    const failed = renderWallets({ template })
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(state.getWallets).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('heading', { level: 1, name: 'Sorry, an error has occurred' })).toBeInTheDocument()
    failed.unmount()

    state.error = null
    state.wallets = []
    renderWallets({ template })
    expect(screen.getByRole('heading', { level: 1, name: 'No wallets to show at this time.' })).toBeInTheDocument()
  })

  it.each(['classic', 'single_page'])('%s: the sections of the theme order and hide the blocks (pages.wallets)', async (template) => {
    const sections = [
      { key: 'transactions', visible: true },
      { key: 'balance', visible: true },
      { key: 'gift_card_purchase', visible: true },
      { key: 'gift_card_redeem', visible: false },
      { key: 'gift_card_hero', visible: false }
    ]
    const view = renderWallets({ template, sections })
    await screen.findByRole('heading', { level: 2, name: /movements|Movements/i })
    // the movements come before the balance
    const movements = screen.getByRole('heading', { level: 2, name: /movements/i })
    const balance = view.container.querySelector('[data-doc-section="wallet-balance"]')
    expect(movements.compareDocumentPosition(balance) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.queryByText('Redeem a gift card')).toBeNull()
    expect(screen.queryByTestId('hero')).toBeNull()
    if (template === 'single_page') expect(screen.getByRole('heading', { name: 'Give a gift card' })).toBeInTheDocument()
  })

  it.each(['classic', 'single_page'])('%s: a theme that hides the transactions shows no movements', async (template) => {
    const sections = [{ key: 'balance', visible: true }, { key: 'transactions', visible: false }]
    renderWallets({ template, sections })
    await screen.findByText('Available for your orders')
    expect(screen.queryByRole('heading', { level: 2, name: /movements/i })).toBeNull()
  })

  it('a value the theme does not know is the page in one, and ?wallets_template= forces a design in development', async () => {
    const view = renderWallets({ template: 'grid' })
    expect(await screen.findByRole('radiogroup')).toBeInTheDocument()
    view.unmount()
    window.history.replaceState({}, '', '/?wallets_template=classic')
    renderWallets({ template: 'single_page' })
    expect(await screen.findByRole('tablist')).toBeInTheDocument()
  })
})
