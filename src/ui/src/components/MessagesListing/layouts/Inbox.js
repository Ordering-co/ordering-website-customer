import React, { useRef, useState } from 'react'
import { useTheme } from 'styled-components'
import { themeHidden, themeVisible } from '~/utils/themeVisibility'
import { ChatPane } from '../ChatPane'
import { ConversationList, sortOptions } from '../ConversationList'
import {
  ListHeader,
  MessageContainer,
  MessagesListingContainer,
  OrderListContainer,
  OrderListItems,
  Title
} from '../styles'

import { useLanguage } from '~components/contexts/LanguageContext'
import { useWindowSize } from '~ui/hooks/useWindowSize'
import { Select } from '~ui/src/design-system/components/Select'

// The messages page, for both designs: the conversations, the chat and, in the context design, the order. `context`
// turns on what only that design has: a conversation for each person, the order's state over the chat and the
// order in a column. On a wide screen the list and the chat are side by side and the newest conversation with
// something unread opens by itself; on a phone the list is the page, the chat opens full screen over it with a way
// back, and nothing opens until the customer chooses.
export const Inbox = ({ context = false, onRedirectPage, ...props }) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const { width } = useWindowSize()
  const [sortBy, setSortBy] = useState('last_direct_message_at')
  // the conversation the customer chose: the order's id and the person (the chat draws the order the list holds NOW:
  // it moves on or ends by itself), with the order as it was chosen for when the list does not hold it for a moment
  const [choice, setChoice] = useState(null)
  const [orders, setOrders] = useState([])
  const autoOpened = useRef(false)
  // the list holds the SDK's reorder; the chat's order column asks the list for it
  const reorderRef = useRef(null)
  const page = useRef(null)

  // the menu that sorts the chats, newest or by order number (visibility.messages.sort_tabs, off by default)
  const showSort = !themeHidden(theme, 'messages.sort_tabs')
  // the choice of writing to the driver too (visibility.messages.participants, off by default)
  const withDriver = themeVisible(theme, 'messages.participants')
  const wide = width >= 1024
  const selected = choice && { order: orders.find((order) => order.id === choice.orderId) ?? choice.chosen, participant: choice.participant }

  const handleViewOrder = (order) => onRedirectPage({ page: 'order_detail', params: { orderId: order?.uuid } })
  const handleHelp = () => onRedirectPage({ page: 'help' })
  const handleBack = () => {
    const key = choice && `${choice.orderId}${context ? `:${choice.participant}` : ''}`
    setChoice(null)
    // the list comes back where the customer was
    setTimeout(() => page.current?.querySelector(`[data-key="${key}"]`)?.focus(), 0)
  }

  return (
    <MessagesListingContainer ref={page} data-doc-section='messages-inbox' data-view={selected ? 'chat' : 'list'} data-design={context ? 'context' : 'classic'}>
      <OrderListItems data-pane='list' $narrow={context}>
        <ListHeader>
          <Title>{t('MESSAGES', 'Messages')}</Title>
          {showSort && (
            <Select
              aria-label={t('SORT_BY', 'Sort By')}
              options={sortOptions(t)}
              value={sortBy}
              onChange={setSortBy}
              size='sm'
            />
          )}
        </ListHeader>
        <OrderListContainer>
          <ConversationList
            key={sortBy}
            {...props}
            sortBy={sortBy}
            context={context}
            withDriver={withDriver}
            selected={selected}
            onSelect={(conversation) => setChoice({ orderId: conversation.order.id, participant: conversation.participant, chosen: conversation.order })}
            onOrders={setOrders}
            autoOpen={wide}
            autoOpened={autoOpened}
            reorderRef={reorderRef}
            onRedirectPage={onRedirectPage}
          />
        </OrderListContainer>
      </OrderListItems>
      <MessageContainer data-pane='chat' data-doc-section='messages-selected-conversation'>
        {selected && (
          <ChatPane
            order={selected.order}
            participant={selected.participant}
            onParticipant={(participant) => setChoice({ ...choice, participant })}
            onBack={handleBack}
            onViewOrder={() => handleViewOrder(selected.order)}
            onHelp={handleHelp}
            onReorder={(order) => reorderRef.current?.(order)}
            context={context}
            withDriver={withDriver}
            focusOnOpen={!wide}
          />
        )}
      </MessageContainer>
    </MessagesListingContainer>
  )
}
