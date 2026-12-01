import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { useEvent } from '~components/contexts/EventContext'
import { useToast } from '~components/contexts/ToastContext'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { GiveBlock, MineBlock, RedeemBlock, formatGiftCode } from '../parts/GiftCards'

// The gift cards of the wallet page, with the submodule's real controllers (redeem, purchase, send, the list of the ones
// bought) and the API answered by a stand-in. No real gift card, order or customer: every answer is made here.

vi.mock('react-loading-skeleton/dist/skeleton.css', () => ({}))
vi.mock('~components/contexts/WebsocketContext', () => ({ useWebsocket: () => null }))
vi.mock('~components/contexts/ApiContext', () => ({ useApi: () => [{ root: 'https://api.ordering.test', appId: 'app', appInternalName: 'web' }] }))
const order = vi.hoisted(() => ({ addProduct: vi.fn(), removeProduct: vi.fn(), carts: {} }))
vi.mock('~components/contexts/OrderContext', () => ({
  useOrder: () => [{ carts: order.carts, options: { type: 1 } }, { addProduct: order.addProduct, removeProduct: order.removeProduct }]
}))

const api = vi.hoisted(() => ({ routes: [], calls: [] }))
const json = (body) => Promise.resolve({ json: async () => body })

beforeEach(() => {
  api.calls = []
  api.routes = []
  order.addProduct = vi.fn(async () => ({ error: false, result: { uuid: 'cart-1' } }))
  order.removeProduct = vi.fn()
  order.carts = {}
  vi.stubGlobal('fetch', vi.fn((url, options = {}) => {
    const path = String(url).replace('https://api.ordering.test', '')
    api.calls.push({ path, method: options.method || 'GET', body: options.body ? JSON.parse(options.body) : null })
    const route = api.routes.find(([method, pattern]) => method === (options.method || 'GET') && pattern.test(path))
    return json(route ? route[2](path) : { error: true, result: ['Unexpected request'] })
  }))
})
afterEach(() => vi.unstubAllGlobals())

const on = (method, pattern, answer) => api.routes.unshift([method, pattern, typeof answer === 'function' ? answer : () => answer])
const ok = (result, extra) => ({ error: false, result, ...extra })

describe('formatGiftCode', () => {
  it('groups the code by four, in capitals, and drops what is not a letter or a digit', () => {
    expect(formatGiftCode('abcd1234efgh')).toBe('ABCD-1234-EFGH')
    expect(formatGiftCode('ab-cd 12')).toBe('ABCD-12')
    expect(formatGiftCode('')).toBe('')
    expect(formatGiftCode(undefined)).toBe('')
  })
})

describe('redeem a gift card, in the page', () => {
  const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } })

  it('names what is missing and sends nothing', async () => {
    renderWithProviders(<RedeemBlock />)
    fireEvent.click(screen.getByRole('button', { name: 'Apply to your balance' }))
    const code = screen.getByLabelText('Gift card code')
    expect(code).toHaveFocus()
    expect(code).toHaveAttribute('aria-invalid', 'true')
    expect(code).toHaveAccessibleDescription('Enter the code of the gift card.')
    expect(screen.getByText('Enter the password of the gift card.')).toBeInTheDocument()
    expect(api.calls).toEqual([])
    // typing clears the error of that field
    type('Gift card code', 'abcd')
    expect(screen.queryByText('Enter the code of the gift card.')).toBeNull()
  })

  it('formats the code as it is typed, sends the code and the password, says what was redeemed and tells the page', async () => {
    on('POST', /\/gift_cards\/redeem$/, ok({ type: 'cash', amount: 5, author: { name: 'Ana', lastname: 'Perez' }, title: 'Happy birthday', message: 'Enjoy!' }))
    renderWithProviders(<RedeemBlock />)
    type('Gift card code', 'gift7q4m2kxd')
    expect(screen.getByLabelText('Gift card code')).toHaveValue('GIFT-7Q4M-2KXD')
    type('Gift card password', 'feliz2026')
    fireEvent.click(screen.getByRole('button', { name: 'Apply to your balance' }))

    expect(await screen.findByText('You redeemed $5 from Ana Perez. It is in your wallet now.')).toBeInTheDocument()
    expect(screen.getByText('Happy birthday')).toBeInTheDocument()
    expect(screen.getByText('Enjoy!')).toBeInTheDocument()
    expect(api.calls).toEqual([{ path: '/gift_cards/redeem', method: 'POST', body: { code: 'GIFT-7Q4M-2KXD', password: 'feliz2026' } }])
    // the balance rises because the wallet listens to this event
    expect(useEvent()[0].emit).toHaveBeenCalledWith('gift_card_redeemed')
    // the fields are free for the next card, and typing again takes the message away
    expect(screen.getByLabelText('Gift card code')).toHaveValue('')
    expect(screen.getByLabelText('Gift card password')).toHaveValue('')
    type('Gift card code', 'x')
    expect(screen.queryByText(/You redeemed/)).toBeNull()
  })

  it('a card that does not match says what the API says, in the form, and keeps what was typed', async () => {
    on('POST', /\/gift_cards\/redeem$/, { error: true, result: ['The gift card code or password is invalid'] })
    renderWithProviders(<RedeemBlock />)
    type('Gift card code', 'ABCD1234EFGH')
    type('Gift card password', 'nope')
    fireEvent.click(screen.getByRole('button', { name: 'Apply to your balance' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('The gift card code or password is invalid')
    expect(screen.getByLabelText('Gift card code')).toHaveValue('ABCD-1234-EFGH')
    expect(useEvent()[0].emit).not.toHaveBeenCalledWith('gift_card_redeemed')
  })

  it('an error with no text still says what to check', async () => {
    on('POST', /\/gift_cards\/redeem$/, { error: true, result: [] })
    renderWithProviders(<RedeemBlock />)
    type('Gift card code', 'ABCD1234EFGH')
    type('Gift card password', 'nope')
    fireEvent.click(screen.getByRole('button', { name: 'Apply to your balance' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Check the code and the password and try again.')
  })

  it('on a phone it folds under its title, open when the link to the gift cards lands on it', () => {
    const view = renderWithProviders(<RedeemBlock fold />)
    const toggle = screen.getByRole('button', { name: 'Redeem a gift card' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(document.getElementById(toggle.getAttribute('aria-controls'))).not.toBeVisible()
    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByLabelText('Gift card code')).toBeVisible()
    view.unmount()
    renderWithProviders(<RedeemBlock fold open />)
    expect(screen.getByRole('button', { name: 'Redeem a gift card' })).toHaveAttribute('aria-expanded', 'true')
  })
})

describe('give a gift card: the purchase of today', () => {
  const products = [
    { id: 3, name: 'Gift $25', price: 25 },
    { id: 1, name: 'Gift $5', price: 5 },
    { id: 4, name: 'Promo gift', price: 25 },
    { id: 2, name: 'Gift $10', price: 10 }
  ]

  it('amounts from the least, the ones of the same amount told apart by name; the button buys the one chosen and goes to checkout', async () => {
    on('GET', /\/platform_products/, ok(products))
    renderWithProviders(<GiveBlock />)
    const group = await screen.findByRole('group', { name: 'Choose the amount of the gift card' })
    const chips = within(group).getAllByRole('button')
    expect(chips.map((chip) => chip.textContent)).toEqual(['$5', '$10', '$25Gift $25', '$25Promo gift'])
    expect(chips[0]).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(chips[3])
    expect(chips[3]).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'Buy a $25 gift card' }))
    await waitFor(() => expect(order.addProduct).toHaveBeenCalledWith({ id: 4, quantity: 1 }, null, null, true))
    await waitFor(() => expect(useEvent()[0].emit).toHaveBeenCalledWith('go_to_page', { page: 'checkout', params: { cartUuid: 'cart-1' } }))
    expect(api.calls[0].path).toMatch(/type.*gift_card/)
  })

  it('the purchase is busy while the card goes to the cart: a second click adds nothing', async () => {
    on('GET', /\/platform_products/, ok(products))
    let finish
    order.addProduct = vi.fn(() => new Promise((resolve) => { finish = () => resolve({ error: false, result: { uuid: 'cart-1' } }) }))
    renderWithProviders(<GiveBlock />)
    const buy = await screen.findByRole('button', { name: 'Buy a $5 gift card' })
    fireEvent.click(buy)
    await waitFor(() => expect(buy).toHaveAttribute('aria-busy', 'true'))
    fireEvent.click(buy)
    expect(order.addProduct).toHaveBeenCalledTimes(1)
    await act(async () => { finish() })
    await waitFor(() => expect(buy).not.toHaveAttribute('aria-busy', 'true'))
    expect(useEvent()[0].emit).toHaveBeenCalledWith('go_to_page', { page: 'checkout', params: { cartUuid: 'cart-1' } })
  })

  it('no gift cards for sale says so', async () => {
    on('GET', /\/platform_products/, ok([]))
    renderWithProviders(<GiveBlock />)
    expect(await screen.findByText('No gift cards available right now')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Buy/ })).toBeNull()
  })
})

describe('the ones you bought: send and resend', () => {
  const card = (id, status, price = 10) => ({ id, status, created_at: '2026-11-02 10:00:00', order_product: { name: `Gift $${price}`, price, order_id: 100 + id } })
  const page = (list) => ok(list, { pagination: { current_page: 1, page_size: 10, total_pages: 1, total: list.length } })

  it('Send for the one not sent, Resend for the one sent and nothing for the one redeemed', async () => {
    on('GET', /\/gift_cards\?/, page([card(5, 'pending', 10), card(6, 'sent', 25), card(7, 'activated', 50)]))
    renderWithProviders(<MineBlock />)
    expect(await screen.findByRole('button', { name: 'Send the $10 gift card' })).toHaveTextContent('Send')
    expect(screen.getByRole('button', { name: 'Resend the $25 gift card' })).toHaveTextContent('Resend')
    expect(screen.queryByRole('button', { name: /\$50/ })).toBeNull()
    expect(screen.getByText(/Gift \$50 · .* · Redeemed/)).toBeInTheDocument()
  })

  it('opens the form of today in the row, needs an email, sends it to that card and closes; Esc closes it', async () => {
    let sent = false
    on('GET', /\/gift_cards\?/, () => page([card(5, sent ? 'sent' : 'pending', 10)]))
    on('POST', /\/gift_cards\/5\/send$/, () => { sent = true; return ok({ id: 5 }) })
    renderWithProviders(<MineBlock />)
    const open = await screen.findByRole('button', { name: 'Send the $10 gift card' })
    fireEvent.click(open)
    expect(open).toHaveAttribute('aria-expanded', 'true')
    const form = screen.getByRole('form', { name: 'Send the $10 gift card' })
    expect(within(form).getByLabelText('To')).toHaveFocus()
    // Esc closes it, the focus goes back to its button
    fireEvent.keyDown(within(form).getByLabelText('To'), { key: 'Escape' })
    expect(screen.queryByRole('form')).toBeNull()
    await waitFor(() => expect(open).toHaveFocus())

    fireEvent.click(open)
    fireEvent.click(screen.getByRole('button', { name: 'Send gift card' }))
    expect(screen.getByLabelText('To')).toHaveAttribute('aria-invalid', 'true')
    expect(api.calls.filter((call) => call.method === 'POST')).toEqual([])

    fireEvent.change(screen.getByLabelText('To'), { target: { value: ' mom@example.com ' } })
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Mom' } })
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'For you' } })
    fireEvent.change(screen.getByLabelText('Messages'), { target: { value: 'Enjoy' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send gift card' }))
    await waitFor(() => expect(screen.queryByRole('form')).toBeNull())
    expect(api.calls.filter((call) => call.method === 'POST')).toEqual([
      { path: '/gift_cards/5/send', method: 'POST', body: { email: 'mom@example.com', user_name: 'Mom', title: 'For you', message: 'Enjoy' } }
    ])
    // the list asks again: the card is now "Sent" and can be sent again
    expect(await screen.findByRole('button', { name: 'Resend the $10 gift card' })).toBeInTheDocument()
    expect(useToast()[1].showToast).toHaveBeenCalledWith('success', 'The gift card sent')
  })

  it('a send that fails keeps the form open', async () => {
    on('GET', /\/gift_cards\?/, page([card(5, 'pending')]))
    on('POST', /\/gift_cards\/5\/send$/, { error: true, result: ['Invalid email'] })
    renderWithProviders(<MineBlock />)
    fireEvent.click(await screen.findByRole('button', { name: 'Send the $10 gift card' }))
    fireEvent.change(screen.getByLabelText('To'), { target: { value: 'nobody' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send gift card' }))
    await waitFor(() => expect(useToast()[1].showToast).toHaveBeenCalledWith('error', 'Invalid email'))
    expect(screen.getByRole('form')).toBeInTheDocument()
  })

  it('shows more when the list has more pages, an empty list says so and an error retries', async () => {
    on('GET', /\/gift_cards\?/, ok([card(1, 'pending')], { pagination: { current_page: 1, page_size: 1, total_pages: 2, total: 2 } }))
    const view = renderWithProviders(<MineBlock />)
    await screen.findByRole('button', { name: 'Send the $10 gift card' })
    on('GET', /\/gift_cards\?.*page=2/, ok([card(2, 'sent', 25)], { pagination: { current_page: 2, page_size: 1, total_pages: 2, total: 2 } }))
    fireEvent.click(screen.getByRole('button', { name: 'Show more' }))
    expect(await screen.findByRole('button', { name: 'Resend the $25 gift card' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull()
    view.unmount()

    api.routes = []
    on('GET', /\/gift_cards\?/, page([]))
    const empty = renderWithProviders(<MineBlock />)
    expect(await screen.findByText('You have not bought any gift cards yet.')).toBeInTheDocument()
    empty.unmount()

    api.routes = []
    on('GET', /\/gift_cards\?/, { error: true, result: ['boom'] })
    renderWithProviders(<MineBlock />)
    expect(await screen.findByRole('alert')).toHaveTextContent('We could not load your gift cards.')
    on('GET', /\/gift_cards\?/, page([card(9, 'pending')]))
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Retry' })) })
    expect(await screen.findByRole('button', { name: 'Send the $10 gift card' })).toBeInTheDocument()
  })
})
