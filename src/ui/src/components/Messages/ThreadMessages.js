import React from 'react'
import { useTheme } from 'styled-components'
import { ChatAttachmentButton } from '~ui/src/design-system/components/ButtonAppearances'
import {
  BubbleBusines,
  BubbleCustomer,
  ChatImage,
  EventLine,
  MessageBusiness,
  MessageCreatedDate,
  MessageCustomer,
  TimeofSent,
  TimeofSentByAdmin
} from './styles'

import { useLanguage } from '~components/contexts/LanguageContext'
import { useSession } from '~components/contexts/SessionContext'
import { useUtils } from '~components/contexts/UtilsContext'

import { capitalize } from '~ui/utils'
import { themeVisible } from '~/utils/themeVisibility'

const MINUTES_ATTRIBUTES = ['prepared_in', 'delivered_in', 'delivery_datetime']
const HIDDEN_ATTRIBUTES = ['manual_driver_assignment_author_id', 'driver_group_id']
const DAY_FORMAT = 'MMM DD, YYYY'

// What an event of the order says (a status that changed, a driver assigned) in one line, with the words the
// order's page uses; null for the ones the chat does not tell.
const eventText = (message, { t, dictionary, getStatus, getLogisticTagStatus }) => {
  const change = message.change
  if (!change?.attribute || HIDDEN_ATTRIBUTES.includes(change.attribute)) return null
  if (change.attribute === 'driver_id') {
    return change.new
      ? `${[message.driver?.name, message.driver?.lastname].filter(Boolean).join(' ')} ${t('WAS_ASSIGNED_AS_DRIVER', 'Was assigned as driver')}`.trim()
      : t('DRIVER_UNASSIGNED', 'Driver unassigned')
  }
  const label = `${t('ORDER', 'Order')} ${t(change.attribute.toUpperCase(), capitalize(change.attribute.replace(/_/g, ' ')))}`
  if (MINUTES_ATTRIBUTES.includes(change.attribute)) {
    return `${label} ${t('MESSAGE_CHANGE_TO', 'to')} ${change.new} ${t('MINUTES', 'Minutes')}`
  }
  const show = (value) => {
    if (change.attribute === 'logistic_status') return getLogisticTagStatus(parseInt(value, 10))
    if (change.attribute === 'manual_driver_assignment_comment') return value
    return getStatus(parseInt(value, 10), dictionary)
  }
  return `${label}: ${change.old !== null && change.old !== undefined ? `${show(change.old)} → ` : ''}${show(change.new)}`
}

/**
 * The messages of one conversation of the inbox, read as a chat: one date for each day, the customer's bubbles
 * on one side and the other person's on the other, no names inside them (the header says who it is), and the
 * events of the order (a status, a driver) as one line. Which bubbles show depends on who is chosen
 * (`business` or `driver`), as in the order's chat.
 */
export const ThreadMessages = ({ messages, business, driver, handleModalImage, getStatus, getLogisticTagStatus }) => {
  const [{ dictionary }, t] = useLanguage()
  const [{ parseDate, parseTime }] = useUtils()
  const [{ user }] = useSession()
  const theme = useTheme()
  // the time of each message (visibility.messages.time, off by default)
  const showTime = themeVisible(theme, 'messages.time')

  const canSee = (message) => (message.can_see?.includes('2') && business) || (message.can_see?.includes('4') && driver)

  let lastDay = null
  return (messages?.messages ?? []).map((message) => {
    let body = null
    if (message.type === 1) {
      const text = eventText(message, { t, dictionary, getStatus, getLogisticTagStatus })
      if (text) body = <EventLine>{text}{showTime && <time> · {parseTime(message.created_at)}</time>}</EventLine>
    } else if ((message.type === 2 || message.type === 3) && canSee(message)) {
      const mine = user?.id === message.author_id
      const Side = mine ? MessageCustomer : MessageBusiness
      const Bubble = mine ? BubbleCustomer : BubbleBusines
      const Time = mine ? TimeofSent : TimeofSentByAdmin
      body = (
        <Side>
          <Bubble name={message.type === 3 ? 'image' : undefined}>
            {message.type === 3 && (
              <ChatImage>
                {/* a button, so the enlarged view also opens with the keyboard */}
                <ChatAttachmentButton aria-label={t('VIEW_CHAT_IMAGE', 'View the image sent in the chat')} onClick={() => handleModalImage(message.source)}>
                  <img src={message.source} alt={t('CHAT_IMAGE', 'Image sent in the chat')} />
                </ChatAttachmentButton>
              </ChatImage>
            )}
            {message.comment}
            {showTime && <Time>{parseTime(message.created_at)}</Time>}
          </Bubble>
        </Side>
      )
    }
    if (!body) return null
    const day = parseDate(message.created_at, { outputFormat: DAY_FORMAT })
    const dayLine = day !== lastDay && (
      <MessageCreatedDate>
        <span>{day}</span>
      </MessageCreatedDate>
    )
    lastDay = day
    return <React.Fragment key={message.id}>{dayLine}{body}</React.Fragment>
  })
}
