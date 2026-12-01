import React from 'react'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, waitFor } from '@testing-library/react'
import { whenLoaded } from '../../AddressList/__tests__/loadableNow'
import { CONTACT, lastOrder, resetWorld, world } from './helpWorld'
import { helpTheme, renderHelp } from './helpRender'

// the help page in its design `topics` (a list of topics, each on its own page), over the real page, router,
// sections and theme; only the session, the CMS pages, the last order and the event bus are the test's.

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
    OrderList: ({ UIComponent, ...rest }) => {
      state.orderListProps = rest
      return <UIComponent orderList={{ loading: false, orders: state.order ? [state.order] : [] }} {...rest} />
    }
  }
})

beforeAll(() => whenLoaded())
beforeEach(() => resetWorld({ order: lastOrder }))

const topicsTheme = (options) => helpTheme('topics', options)
const where = (utils) => utils.getByTestId('where').textContent
const openTopic = async (utils, n = 1) => {
  fireEvent.click(utils.container.querySelector(`[data-doc-control="help-topic-${n}"]`))
  await waitFor(() => expect(utils.container.querySelector('[data-doc-section="help-topic-body"]')).toBeInTheDocument())
}

describe('help, topics: the list', () => {
  it('a row for each topic that says what is inside, with the last order and its two actions', async () => {
    const utils = renderHelp(topicsTheme())
    await waitFor(() => expect(utils.getByRole('heading', { level: 1 })).toHaveTextContent('Help'))
    const rows = Array.from(utils.container.querySelectorAll('[data-doc-control^="help-topic-"]'))
    expect(rows.map((row) => row.textContent)).toEqual([
      'Help with an orderA late or missing order, or something you want to change',
      'Account and Payment OptionsYour account, saved cards and payment methods',
      'Guide to OrderingHow to place an order, step by step'
    ])
    expect(utils.getByRole('heading', { level: 2, name: 'Your last order' })).toBeInTheDocument()
    const card = utils.container.querySelector('[data-doc-section="help-last-order"]')
    expect(card).toHaveTextContent('Corner Store')
    expect(card).toHaveTextContent('Order no. 48213')
    expect(card).toHaveTextContent('3 items · $25')
    expect(utils.getByText('Message the store')).toBeInTheDocument()
    expect(utils.getByText('View Order')).toBeInTheDocument()
  })

  it('asks for the last order as the page always did: the newest active or completed one', () => {
    renderHelp(topicsTheme())
    expect(world.orderListProps).toMatchObject({
      orderStatus: [1, 11, 15],
      useDefualtSessionManager: true,
      paginationSettings: { initialPage: 1, pageSize: 1, controlType: 'infinity' },
      noGiftCardOrders: true
    })
  })

  it('"View Order" opens the order and "Message the store" the messages', () => {
    const utils = renderHelp(topicsTheme())
    fireEvent.click(utils.getByText('View Order'))
    expect(world.emit).toHaveBeenCalledWith('go_to_page', { page: 'order_detail', params: { orderId: 'uuid-48213' } })
    fireEvent.click(utils.getByText('Message the store'))
    expect(world.emit).toHaveBeenCalledWith('go_to_page', { page: 'messages' })
  })

  it('without a session: the topics, and no last order (nothing is asked for it)', () => {
    resetWorld({ auth: false, order: lastOrder })
    const utils = renderHelp(topicsTheme({ contact: CONTACT }))
    expect(utils.container.querySelectorAll('[data-doc-control^="help-topic-"]')).toHaveLength(3)
    expect(utils.queryByText('Your last order')).not.toBeInTheDocument()
    expect(world.orderListProps).toBeNull()
    expect(utils.getByText('Still need help?')).toBeInTheDocument()
  })

  it('a customer without orders sees the topics only', () => {
    resetWorld({ order: null })
    const utils = renderHelp(topicsTheme())
    expect(utils.queryByText('Your last order')).not.toBeInTheDocument()
    expect(utils.container.querySelectorAll('[data-doc-control^="help-topic-"]')).toHaveLength(3)
  })

  it('shows, hides and orders its sections as the theme says (pages.help)', () => {
    const order = (utils) => Array.from(utils.container.querySelectorAll('ul, [data-doc-section="help-last-order"]')).map((el) => (el.tagName === 'UL' ? 'topics' : 'order'))
    expect(order(renderHelp(topicsTheme({ sections: [['last_order'], ['help_topics']] })))).toEqual(['order', 'topics'])
    const hidden = renderHelp(topicsTheme({ sections: [['help_topics', false], ['last_order']] }))
    expect(hidden.container.querySelector('[data-doc-control="help-topic-1"]')).not.toBeInTheDocument()
    expect(hidden.container.querySelector('[data-doc-section="help-last-order"]')).toBeInTheDocument()
  })
})

describe('help, topics: a topic on its own page', () => {
  it('a row opens /help/order with its crumbs, its title and its text without the owner\'s styles', async () => {
    const utils = renderHelp(topicsTheme())
    await openTopic(utils)
    expect(where(utils)).toBe('/help/order')
    expect(utils.getByRole('heading', { level: 1 })).toHaveTextContent('Help with an order')
    expect(utils.getByRole('navigation', { name: 'Breadcrumbs' })).toHaveTextContent('Help')
    expect(utils.getByText('Help with an order', { selector: '[aria-current="page"] span' })).toBeInTheDocument()
    const body = utils.container.querySelector('[data-doc-section="help-topic-body"]')
    expect(body).toHaveTextContent('Late orders')
    // the owner's <style>, <script>, inline style and class never reach the page; the link stays
    expect(body.querySelector('style, script')).toBeNull()
    expect(body.querySelector('[style], [class]')).toBeNull()
    expect(body.querySelector('a')).toHaveAttribute('href', '/pages/refunds')
    expect(document.head.textContent).not.toContain('display: none')
    expect(world.asked).toEqual(['helpOrder'])
  })

  it('shows a skeleton while it loads and says when it was updated', async () => {
    const utils = renderHelp(topicsTheme())
    fireEvent.click(utils.container.querySelector('[data-doc-control="help-topic-3"]'))
    expect(utils.getByRole('status')).toHaveTextContent('Loading the topic…')
    await waitFor(() => expect(utils.getByText('Pick a store, add your dishes and pay.')).toBeInTheDocument())
    expect(utils.getByText('Updated 2026-10-01 09:00:00')).toBeInTheDocument()
  })

  it('/help/guide opens that topic directly, and one that does not exist is the list', async () => {
    const direct = renderHelp(topicsTheme(), '/help/guide')
    await waitFor(() => expect(direct.getByText('Pick a store, add your dishes and pay.')).toBeInTheDocument())
    direct.unmount()
    const unknown = renderHelp(topicsTheme(), '/help/nothing')
    expect(where(unknown)).toBe('/help')
  })

  it('the crumb goes back to the list and the focus returns to the topic\'s row', async () => {
    const utils = renderHelp(topicsTheme())
    await openTopic(utils, 2)
    fireEvent.click(utils.getByRole('button', { name: 'Help' }))
    expect(where(utils)).toBe('/help')
    await waitFor(() => expect(utils.container.querySelector('[data-doc-control="help-topic-2"]')).toHaveFocus())
  })

  it('a topic that does not load says so and Retry asks again; one the CMS does not have says it has no information', async () => {
    world.failing.add('helpOrder')
    world.missing.add('helpOrderingGuide')
    const utils = renderHelp(topicsTheme())
    fireEvent.click(utils.container.querySelector('[data-doc-control="help-topic-1"]'))
    await waitFor(() => expect(utils.getByRole('alert')).toHaveTextContent('We couldn’t load this topic'))
    world.failing.clear()
    fireEvent.click(utils.getByRole('button', { name: 'Retry' }))
    await waitFor(() => expect(utils.getByText('Late orders')).toBeInTheDocument())
    expect(world.asked).toEqual(['helpOrder', 'helpOrder'])

    fireEvent.click(utils.getByRole('button', { name: 'Guide to Ordering' }))
    await waitFor(() => expect(utils.getByText('This topic has no information yet')).toBeInTheDocument())
  })

  it('ends with "Didn\'t solve your question?": the contact, writing to the store about the order, and the other topics', async () => {
    const utils = renderHelp(topicsTheme({ contact: CONTACT }))
    await openTopic(utils)
    expect(utils.getByRole('heading', { level: 2, name: 'Didn’t solve your question?' })).toBeInTheDocument()
    fireEvent.click(utils.getByRole('button', { name: 'Message the store about order no. 48213' }))
    expect(world.emit).toHaveBeenCalledWith('go_to_page', { page: 'messages' })
    expect(utils.getByRole('link', { name: /Call/ })).toHaveAttribute('href', 'tel:+15550102030')
    expect(utils.getByRole('link', { name: /Send an email/ })).toHaveAttribute('href', 'mailto:help@store.test')
    expect(utils.getByText('Mon to Fri, 9:00 to 18:00')).toBeInTheDocument()
    const others = utils.getByRole('heading', { level: 2, name: 'Other topics' }).parentElement
    expect(Array.from(others.querySelectorAll('button')).map((button) => button.textContent)).toEqual(['Account and Payment Options', 'Guide to Ordering'])
    // another topic opens from here
    fireEvent.click(utils.getByRole('button', { name: 'Guide to Ordering' }))
    expect(where(utils)).toBe('/help/guide')
  })

  it('without a contact and without a store to write to, only the other topics follow', async () => {
    const utils = renderHelp(topicsTheme(), '/help/account')
    await waitFor(() => expect(utils.getByText('Pay with a saved card or with cash.')).toBeInTheDocument())
    expect(utils.queryByText('Didn’t solve your question?')).not.toBeInTheDocument()
    expect(utils.getByText('Other topics')).toBeInTheDocument()
  })
})

describe('help, topics: the theme decides', () => {
  it('a row is components.card with the help topic\'s text and chevron, its hover and focus shadows themed', () => {
    const theme = helpTheme('topics', {
      mutate: (values) => {
        values.components.card.base.background = '#123456'
        values.components.card.base.radius = 7
        values.components.card.base.shadow = { x: 0, y: 2, blur: 6, spread: 0, color: '#000000', opacity: 0.3 }
        values.components.card.variants.default.states.hover.shadow = { x: 0, y: 3, blur: 9, spread: 0, color: '#000000', opacity: 0.2 }
        return values
      }
    })
    const row = renderHelp(theme).container.querySelector('[data-doc-control="help-topic-1"]')
    expect(row.style.getPropertyValue('--ui-action-card-background')).toBe('#123456')
    expect(row.style.getPropertyValue('--ui-action-card-radius')).toBe('7px')
    expect(row.style.getPropertyValue('--ui-action-card-shadow')).toBe('0px 2px 6px 0px rgba(0,0,0,0.3)')
    expect(row.style.getPropertyValue('--ui-action-card-hover-shadow')).toBe('0px 3px 9px 0px rgba(0,0,0,0.2)')
    expect(row).toHaveClass('ui:not-data-disabled:hover:[box-shadow:var(--ui-action-card-hover-shadow)]')
  })

  it('the text of a topic reads the theme\'s color, not the owner\'s', async () => {
    const utils = renderHelp(helpTheme('topics', { mutate: (values) => { values.tokens.color.text = '#202122'; return values } }))
    await openTopic(utils)
    expect(utils.container.querySelector('[data-doc-section="help-topic-body"]')).toHaveStyle({ color: '#202122' })
  })
})
