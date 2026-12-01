import React from 'react'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, waitFor, within } from '@testing-library/react'
import { whenLoaded } from '../../AddressList/__tests__/loadableNow'
import { CONTACT, lastOrder, resetWorld, world } from './helpWorld'
import { helpTheme, renderHelp } from './helpRender'

// the help page in its design `center` (the default): a search, the last order, the topics as an accordion and the
// contact, over the real page, router, sections and theme; only the session, the CMS pages, the last order and the event bus
// are the test's.

vi.unmock('~ui/utils')
vi.mock('@loadable/component', async () => ({ default: (await import('../../AddressList/__tests__/loadableNow')).loadableNow }))
vi.mock('~components/contexts/SessionContext', async () => {
  const { world: state } = await import('./helpWorld')
  const guest = [{ auth: false, user: {}, token: null }, { login: vi.fn() }]
  const user = [{ auth: true, user: { id: 7 }, token: 'token' }, { login: vi.fn() }]
  return { useSession: () => (state.auth ? user : guest) }
})
vi.mock('~components/contexts/ApiContext', async () => {
  const { pagesApi: api } = await import('./helpWorld')
  const tuple = [api, {}]
  return { useApi: () => tuple }
})
vi.mock('~components/contexts/EventContext', async () => {
  const { world: state } = await import('./helpWorld')
  const tuple = [{ emit: (...args) => state.emit(...args), on: vi.fn(), off: vi.fn() }]
  return { useEvent: () => tuple }
})
vi.mock('~components/components/OrderList', async () => {
  const { world: state } = await import('./helpWorld')
  return {
    OrderList: ({ UIComponent, ...rest }) => <UIComponent orderList={{ loading: false, orders: state.order ? [state.order] : [] }} {...rest} />
  }
})
vi.mock('../../Favorite/FavoriteAuthDialog', () => ({
  default: ({ onClose }) => <div data-testid='login-dialog'><button type='button' onClick={onClose}>Close login</button></div>
}))

beforeAll(() => whenLoaded())
beforeEach(() => resetWorld({ order: lastOrder }))

const center = (options) => helpTheme('center', options)
const where = (utils) => utils.getByTestId('where').textContent
const button = (utils, n) => utils.container.querySelector(`[data-doc-control="help-topic-${n}"]`)
// the search is a field that opens its own screen : type there and press Enter, which closes the screen
const field = (utils) => utils.getByRole('textbox')
const openSearch = async (utils) => {
  fireEvent.click(field(utils))
  return utils.findByRole('searchbox')
}
const search = async (utils, value) => {
  const input = await openSearch(utils)
  fireEvent.change(input, { target: { value } })
  fireEvent.submit(input.closest('form'))
  await waitFor(() => expect(utils.queryByRole('searchbox')).not.toBeInTheDocument())
}

describe('help, center: the page', () => {
  it('is the default: the question, the search, the topics closed, the order and the contact when the site gave one', () => {
    const utils = renderHelp(center({ contact: CONTACT }))
    expect(utils.getByRole('heading', { level: 1 })).toHaveTextContent('How can we help?')
    expect(field(utils)).toHaveAccessibleName('Search help')
    expect(utils.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual(['Your order', 'Topics', 'Still need help?'])
    expect([1, 2, 3].map((n) => button(utils, n).getAttribute('aria-expanded'))).toEqual(['false', 'false', 'false'])
    expect(world.asked).toEqual([])
  })

  it('a theme that saved nothing is the center', () => {
    const utils = renderHelp(helpTheme(undefined))
    expect(utils.getByText('How can we help?')).toBeInTheDocument()
  })

  it('the last order: its store, number, date, status, items and total, with "Message the store" as the main action', () => {
    const utils = renderHelp(center())
    const card = utils.container.querySelector('[data-doc-section="help-last-order"]')
    expect(card).toHaveTextContent('Corner Store')
    expect(card).toHaveTextContent('Order no. 48213 · 2026-11-20 10:00:00')
    expect(card).toHaveTextContent('3 items · $25')
    expect(Array.from(card.querySelectorAll('button')).map((el) => el.textContent)).toEqual(['Message the store', 'View Order'])
    fireEvent.click(within(card).getByText('Message the store'))
    expect(world.emit).toHaveBeenCalledWith('go_to_page', { page: 'messages' })
    fireEvent.click(within(card).getByText('View Order'))
    expect(world.emit).toHaveBeenCalledWith('go_to_page', { page: 'order_detail', params: { orderId: 'uuid-48213' } })
  })

  it('what the theme hides in an order\'s card stays hidden', () => {
    const utils = renderHelp(center({ mutate: (values) => { values.visibility['orders.total'] = false; values.visibility['orders.order_number'] = false; return values } }))
    const card = utils.container.querySelector('[data-doc-section="help-last-order"]')
    expect(card).not.toHaveTextContent('$25')
    expect(card).not.toHaveTextContent('48213')
  })

  it('a customer without orders sees no "Your order"; without a session, a line to log in that opens the login window', () => {
    resetWorld({ order: null })
    expect(renderHelp(center()).queryByText('Your order')).not.toBeInTheDocument()

    resetWorld({ auth: false, order: lastOrder })
    const utils = renderHelp(center())
    expect(world.orderListProps).toBeNull()
    expect(utils.getByText('A problem with an order?')).toBeInTheDocument()
    expect(utils.queryByText('Message the store')).not.toBeInTheDocument()
    fireEvent.click(utils.getByRole('button', { name: 'Login' }))
    expect(utils.getByTestId('login-dialog')).toBeInTheDocument()
    fireEvent.click(utils.getByText('Close login'))
    expect(utils.queryByTestId('login-dialog')).not.toBeInTheDocument()
  })

  it('the contact: a row each, hidden when the phone, the email and the hours are empty', () => {
    const empty = renderHelp(center())
    expect(empty.queryByText('Still need help?')).not.toBeInTheDocument()
    expect(empty.queryByText('Contact')).not.toBeInTheDocument()
    empty.unmount()
    const only = renderHelp(center({ contact: { email: ' help@store.test ' } }))
    expect(only.getByRole('link', { name: /Send an email/ })).toHaveAttribute('href', 'mailto:help@store.test')
    expect(only.queryByRole('link', { name: /Call/ })).not.toBeInTheDocument()
    expect(only.queryByText('Hours')).not.toBeInTheDocument()
  })

  it('a theme without an order of its own paints the customer\'s order first, then the topics and the contact', () => {
    const utils = renderHelp(center({ contact: CONTACT }))
    expect(utils.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual(['Your order', 'Topics', 'Still need help?'])
  })

  it('a theme that saved an order or a visibility of its own keeps it', () => {
    const headings = (utils) => utils.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)
    const own = renderHelp(center({ contact: CONTACT, sections: [['help_topics'], ['contact'], ['last_order']] }))
    expect(headings(own)).toEqual(['Topics', 'Still need help?', 'Your order'])
    own.unmount()
    // what it hides stays hidden, in the order it saved
    const hidden = renderHelp(center({ contact: CONTACT, sections: [['help_topics'], ['last_order'], ['contact', false]] }))
    expect(headings(hidden)).toEqual(['Topics', 'Your order'])
    hidden.unmount()
    // a list equal to the schema's is the default: the customer's order first
    const same = renderHelp(center({ contact: CONTACT, sections: [['help_topics'], ['last_order'], ['contact']] }))
    expect(headings(same)).toEqual(['Your order', 'Topics', 'Still need help?'])
  })

  it('shows, hides and orders its sections as the theme says (pages.help)', () => {
    const headings = (utils) => utils.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)
    const ordered = renderHelp(center({ contact: CONTACT, sections: [['last_order'], ['contact'], ['help_topics']] }))
    expect(headings(ordered)).toEqual(['Your order', 'Still need help?', 'Topics'])
    ordered.unmount()
    const hidden = renderHelp(center({ contact: CONTACT, sections: [['help_topics', false], ['last_order'], ['contact', false]] }))
    expect(headings(hidden)).toEqual(['Your order'])
  })
})

describe('help, center: the topics as an accordion', () => {
  it('a button opens its topic in place and closes it again; its text is the page without the owner\'s styles', async () => {
    const utils = renderHelp(center())
    fireEvent.click(button(utils, 1))
    expect(button(utils, 1)).toHaveAttribute('aria-expanded', 'true')
    const panel = document.getElementById(button(utils, 1).getAttribute('aria-controls'))
    expect(panel).toHaveAttribute('role', 'region')
    expect(panel).toHaveAccessibleName('Help with an order')
    expect(within(panel).getByRole('status')).toHaveTextContent('Loading the topic…')
    await waitFor(() => expect(within(panel).getByText('Late orders')).toBeInTheDocument())
    expect(panel.querySelector('[data-doc-section="help-topic-body"]').querySelector('style, script, [style], [class]')).toBeNull()
    expect(where(utils)).toBe('/help')

    fireEvent.click(button(utils, 1))
    expect(button(utils, 1)).toHaveAttribute('aria-expanded', 'false')
    expect(panel).not.toBeInTheDocument()
    // opening it again does not ask for the page again
    fireEvent.click(button(utils, 1))
    await waitFor(() => expect(utils.getByText('Late orders')).toBeInTheDocument())
    expect(world.asked).toEqual(['helpOrder'])
  })

  it('a topic that does not load says so with Retry, and one without text offers the contact', async () => {
    world.failing.add('helpAccountAndPayment')
    world.missing.add('helpOrderingGuide')
    const utils = renderHelp(center({ contact: CONTACT }))
    fireEvent.click(button(utils, 2))
    await waitFor(() => expect(utils.getByRole('alert')).toHaveTextContent('We couldn’t load this topic'))
    world.failing.clear()
    fireEvent.click(utils.getByRole('button', { name: 'Retry' }))
    await waitFor(() => expect(utils.getByText('Pay with a saved card or with cash.')).toBeInTheDocument())

    fireEvent.click(button(utils, 3))
    await waitFor(() => expect(utils.getByText('This topic has no information yet')).toBeInTheDocument())
    fireEvent.click(utils.getByRole('button', { name: 'Write to us' }))
    await waitFor(() => expect(utils.getByRole('heading', { name: 'Still need help?' })).toHaveFocus())
  })

  it('an anchor opens its topic: /help#guide; /help/guide leads to it', async () => {
    const anchored = renderHelp(center(), '/help#guide')
    await waitFor(() => expect(button(anchored, 3)).toHaveAttribute('aria-expanded', 'true'))
    expect(button(anchored, 1)).toHaveAttribute('aria-expanded', 'false')
    await waitFor(() => expect(anchored.getByText('Pick a store, add your dishes and pay.')).toBeInTheDocument())
    anchored.unmount()

    const old = renderHelp(center(), '/help/account')
    expect(where(old)).toBe('/help#account')
    await waitFor(() => expect(button(old, 2)).toHaveAttribute('aria-expanded', 'true'))
  })
})

describe('help, center: the search', () => {
  it('looks in the three topics from two characters on, marks the phrase and says how many results there are', async () => {
    const utils = renderHelp(center())
    // one character is not a search: the page keeps its sections
    await search(utils, 'p')
    expect(utils.getByText('Topics')).toBeInTheDocument()
    await search(utils, 'card')
    await waitFor(() => expect(utils.getByRole('status')).toHaveTextContent('1 result for “card”'))
    expect(world.asked.sort()).toEqual(['helpAccountAndPayment', 'helpOrder', 'helpOrderingGuide'])
    const result = utils.container.querySelector('[data-doc-control="help-result-2"]')
    expect(result).toHaveTextContent('Account and Payment Options')
    expect(result.querySelector('mark')).toHaveTextContent('card')
    // the sections give way to the results
    expect(utils.queryByText('Topics')).not.toBeInTheDocument()
  })

  it('finds it without capitals or accents, in a topic\'s name too, and in the plural', async () => {
    const utils = renderHelp(center())
    await search(utils, 'GUIDE')
    expect(utils.container.querySelector('[data-doc-control="help-result-3"] mark')).toHaveTextContent('Guide')
    await search(utils, 'ORDERS')
    await waitFor(() => expect(utils.getByRole('status')).toHaveTextContent('1 result'))
    expect(utils.container.querySelector('[data-doc-control="help-result-1"]')).toBeInTheDocument()
  })

  it('nothing found says so and leads to the contact', async () => {
    const utils = renderHelp(center({ contact: CONTACT }))
    await search(utils, 'zzzz')
    await waitFor(() => expect(utils.getByRole('heading', { level: 2 })).toHaveTextContent('We found no “zzzz” in the help'))
    fireEvent.click(utils.getByRole('button', { name: 'See the contact' }))
    expect(field(utils)).toHaveValue('')
    await waitFor(() => expect(utils.getByRole('heading', { name: 'Still need help?' })).toHaveFocus())
  })

  it('nothing found without a contact has no button to it', async () => {
    const utils = renderHelp(center())
    await search(utils, 'zzzz')
    expect(utils.getByText('We found no “zzzz” in the help')).toBeInTheDocument()
    expect(utils.queryByRole('button', { name: 'See the contact' })).not.toBeInTheDocument()
  })

  it('the screen asks for the three pages when it opens and suggests the topics that match; a suggestion opens its topic', async () => {
    const utils = renderHelp(center())
    expect(world.asked).toEqual([])
    const input = await openSearch(utils)
    await waitFor(() => expect(world.asked.sort()).toEqual(['helpAccountAndPayment', 'helpOrder', 'helpOrderingGuide']))
    fireEvent.change(input, { target: { value: 'card' } })
    await waitFor(() => expect(utils.getByRole('button', { name: /See results \(1\)/ })).toBeInTheDocument())
    fireEvent.click(utils.getAllByRole('button').find((item) => item.getAttribute('data-doc-control') === 'search-screen-suggestion'))
    await waitFor(() => expect(utils.queryByRole('searchbox')).not.toBeInTheDocument())
    await waitFor(() => expect(button(utils, 2)).toHaveAttribute('aria-expanded', 'true'))
    expect(field(utils)).toHaveValue('')
  })

  it('a result opens its topic and clears the search; Remove search empties it', async () => {
    const utils = renderHelp(center())
    await search(utils, 'store')
    await waitFor(() => expect(utils.container.querySelector('[data-doc-control="help-result-3"]')).toBeInTheDocument())
    fireEvent.click(utils.container.querySelector('[data-doc-control="help-result-3"]'))
    expect(field(utils)).toHaveValue('')
    await waitFor(() => expect(button(utils, 3)).toHaveAttribute('aria-expanded', 'true'))
    await search(utils, 'abc')
    fireEvent.click(utils.getByRole('button', { name: 'Remove search' }))
    expect(field(utils)).toHaveValue('')
  })
})

describe('help, center: the index of a wide screen', () => {
  it('lists the parts of the page in the theme\'s order, and leaves out what the page does not show', () => {
    const labels = (utils) => Array.from(utils.getByRole('navigation', { name: 'On this page' }).querySelectorAll('a')).map((link) => link.textContent)
    const full = renderHelp(center({ contact: CONTACT }))
    expect(labels(full)).toEqual(['Your order', 'Help with an order', 'Account and Payment Options', 'Guide to Ordering', 'Contact'])
    full.unmount()
    resetWorld({ order: null })
    expect(labels(renderHelp(center()))).toEqual(['Help with an order', 'Account and Payment Options', 'Guide to Ordering'])
  })

  it('an entry opens its topic and marks it as where the customer is', async () => {
    const utils = renderHelp(center({ contact: CONTACT }))
    const index = utils.getByRole('navigation', { name: 'On this page' })
    // (the topic "order" and the part "your order" are two entries: one key each, only the first is current)
    expect(within(index).getByText('Your order')).toHaveAttribute('aria-current', 'location')
    expect(within(index).getByText('Help with an order')).not.toHaveAttribute('aria-current')
    fireEvent.click(within(index).getByText('Guide to Ordering'))
    expect(button(utils, 3)).toHaveAttribute('aria-expanded', 'true')
    expect(within(index).getByText('Guide to Ordering')).toHaveAttribute('aria-current', 'location')
    expect(within(index).getByText('Your order')).not.toHaveAttribute('aria-current')
    await waitFor(() => expect(utils.getByText('Pick a store, add your dishes and pay.')).toBeInTheDocument())
  })

  it('the entry of the topic "Help with an order" opens that topic, not the customer\'s order (which has its own entry)', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const utils = renderHelp(center({ contact: CONTACT }))
    const index = utils.getByRole('navigation', { name: 'On this page' })
    fireEvent.click(within(index).getByText('Help with an order'))
    expect(button(utils, 1)).toHaveAttribute('aria-expanded', 'true')
    expect(within(index).getByText('Help with an order')).toHaveAttribute('aria-current', 'location')
    expect(within(index).getByText('Your order')).not.toHaveAttribute('aria-current')
    expect(error.mock.calls.filter(([message]) => /same key/.test(String(message)))).toEqual([])
    error.mockRestore()
    expect(utils.getByRole('region', { name: 'Help with an order' })).toBeInTheDocument()
  })
})
