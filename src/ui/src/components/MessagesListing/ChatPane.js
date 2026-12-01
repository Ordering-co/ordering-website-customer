import React, { useEffect, useRef } from 'react'
import { useTheme } from 'styled-components'
import { businessLogoPlaceholder } from '~/utils/themeTokens'
import { entityLogoOr } from '~/utils/siteBranding'
import { BUSINESS, DRIVER, driverName, offersDriver, statusWord, useOrderView } from './inboxModel'
import { isChatEnded } from '../Messages/chatState'
import { OrderPanelColumn, OrderStatusStrip } from './OrderContext'
import {
  AlsoRow,
  BackSlot,
  ChatColumn,
  ChatHeader,
  ChatWho,
  Image,
  ParticipantsBar,
  WrapperImage
} from './styles'

import { useLanguage } from '~components/contexts/LanguageContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { OrderDetails as OrderDetailsController } from '~components/components/OrderDetails'
import { Avatar } from '~ui/src/design-system/components/Avatar'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { Tabs, TabsList, TabsTrigger } from '~ui/src/design-system/components/Tabs'
import { generalUtilities } from '~ui/utils'
import { Messages } from '~ui/src/components/Messages'

// The conversation of an order, read from the order's own controller (it loads the order's messages and marks them
// read) and drawn by the chat.
const OrderChatUI = (props) => {
  const { messages, setMessages, readMessages, participant, onViewOrder, onHelp } = props
  const { order } = props.order
  return (
    <Messages
      orderId={order?.id}
      order={order}
      business={participant === BUSINESS}
      driver={participant === DRIVER}
      messages={messages}
      setMessages={setMessages}
      readMessages={readMessages}
      profileMessages
      inbox
      onViewOrder={onViewOrder}
      onHelp={onHelp}
    />
  )
}

export const OrderChat = (props) => {
  const userCustomer = JSON.parse(window.localStorage.getItem('user-customer'))
  return (
    <OrderDetailsController
      {...props}
      userCustomerId={userCustomer?.id}
      googleMapsControls={{ defaultZoom: 15, zoomControl: true, streetViewControl: false, fullscreenControl: false, mapTypeId: 'roadmap', mapTypeControl: true, mapTypeControlOptions: { mapTypeIds: ['roadmap', 'satellite'] } }}
      UIComponent={OrderChatUI}
    />
  )
}

/**
 * The chat of one conversation of the messages page: who it is with and the way back (a phone), the choice between
 * the store and the driver (`classic`) or the way to the other person of the order and the order's state pinned
 * over the messages (`context`), then the messages and the composer.
 */
export const ChatPane = ({ order, participant, onParticipant, onBack, onViewOrder, onHelp, onReorder, context, withDriver, focusOnOpen }) => {
  const [, t] = useLanguage()
  const heading = useRef(null)
  // on a phone the chat replaces the list: the keyboard and the screen reader start at the chat
  useEffect(() => { if (focusOnOpen) heading.current?.focus({ preventScroll: true }) }, [])
  const theme = useTheme()
  const [{ optimizeImage }] = useUtils()
  const { getOrderStatus } = generalUtilities()
  const view = useOrderView(order, getOrderStatus(order.status)?.value)
  const ended = isChatEnded(order)
  const driver = participant === DRIVER
  const hasDriver = offersDriver(order, { context, withDriver })
  const storeName = order.business?.name
  const logo = entityLogoOr(theme, order.business, businessLogoPlaceholder(theme))
  const number = `${t('INVOICE_ORDER_NO', 'Order No.')} ${order.id}`
  const name = driver ? driverName(order) || t('DRIVER', 'Driver') : storeName || number
  // classic: the order and how it goes; context: who the person is for the order (the order is pinned below)
  const subtitle = context
    ? (driver ? `${t('DRIVER', 'Driver')} · ${storeName || number}` : `${t('MESSAGES_STORE', 'Store')} · ${number}`)
    : `${number} · ${statusWord(view)}`
  const other = driver ? BUSINESS : DRIVER

  return (
    <>
    <ChatColumn data-doc-section='messages-chat'>
      <ChatHeader>
        <BackSlot>
          <Button shape='icon' appearance='ghost' color='neutral' aria-label={t('BACK', 'Back')} onClick={onBack}>
            <Icon name={theme?.rtl ? 'chevronRight' : 'chevronLeft'} />
          </Button>
        </BackSlot>
        {driver
          ? <Avatar variant='photo' src={order.driver?.photo && optimizeImage(order.driver.photo, 'h_50,c_limit')} size='md' />
          : <WrapperImage><Image plate={logo.plate} bgimage={optimizeImage(logo.src, 'h_50,c_limit')} /></WrapperImage>}
        <ChatWho>
          <h2 ref={heading} tabIndex={-1}>{name}</h2>
          <p>{subtitle}</p>
        </ChatWho>
        {!context && (
          <Button size='sm' color='neutral' appearance='outline' onClick={onViewOrder}>
            {t('VIEW_ORDER', 'View Order')}
          </Button>
        )}
      </ChatHeader>
      {hasDriver && !context && (
        <ParticipantsBar>
          <Tabs layout='fill' value={participant} onValueChange={onParticipant}>
            <TabsList aria-label={t('MESSAGES_CHAT_WITH', 'Chat with')}>
              <TabsTrigger value={BUSINESS}>{t('MESSAGES_STORE', 'Store')}</TabsTrigger>
              <TabsTrigger value={DRIVER}>{`${order.driver?.name || t('DRIVER', 'Driver')} · ${t('DRIVER', 'Driver')}`}</TabsTrigger>
            </TabsList>
          </Tabs>
        </ParticipantsBar>
      )}
      {hasDriver && context && !ended && (
        <AlsoRow>
          <Button
            appearance='ghost'
            color='primary'
            size='sm'
            iconEnd={<Icon name={theme?.rtl ? 'chevronLeft' : 'chevronRight'} />}
            onClick={() => onParticipant(other)}
          >
            <span>
              {t('MESSAGES_ALSO_IN_ORDER', 'Also in this order')}:{' '}
              <b>{other === DRIVER ? t('DRIVER', 'Driver') : t('MESSAGES_STORE', 'Store')}</b>
            </span>
          </Button>
        </AlsoRow>
      )}
      {context && <OrderStatusStrip order={order} view={view} onViewOrder={onViewOrder} />}
      <OrderChat key={order.id} order={order} participant={participant} onViewOrder={onViewOrder} onHelp={onHelp} />
    </ChatColumn>
    {context && <OrderPanelColumn order={order} view={view} onViewOrder={onViewOrder} onReorder={onReorder} />}
    </>
  )
}
