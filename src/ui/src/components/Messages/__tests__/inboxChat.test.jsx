import React from 'react'
import { fireEvent, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { mockFetch, renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { activeOrder, pastOrder } from '../../__tests__/helpers/ordersTestMocks'
import { Messages } from '../index'

// The chat of the messages page (`inbox`), with the real controller of the SDK: it reads as a chat (one date for each
// day, no names inside the bubbles, the order's events in one line), it sends through the SDK and an ended order
// offers the order and help.

vi.mock('~components/contexts/ApiContext', () => ({
  useApi: () => [{ root: 'https://api.ordering.test', appId: 'app', appInternalName: 'website' }]
}))
vi.mock('~components/contexts/SessionContext', () => ({
  useSession: () => [{ auth: true, user: { id: 7 }, token: 'token' }]
}))
// the day of a date and the time of it, as the site's own formats would give them
vi.mock('~components/contexts/UtilsContext', () => ({
  useUtils: () => [{ parseDate: (value) => String(value).slice(0, 10), parseTime: (value) => String(value).slice(11, 16), optimizeImage: (url) => url, timeFormat: 'HH:mm' }]
}))
vi.mock('~components/contexts/WebsocketContext', () => {
  const socket = { on: vi.fn(), off: vi.fn(), getId: () => 'socket-id' }
  return { useWebsocket: () => socket }
})

const mine = { id: 1, type: 2, can_see: '0,2,3', author_id: 7, author: { id: 7, name: 'Ana', level: 3 }, comment: 'Can you cut it in 8?', created_at: '2026-08-10 15:10:00' }
const theirs = { id: 2, type: 2, can_see: '0,2,3', author_id: 9, author: { id: 9, name: 'Kitchen', level: 2 }, comment: 'Of course', created_at: '2026-08-10 15:12:00' }
const driverSays = { id: 3, type: 2, can_see: '0,3,4', author_id: 11, author: { id: 11, name: 'Tom', level: 4 }, comment: 'I am outside', created_at: '2026-08-11 19:58:00' }
const event = { id: 4, type: 1, change: { attribute: 'status', old: 0, new: 7 }, created_at: '2026-08-10 15:11:00' }
const nextDay = { ...theirs, id: 5, comment: 'Ready at 8', created_at: '2026-08-11 09:00:00' }

const renderChat = (props = {}) => {
  const setMessages = vi.fn()
  const view = renderWithProviders(
    <Messages
      orderId={activeOrder.id}
      order={activeOrder}
      messages={{ loading: false, messages: [mine, event, theirs, nextDay, driverSays] }}
      setMessages={setMessages}
      readMessages={vi.fn()}
      profileMessages
      inbox
      business
      {...props}
    />
  )
  return { ...view, setMessages }
}

describe('the inbox chat', () => {
  it('reads as a chat: a date for each day, the customer on one side and no names in the bubbles', () => {
    const { getAllByText, getByText, queryByText } = renderChat()
    // three messages of the 10th and one of the 11th: two dates, not one for each message
    expect(getAllByText(/^2026-08-1\d$/).map((date) => date.textContent)).toEqual(['2026-08-10', '2026-08-11'])
    expect(getByText('Can you cut it in 8?')).toBeInTheDocument()
    expect(getByText('Ready at 8')).toBeInTheDocument()
    expect(queryByText(/\(Customer\)|\(Business\)/)).toBeNull()
    expect(queryByText('Ana')).toBeNull()
  })

  it('shows only the conversation that is chosen (the store\'s or the driver\'s)', () => {
    const store = renderChat()
    expect(store.queryByText('I am outside')).toBeNull()
    store.unmount()
    const driver = renderChat({ business: false, driver: true })
    expect(driver.getByText('I am outside')).toBeInTheDocument()
    expect(driver.queryByText('Of course')).toBeNull()
  })

  it('tells the order\'s events in one line, not in a bubble', () => {
    const { getByText } = renderChat()
    const line = getByText(/Order .*Status.*:/)
    expect(line.tagName).toBe('P')
    expect(line.textContent).not.toMatch(/\n/)
  })

  it('sends through the SDK: a POST of the order\'s messages with what was typed', async () => {
    const sent = { id: 99, comment: 'On my way' }
    mockFetch({ error: false, result: sent })
    const view = renderChat()
    fireEvent.change(view.getByPlaceholderText('Type your message here'), { target: { value: 'On my way' } })
    fireEvent.click(view.getByRole('button', { name: 'Send message' }))
    await waitFor(() => expect(view.setMessages).toHaveBeenCalled())
    const [url, init] = global.fetch.mock.calls[0]
    expect(url).toBe(`https://api.ordering.test/orders/${activeOrder.id}/messages`)
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body)).toMatchObject({ comment: 'On my way', type: 2 })
  })

  it('send keeps its look with an empty field: it asks for the text and sends nothing', () => {
    mockFetch({ error: false, result: {} })
    const view = renderChat()
    const send = view.getByRole('button', { name: 'Send message' })
    expect(send).not.toBeDisabled()
    expect(send).toHaveAttribute('aria-disabled', 'true')
    fireEvent.click(send)
    expect(global.fetch).not.toHaveBeenCalled()
    expect(view.getByPlaceholderText('Type your message here')).toHaveFocus()
  })

  it('an ended order: the notice with the order and help, no composer', () => {
    const onViewOrder = vi.fn()
    const onHelp = vi.fn()
    const view = renderChat({ order: pastOrder, onViewOrder, onHelp })
    expect(view.container.querySelector('[data-doc-section="messages-ended-notice"]')).toBeInTheDocument()
    expect(view.container.querySelector('[data-doc-section="messages-composer"]')).toBeNull()
    fireEvent.click(view.getByRole('button', { name: 'View Order' }))
    fireEvent.click(view.getByRole('button', { name: 'Get help' }))
    expect(onViewOrder).toHaveBeenCalledTimes(1)
    expect(onHelp).toHaveBeenCalledTimes(1)
  })

  it('the chat of the order\'s page (without inbox) is the one it was', () => {
    const view = renderChat({ inbox: false })
    expect(view.container.querySelector('[data-doc-section="order-messages"]')).toBeInTheDocument()
  })
})
