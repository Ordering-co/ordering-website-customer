import { useMemo } from 'react'
import moment from 'moment'
import { useConfig } from '~components/contexts/ConfigContext'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { orderCustomerInfo } from '../OrderDetails/customerInfo'
import { buildOrderView, shortTimeFormat } from '../OrderDetails/orderView'
import { isChatEnded } from '../Messages/chatState'

// Who the customer writes to in an order's chat.
export const BUSINESS = 'business'
export const DRIVER = 'driver'

// Whether the driver of an order is someone to write to. Classic: when the theme offers the choice (visibility
// messages.participants). Context: also whenever the order has a store and a driver assigned, the rule of the order's
// own chat (Messages/index.js), so the driver has a row of their own by default.
export const offersDriver = (order, { context, withDriver }) => !!order?.driver && (withDriver || (!!context && !!order?.business))

// The conversations of the page, in the order the list gives the orders. The classic page has one for each order (the
// store and the driver are chosen inside it); the context page has one for each person: the driver's first, as the
// order's news is, then the store's. The driver is a conversation only when the order has one and the theme offers
// the choice or the order has a store and a driver (see offersDriver).
export const conversationsOf = (orders, { perPerson, withDriver }) => (orders ?? []).flatMap((order) => {
  const ended = isChatEnded(order)
  if (!perPerson) return [{ key: String(order.id), order, participant: BUSINESS, ended, shared: false }]
  const people = offersDriver(order, { context: true, withDriver }) ? [DRIVER, BUSINESS] : [BUSINESS]
  return people.map((participant) => ({ key: `${order.id}:${participant}`, order, participant, ended, shared: people.length > 1 }))
})

// The page's conversations in its two sections: the ones of an order that goes on and the finished ones.
export const splitConversations = (conversations) => ({
  active: conversations.filter((conversation) => !conversation.ended),
  finished: conversations.filter((conversation) => conversation.ended)
})

// The conversation to open by itself on a wide screen: the first one of the list (the newest) with messages the
// customer has not read, else the newest.
export const conversationToOpen = (orders) => orders.find((order) => order?.unread_count > 0) ?? orders[0] ?? null

// `19:58` for a message of today, `Nov 24` for an older one; empty when the order has no message date.
export const lastMessageLabel = (order, timeFormat, now = moment()) => {
  const value = order?.last_direct_message_at
  if (!value) return ''
  const at = moment.utc(value, ['YYYY-MM-DD HH:mm:ss', moment.ISO_8601]).local()
  if (!at.isValid()) return ''
  return at.isSame(now, 'day') ? at.format(shortTimeFormat(timeFormat)) : at.format('MMM D')
}

// What the order's page says about it, in the customer's words: the status, the steps and the estimated time.
export const useOrderView = (order, statusText) => {
  const [, t] = useLanguage()
  const [{ configs }] = useConfig()
  const [{ timeFormat }] = useUtils()
  return useMemo(
    () => buildOrderView({ order, info: orderCustomerInfo(order), statusText, t, now: moment(), configs, timeFormat }),
    [order, statusText, t, configs, timeFormat]
  )
}

// The status of the order in a word: the step it is in, or how it ended.
export const statusWord = (view) => {
  if (view.terminal) return view.title
  return view.steps[view.done ? view.steps.length - 1 : view.step]?.label ?? view.title
}

export const driverName = (order) => [order?.driver?.name, order?.driver?.lastname].filter(Boolean).join(' ')
