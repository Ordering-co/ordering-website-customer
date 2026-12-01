import React from 'react'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { SavedCards } from '../index'
import { whenLoaded } from '../../AddressList/__tests__/loadableNow'

// the page of saved cards in its two designs (`list`, `wallet`): the cards, what each says of itself, the
// removal asked and confirmed, the states (empty, loading, error, not available) and the way to add one.

vi.mock('@loadable/component', async () => ({ default: (await import('../../AddressList/__tests__/loadableNow')).loadableNow }))
vi.mock('react-loading-skeleton/dist/skeleton.css', () => ({}))
vi.mock('~ui/src/components/StripeElementsForm', () => ({ StripeElementsForm: () => null }))
// the window of the list's confirmation, with what it is given (title, text, buttons)
vi.mock('~ui/src/components/Confirm', () => ({
  Confirm: ({ open, title, content, children, acceptText, cancelText = 'Cancel', onAccept, onCancel }) => (
    open
      ? (
        <div role='alertdialog' aria-label={title} data-testid='confirm'>
          <p>{content}</p>
          {children}
          <button type='button' onClick={onAccept}>{acceptText}</button>
          <button type='button' onClick={onCancel}>{cancelText}</button>
        </div>
        )
      : null
  )
}))
// (one value, as the context's: a new one each render would reload the list for ever)
const apiValue = vi.hoisted(() => [{ root: 'https://api.test', project: 'demo', appId: 'app', appInternalName: 'web', language: 'en' }])
vi.mock('~components/contexts/ApiContext', () => ({ useApi: () => apiValue }))
const gateway = vi.hoisted(() => ({ value: null, retry: null }))
vi.mock('../useSavedCardsGateway', async (importOriginal) => ({
  ...(await importOriginal()),
  useSavedCardsGateway: () => gateway.value
}))
// the window's width the wallet reads (the setup mocks it at 1024)
const screenSize = vi.hoisted(() => ({ width: 1024 }))
vi.mock('~ui/hooks/useWindowSize', () => ({ useWindowSize: () => ({ width: screenSize.width, height: 800 }) }))

beforeAll(() => whenLoaded())

const READY = { status: 'ready', gateway: 'braintree', paymethodId: 9, isAvailable: true, loading: false, error: false }
// months from now, as a card's expiry
const expiry = (months) => {
  const date = new Date()
  date.setMonth(date.getMonth() + months)
  return { exp_month: date.getMonth() + 1, exp_year: date.getFullYear() }
}
const row = (id, type) => ({ id, external_id: `tok_${id}`, type_data: type })
const VISA = row(1, { brand: 'visa', last4: '1881', ...expiry(20), default: true })
const AMEX = row(2, { brand: 'amex', last4: '0005', ...expiry(-3) })
const MASTER = row(3, { brand: 'mastercard', last4: '4444', ...expiry(1) })
const BARE = row(4, { brand: 'visa', last4: '4242' })

const api = vi.hoisted(() => ({ cards: [], list: null, remove: null }))
const answer = (body) => Promise.resolve({ ok: true, json: async () => body })
beforeEach(() => {
  screenSize.width = 1024
  gateway.retry = vi.fn()
  gateway.value = { ...READY, retry: gateway.retry }
  api.cards = [VISA, AMEX]
  api.list = null
  api.remove = () => answer({ error: false, result: '' })
  global.fetch = vi.fn((url, options = {}) => (
    options.method === 'DELETE' ? api.remove(url) : (api.list ? api.list() : answer({ error: false, result: api.cards }))
  ))
})

const themeFor = (template) => themeWithValues((values) => {
  values.components.saved_cards.base.template = template
  return values
})
const renderPage = (template) => renderWithProviders(<SavedCards />, { theme: themeFor(template) })

describe('SavedCards: the design the theme chooses', () => {
  it('a theme without one is the clear list; wallet draws each card as a card', async () => {
    const list = renderWithProviders(<SavedCards />, { theme: themeWithValues() })
    expect(await list.findByText('Visa •••• 1881')).toBeInTheDocument()
    expect(list.container.querySelector('[data-doc-template="list"]')).toBeInTheDocument()
    list.unmount()
    const wallet = renderPage('wallet')
    await wallet.findByRole('button', { name: /^Visa ending in 1881/ })
    expect(wallet.container.querySelector('[data-doc-template="wallet"]')).toBeInTheDocument()
    expect(wallet.container.querySelector('[data-doc-template="list"]')).toBeNull()
  })
})

describe('SavedCards: the clear list (list)', () => {
  it('each card has its brand drawn, its name and last 4; the expiry and marks only when the gateway sent them', async () => {
    api.cards = [VISA, AMEX, MASTER, BARE]
    const { findAllByRole, container } = renderPage('list')
    const items = await findAllByRole('listitem')
    expect(items).toHaveLength(4)
    expect(container.querySelectorAll('svg[data-brand]')).toHaveLength(4)
    expect(container.querySelector('svg[data-brand="amex"]')).toBeInTheDocument()
    const [visa, amex, master, bare] = items
    expect(within(visa).getByText('Visa •••• 1881')).toBeInTheDocument()
    expect(within(visa).getByText(/^Expires \d\d\/\d\d$/)).toBeInTheDocument()
    expect(within(visa).getByText('Default')).toBeInTheDocument()
    expect(within(amex).getByText('Expired')).toBeInTheDocument()
    expect(within(amex).getByText('American Express •••• 0005')).toBeInTheDocument()
    expect(within(master).getByText('Expires soon')).toBeInTheDocument()
    // Braintree gave this one only brand and 4 digits: no expiry, no mark, nothing invented
    expect(within(bare).getByText('Visa •••• 4242')).toBeInTheDocument()
    expect(within(bare).queryByText(/Expires/)).toBeNull()
    expect(within(bare).queryByText('Default')).toBeNull()
    expect(within(bare).queryByText('Expired')).toBeNull()
  })

  it('never shows more of the card than its brand and last 4 digits, and says where it is kept', async () => {
    api.cards = [row(5, { brand: 'visa', last4: '1881', number: '4111111111111881', cvc: '123' })]
    const { findByText, container } = renderPage('list')
    await findByText('Visa •••• 1881')
    expect(container.textContent).not.toMatch(/4111111111111881|123/)
    expect(container.querySelector('[data-doc-section="saved-cards-trust"]')).toHaveTextContent('Your cards are kept by the payment gateway')
  })

  it('Remove is a button with text and a name that says which card', async () => {
    const { findByRole } = renderPage('list')
    const remove = await findByRole('button', { name: 'Remove Visa ending in 1881' })
    expect(remove).toHaveTextContent('Remove')
    expect(remove).toHaveAttribute('data-slot', 'button')
  })

  it('asks before removing, naming the card and saying it cannot be undone; Cancel keeps the card', async () => {
    const { findByRole, getByRole, queryByTestId } = renderPage('list')
    fireEvent.click(await findByRole('button', { name: 'Remove Visa ending in 1881' }))
    const dialog = getByRole('alertdialog', { name: 'Remove Visa ending in 1881?' })
    expect(dialog).toHaveTextContent('removed from your account')
    expect(dialog).toHaveTextContent('cannot be undone')
    expect(dialog).toHaveTextContent('add it again')
    expect(dialog).not.toHaveTextContent(/orders/i)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(queryByTestId('confirm')).toBeNull()
    expect(global.fetch.mock.calls.filter(([, options]) => options?.method === 'DELETE')).toHaveLength(0)
    expect(screen.getByText('Visa •••• 1881')).toBeInTheDocument()
  })

  it('removing deletes at the gateway, drops the card and says so', async () => {
    const { findByRole, getByRole, queryByText, container } = renderPage('list')
    fireEvent.click(await findByRole('button', { name: 'Remove American Express ending in 0005' }))
    fireEvent.click(within(getByRole('alertdialog')).getByRole('button', { name: 'Remove card' }))
    await waitFor(() => expect(queryByText('American Express •••• 0005')).toBeNull())
    const deleted = global.fetch.mock.calls.find(([, options]) => options?.method === 'DELETE')
    expect(deleted[0]).toBe('https://api.test/users/undefined/paymethods/9/paymethods/2')
    expect(container.querySelector('[role="status"]')).toHaveTextContent('Card removed')
    expect(screen.getByText('Visa •••• 1881')).toBeInTheDocument()
  })

  it('a removal that fails says so in the same window, keeps the card and Retry removes it', async () => {
    api.remove = () => answer({ error: true, result: ['Card is in use'] })
    const { findByRole, getByRole, queryByText } = renderPage('list')
    fireEvent.click(await findByRole('button', { name: 'Remove Visa ending in 1881' }))
    fireEvent.click(within(getByRole('alertdialog')).getByRole('button', { name: 'Remove card' }))
    const dialog = await waitFor(() => {
      const open = getByRole('alertdialog')
      expect(open).toHaveTextContent('We could not remove the card. Try again. Card is in use')
      return open
    })
    // it is announced where it is, as the wallet's
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Card is in use')
    expect(screen.getByText('Visa •••• 1881')).toBeInTheDocument()
    api.remove = () => answer({ error: false, result: '' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Retry' }))
    await waitFor(() => expect(queryByText('Visa •••• 1881')).toBeNull())
  })

  it('Cancel while the removal is on its way, and a failure after it, do not bring the question back', async () => {
    let answer
    api.remove = () => new Promise((resolve) => { answer = resolve })
    const { findByRole, getByRole, queryByTestId } = renderPage('list')
    fireEvent.click(await findByRole('button', { name: 'Remove Visa ending in 1881' }))
    fireEvent.click(within(getByRole('alertdialog')).getByRole('button', { name: 'Remove card' }))
    await waitFor(() => expect(global.fetch.mock.calls.some(([, options]) => options?.method === 'DELETE')).toBe(true))
    fireEvent.click(within(getByRole('alertdialog')).getByRole('button', { name: 'Cancel' }))
    expect(queryByTestId('confirm')).toBeNull()
    await act(async () => { answer({ ok: true, json: async () => ({ error: true, result: ['Late'] }) }) })
    expect(queryByTestId('confirm')).toBeNull()
    expect(screen.getByText('Visa •••• 1881')).toBeInTheDocument()
  })

  it('the empty list has Add card (and the header shows no button over it)', async () => {
    api.cards = []
    const { findByText, getAllByRole } = renderPage('list')
    expect(await findByText('You have no saved cards yet.')).toBeInTheDocument()
    expect(getAllByRole('button', { name: 'Add card' })).toHaveLength(1)
  })
})

describe('SavedCards: the wallet (wallet)', () => {
  it('each card is a control drawn as a card, named with its data; the default and the expired are told apart', async () => {
    api.cards = [VISA, AMEX, MASTER]
    const { findByRole, container } = renderPage('wallet')
    const visa = await findByRole('button', { name: /^Visa ending in 1881, Expires \d\d\/\d\d, Default$/ })
    expect(visa.closest('[data-default]')).toHaveAttribute('data-default', 'true')
    expect(visa).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: /^American Express ending in 0005, Expires \d\d\/\d\d, Expired$/ }).closest('[data-status]')).toHaveAttribute('data-status', 'expired')
    expect(screen.getByRole('button', { name: /Mastercard ending in 4444.*Expires soon/ }).closest('[data-status]')).toHaveAttribute('data-status', 'soon')
    expect(container.querySelectorAll('svg[data-brand]').length).toBeGreaterThanOrEqual(3)
  })

  it('Add card is the last, blank card of the wallet, and opens the gateway form in a layer', async () => {
    const { findByRole, container } = renderPage('wallet')
    await findByRole('button', { name: /^Visa ending in 1881/ })
    const add = screen.getByRole('button', { name: 'Add card' })
    const tiles = container.querySelectorAll('ul[aria-label="Your saved cards"] > li')
    expect(tiles[tiles.length - 1]).toContainElement(add)
    fireEvent.click(add)
    const dialog = await screen.findByRole('dialog', { name: 'Add card' })
    expect(within(dialog).getByTitle('Card form')).toHaveAttribute('src', expect.stringContaining('/views/card_form/user/'))
  })

  it('an expired card is announced on top and the notice takes to it', async () => {
    const { findByRole, container } = renderPage('wallet')
    await findByRole('button', { name: /^Visa ending in 1881/ })
    const notice = container.querySelector('[data-doc-section="saved-cards-expired"]')
    expect(notice).toHaveTextContent('American Express •••• 0005 has expired.')
    fireEvent.click(within(notice).getByRole('button', { name: 'See card' }))
    expect(screen.getByRole('button', { name: /^American Express ending in 0005/ })).toHaveAttribute('aria-pressed', 'true')
    expect(document.querySelector('[data-doc-section="saved-card-details"]')).toHaveTextContent('American Express •••• 0005')
  })

  it('beside the wallet the card in view has its own card; no "use as default" is offered', async () => {
    const { findByRole } = renderPage('wallet')
    await findByRole('button', { name: /^Visa ending in 1881/ })
    const details = document.querySelector('[data-doc-section="saved-card-details"]')
    expect(details).toHaveTextContent('Visa •••• 1881')
    expect(within(details).getByRole('button', { name: 'Remove Visa ending in 1881' })).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(/default card|use as default/i)
    fireEvent.click(screen.getByRole('button', { name: /^American Express ending in 0005/ }))
    expect(document.querySelector('[data-doc-section="saved-card-details"]')).toHaveTextContent('American Express •••• 0005')
  })

  it('removing confirms inside the card\'s own card, names the card and can be cancelled', async () => {
    const { findByRole } = renderPage('wallet')
    await findByRole('button', { name: /^Visa ending in 1881/ })
    fireEvent.click(screen.getByRole('button', { name: 'Remove Visa ending in 1881' }))
    const question = document.querySelector('[data-doc-section="saved-card-delete-confirmation"]')
    expect(question).toHaveTextContent('Remove Visa ending in 1881?')
    expect(question).toHaveTextContent('cannot be undone')
    expect(document.activeElement).toHaveTextContent('Remove Visa ending in 1881?')
    fireEvent.click(within(question).getByRole('button', { name: 'Cancel' }))
    expect(document.querySelector('[data-doc-section="saved-card-delete-confirmation"]')).toBeNull()
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Remove Visa ending in 1881' })))
    expect(global.fetch.mock.calls.filter(([, options]) => options?.method === 'DELETE')).toHaveLength(0)
  })

  it('Esc closes the question', async () => {
    const { findByRole } = renderPage('wallet')
    await findByRole('button', { name: /^Visa ending in 1881/ })
    fireEvent.click(screen.getByRole('button', { name: 'Remove Visa ending in 1881' }))
    fireEvent.keyDown(document.activeElement, { key: 'Escape' })
    expect(document.querySelector('[data-doc-section="saved-card-delete-confirmation"]')).toBeNull()
  })

  it('a removal that fails says so in the card\'s card and Retry removes it', async () => {
    api.remove = () => answer({ error: true, result: ['No'] })
    const { findByRole } = renderPage('wallet')
    await findByRole('button', { name: /^Visa ending in 1881/ })
    fireEvent.click(screen.getByRole('button', { name: 'Remove Visa ending in 1881' }))
    fireEvent.click(screen.getByRole('button', { name: 'Remove card' }))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('We could not remove the card. Try again. No'))
    api.remove = () => answer({ error: false, result: '' })
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: /^Visa ending in 1881/ })).toBeNull())
    expect(screen.getByRole('button', { name: /^American Express ending in 0005/ })).toBeInTheDocument()
  })

  it('on a phone a card opens a sheet with its card, and closing it returns the focus to the card', async () => {
    screenSize.width = 390
    const { findByRole } = renderPage('wallet')
    const visa = await findByRole('button', { name: /^Visa ending in 1881/ })
    expect(visa).toHaveAttribute('aria-pressed', 'false')
    expect(document.querySelector('[data-doc-section="saved-card-details"]')).toBeNull()
    fireEvent.click(visa)
    const sheet = await screen.findByRole('dialog', { name: 'Card details' })
    expect(within(sheet).getByRole('button', { name: 'Remove Visa ending in 1881' })).toBeInTheDocument()
    fireEvent.click(within(sheet).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(document.activeElement).toBe(visa))
  })
})

describe.each(['list', 'wallet'])('SavedCards (%s): the states', (template) => {
  it('asking the gateway again (Retry) never flashes the empty state while the cards are not known', async () => {
    gateway.value = { status: 'error', gateway: null, paymethodId: null, isAvailable: true, loading: false, error: true, retry: gateway.retry }
    const { findByText, rerender, container } = renderPage(template)
    await findByText('We could not load your cards.')
    // the gateway answers again, the list of cards has not
    let release
    api.list = () => new Promise((resolve) => { release = resolve })
    // every node that is ever drawn while it asks (a flash lasts one render: only the DOM's own record shows it)
    const drawn = []
    const watch = new MutationObserver((records) => records.forEach((record) => record.addedNodes.forEach((node) => drawn.push(node.textContent))))
    watch.observe(document.body, { childList: true, subtree: true })
    gateway.value = { ...READY, status: 'loading', loading: true, isAvailable: false, gateway: null, retry: gateway.retry }
    rerender(<SavedCards />)
    gateway.value = { ...READY, retry: gateway.retry }
    rerender(<SavedCards />)
    watch.takeRecords().forEach((record) => record.addedNodes.forEach((node) => drawn.push(node.textContent)))
    watch.disconnect()
    expect(drawn.join('|')).not.toContain('You have no saved cards yet.')
    expect(container.querySelector('[data-doc-state="loading"]')).toBeInTheDocument()
    expect(screen.queryByText('You have no saved cards yet.')).toBeNull()
    await act(async () => { release({ ok: true, json: async () => ({ error: false, result: [VISA] }) }) })
    await waitFor(() => expect(container.querySelector('[data-doc-state="ready"]')).toBeInTheDocument())
  })

  it('loading shows the skeleton and no cards', () => {
    gateway.value = { ...READY, status: 'loading', loading: true, isAvailable: false, gateway: null }
    const { container } = renderPage(template)
    expect(container.querySelector('[data-doc-state="loading"]')).toBeInTheDocument()
    expect(screen.getAllByTestId('skeleton').length).toBeGreaterThan(0)
  })

  it('a store that does not save cards says so and offers nothing to retry or add', async () => {
    gateway.value = { status: 'unavailable', gateway: null, paymethodId: null, isAvailable: false, loading: false, error: false, retry: gateway.retry }
    const { container, queryByRole, findByText } = renderPage(template)
    expect(await findByText('This store does not save cards. You will enter your card each time you pay.')).toBeInTheDocument()
    expect(container.querySelector('[data-doc-state="unavailable"]')).toBeInTheDocument()
    expect(queryByRole('button', { name: 'Retry' })).toBeNull()
    expect(queryByRole('button', { name: 'Add card' })).toBeNull()
  })

  it('a gateway that failed to answer is an error with Retry (not "not available"), and Retry asks again', async () => {
    gateway.value = { status: 'error', gateway: null, paymethodId: null, isAvailable: true, loading: false, error: true, retry: gateway.retry }
    const { container, findByText, getByRole } = renderPage(template)
    expect(await findByText('We could not load your cards.')).toBeInTheDocument()
    expect(container.querySelector('[data-doc-state="error"]')).toBeInTheDocument()
    expect(container.textContent).not.toMatch(/does not save cards/)
    fireEvent.click(getByRole('button', { name: 'Retry' }))
    expect(gateway.retry).toHaveBeenCalledTimes(1)
  })

  it('a list that fails to load is an error with Retry, and Retry loads it again', async () => {
    api.list = () => answer({ error: true, result: ['Down'] })
    const { container, findByText, getByRole } = renderPage(template)
    expect(await findByText('We could not load your cards.')).toBeInTheDocument()
    expect(container.querySelector('[data-doc-state="error"]')).toBeInTheDocument()
    api.list = null
    fireEvent.click(getByRole('button', { name: 'Retry' }))
    await waitFor(() => expect(screen.getAllByText(/Visa/).length).toBeGreaterThan(0))
    expect(gateway.retry).not.toHaveBeenCalled()
  })

  it('no cards: the empty state with Add card, which opens the gateway form', async () => {
    api.cards = []
    const { findByText, getByRole, container } = renderPage(template)
    expect(await findByText('You have no saved cards yet.')).toBeInTheDocument()
    expect(container.querySelector('[data-doc-state="empty"]')).toBeInTheDocument()
    fireEvent.click(getByRole('button', { name: 'Add card' }))
    expect(await screen.findByRole('dialog', { name: 'Add card' })).toBeInTheDocument()
  })

  it('one card and many cards both draw', async () => {
    api.cards = [VISA]
    const one = renderPage(template)
    await one.findAllByText(/Visa/)
    one.unmount()
    api.cards = Array.from({ length: 8 }, (_, i) => row(20 + i, { brand: 'visa', last4: String(1000 + i) }))
    renderPage(template)
    await waitFor(() => expect(document.querySelectorAll('[data-doc-control="saved-card-item"]')).toHaveLength(8))
  })
})
