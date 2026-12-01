import React, { useEffect, useId, useState } from 'react'
import { useTheme } from 'styled-components'
import { themeSize, businessLogoPlaceholder, themeRadius } from '~/utils/themeTokens'
import { entityLogoOr } from '~/utils/siteBranding'
import Skeleton from 'react-loading-skeleton'
import 'react-loading-skeleton/dist/skeleton.css'
import { themeVisible } from '~/utils/themeVisibility'
import { DRIVER, conversationToOpen, conversationsOf, driverName, lastMessageLabel, splitConversations, statusWord, useOrderView } from './inboxModel'
import { isChatEnded } from '../Messages/chatState'
import {
  Image,
  ListSection,
  LoadMoreButtonWrap,
  NotFoundSourceWrapper,
  OrdersListContainer,
  RowBody,
  RowContents,
  RowLine,
  RowList,
  RowMeta,
  RowName,
  RowTime,
  SectionCount,
  SectionHeading,
  SkeletonRowBox,
  SrOnly,
  UnreadMark,
  UnreadMessageCounter,
  WrapperImage
} from './styles'
import '~ui/src/components/Icon/chatEmptyStateGlyph'

import { useLanguage } from '~components/contexts/LanguageContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { useEvent } from '~components/contexts/EventContext'
import { OrderList as OrderListController } from '~components/components/OrderList'
import { Button } from '~ui/src/design-system/components/Button'
import { OrderCardButton } from '~ui/src/design-system/components/ButtonAppearances'
import { Avatar } from '~ui/src/design-system/components/Avatar'
import { Dot } from '~ui/src/design-system/components/Dot'
import { Icon } from '~ui/src/design-system/components/Icon'
import { generalUtilities } from '~ui/utils'
import { NotFoundSource } from '~ui/src/components/NotFoundSource'
import { useReorder, useReorderRedirect } from '../MyOrders/orderActions'

const NO_ORDERS = []

const sameConversation = (selected, conversation) => !!selected && selected.order.id === conversation.order.id && selected.participant === conversation.participant

// One conversation of the list. The classic page has one for each order, with the order's own news (its state, its
// number, when it was last written to); the context page has one for each person, with who they are for the order.
const ConversationRow = ({ conversation, active, onSelect, context }) => {
  const { order, participant, shared } = conversation
  const [, t] = useLanguage()
  const theme = useTheme()
  const [{ optimizeImage, timeFormat }] = useUtils()
  const { getOrderStatus, getOrderType } = generalUtilities()
  const view = useOrderView(order, getOrderStatus(order.status)?.value)
  // the store and the driver under each conversation (visibility.messages.card_details, off by default)
  const details = themeVisible(theme, 'messages.card_details') && !context
  // the pieces of an order the theme hides, as on the orders' page (visibility.orders.*)
  const show = {
    logo: themeVisible(theme, 'orders.business_logo'),
    name: themeVisible(theme, 'orders.business_name'),
    number: themeVisible(theme, 'orders.order_number'),
    date: themeVisible(theme, 'orders.date'),
    status: themeVisible(theme, 'orders.order_status'),
    type: themeVisible(theme, 'orders.delivery_type')
  }
  const driver = participant === DRIVER
  const logo = entityLogoOr(theme, order.business, businessLogoPlaceholder(theme))
  const number = `${t('INVOICE_NO', 'No.')} ${order.id}`
  const title = driver ? driverName(order) || t('DRIVER', 'Driver') : (show.name && order.business?.name) || number
  const unread = order?.unread_count > 0
  const time = show.date ? lastMessageLabel(order, timeFormat) : ''
  const meta = [
    context && (driver ? `${t('DRIVER', 'Driver')} · ${order.business?.name ?? ''}` : t('MESSAGES_STORE', 'Store')),
    show.number && (title === number ? null : number),
    show.status && <span key='status' className='status'>{statusWord(view)}</span>,
    show.type && getOrderType(order.delivery_type)
  ].filter(Boolean)
  const extra = details ? [order.business?.city?.name, order.driver && driverName(order)].filter(Boolean).join(' • ') : ''

  return (
    <OrderCardButton
      type='button'
      cardActive={active}
      // the card's own floor, as the orders' cards
      style={{ minHeight: `calc(1.25 * ${themeSize(theme, 'xl')})` }}
      data-doc-item='messages-order'
      data-doc-state={active ? 'selected' : 'available'}
      data-key={conversation.key}
      aria-current={active ? 'true' : undefined}
      onClick={() => onSelect(conversation)}
    >
      <RowContents>
      {show.logo && (
        driver
          ? <Avatar variant='photo' src={order.driver?.photo && optimizeImage(order.driver.photo, 'h_50,c_limit')} size='md' />
          : <WrapperImage><Image plate={logo.plate} bgimage={optimizeImage(logo.src, 'h_50,c_limit')} /></WrapperImage>
      )}
      <RowBody $unread={unread}>
        <RowLine>
          <RowName $unread={unread}>{title}</RowName>
          {time && <RowTime>{time}</RowTime>}
        </RowLine>
        {meta.length > 0 && (
          <RowMeta className='facts'>
            {meta.map((piece, index) => <React.Fragment key={index}>{index > 0 && ' • '}{piece}</React.Fragment>)}
          </RowMeta>
        )}
        {extra && <RowMeta>{extra}</RowMeta>}
      </RowBody>
      {unread && (context && shared
        // the list does not say whether the store or the driver wrote: the order has something new, on both
        ? <UnreadMark data-doc-section='messages-unread-count'><Dot color='primary' size='md' /><SrOnly>{t('MESSAGES_NEW_IN_ORDER', 'New messages in this order')}</SrOnly></UnreadMark>
        : <UnreadMessageCounter data-doc-section='messages-unread-count'>{order.unread_count}<SrOnly> {t('MESSAGES_UNREAD', 'unread')}</SrOnly></UnreadMessageCounter>)}
      </RowContents>
    </OrderCardButton>
  )
}

const SkeletonRow = ({ context }) => {
  const theme = useTheme()
  return (
    // the row while loading: the same blocks as a conversation (its logo's box and radius, its lines), not a control
    <SkeletonRowBox aria-hidden='true'>
      <WrapperImage isSkeleton>
        <Skeleton width={45} height={45} borderRadius={themeRadius(theme, 'md')} style={{ display: 'block' }} />
      </WrapperImage>
      <RowBody>
        <Skeleton width={150} />
        <Skeleton width={context ? 110 : 200} />
      </RowBody>
    </SkeletonRowBox>
  )
}

const Rows = ({ items, selected, onSelect, context }) => (
  <RowList>
    {items.map((conversation) => (
      <li key={conversation.key}>
        <ConversationRow conversation={conversation} active={sameConversation(selected, conversation)} onSelect={onSelect} context={context} />
      </li>
    ))}
  </RowList>
)

const OrdersListingUI = (props) => {
  const { orderList, pagination, loadMoreOrders, selected, onSelect, onOrders, context, withDriver, autoOpen, autoOpened, reorderRef, onRedirectPage, handleReorder, handleRemoveCart, reorderState } = props
  const [, t] = useLanguage()
  const [events] = useEvent()
  const id = useId()
  const orders = orderList.orders ?? []
  // Order again, the orders page's own steps (a cart of the store asks first; the SDK rebuilds the cart; the checkout or
  // the store follows). The chat's order column asks for it through `reorderRef`.
  useReorderRedirect({ reorderState, orders, onRedirectPage })
  const { reorder, dialog: reorderDialog } = useReorder({ handleReorder, handleRemoveCart })
  if (reorderRef) reorderRef.current = reorder
  const [foldOpen, setFoldOpen] = useState(() => !!selected && isChatEnded(selected.order))
  const selectedEnded = !!selected && isChatEnded(selected.order)
  // the page draws the chat of the order the list holds: it follows the order when it moves on or ends
  useEffect(() => { onOrders?.(orderList.orders ?? NO_ORDERS) }, [orderList.orders])
  // the conversation that is open is always in view: its finished section opens (a wide screen opens the newest one by itself,
  // and an order can end while its chat is open)
  useEffect(() => { if (selectedEnded) setFoldOpen(true) }, [selectedEnded])

  // A wide screen opens a conversation by itself, the newest one with something unread, once; a phone opens none.
  useEffect(() => {
    if (!autoOpen || autoOpened.current || selected || orderList.loading || orders.length === 0) return
    autoOpened.current = true
    onSelect(conversationsOf([conversationToOpen(orders)], { perPerson: !!context, withDriver })[0])
  }, [autoOpen, selected, orderList.loading, orders])

  const { active, finished } = splitConversations(conversationsOf(orders, { perPerson: !!context, withDriver }))
  const rows = { selected, onSelect, context }

  return (
    <OrdersListContainer data-doc-section='messages-order-list'>
      {reorderDialog}
      {/* skeletons only before the first page: loading the next one keeps
          the conversations on screen (the scroll stays where it is) */}
      {orderList.loading && orders.length === 0
        ? [...Array(6).keys()].map((index) => <SkeletonRow key={index} context={context} />)
        : (
        <>
          {active.length > 0 && (
            <ListSection aria-labelledby={`${id}-active`}>
              <SectionHeading id={`${id}-active`}>{t('IN_PROGRESS', 'In Progress')}<SectionCount>{active.length}</SectionCount></SectionHeading>
              <Rows items={active} {...rows} />
            </ListSection>
          )}
          {finished.length > 0 && (
            <ListSection aria-labelledby={`${id}-finished`}>
              {context
                ? (
                  <>
                    <SectionHeading id={`${id}-finished`}>
                      <Button
                        appearance='ghost'
                        color='neutral'
                        fullWidth
                        align='start'
                        aria-expanded={foldOpen}
                        aria-controls={`${id}-finished-rows`}
                        iconEnd={<Icon name={foldOpen ? 'chevronUp' : 'chevronDown'} />}
                        onClick={() => setFoldOpen(!foldOpen)}
                      >
                        {t('MESSAGES_FINISHED', 'Finished')}<SectionCount>{finished.length}</SectionCount>
                      </Button>
                    </SectionHeading>
                    <div id={`${id}-finished-rows`} hidden={!foldOpen}>
                      <Rows items={finished} {...rows} />
                    </div>
                  </>
                  )
                : (
                  <>
                    <SectionHeading id={`${id}-finished`}>{t('MESSAGES_FINISHED', 'Finished')}<SectionCount>{finished.length}</SectionCount></SectionHeading>
                    <Rows items={finished} {...rows} />
                  </>
                  )}
            </ListSection>
          )}
          {pagination?.totalPages && pagination?.currentPage < pagination?.totalPages && (
            <LoadMoreButtonWrap>
              <Button
                className='load-orders'
                appearance='outline'
                disabled={orderList.loading}
                loading={orderList.loading}
                onClick={loadMoreOrders}
              >
                {t('LOAD_MORE_ORDERS', 'Load more orders')}
              </Button>
            </LoadMoreButtonWrap>
          )}
        </>
          )}
      {!orderList?.loading && orders.length === 0 && (
        <NotFoundSourceWrapper data-doc-section='messages-empty'>
          <NotFoundSource
            headingLevel='h2'
            variant='empty'
            icon='chat'
            content={t('NO_CONVERSATIONS_YET', 'No conversations yet')}
            subtitle={t('NO_CONVERSATIONS_YET_DESC', 'Messages about your orders will appear here.')}
            btnTitle={t('GO_HOME', 'Go to home')}
            onClickButton={() => events.emit('go_to_page', { page: 'home' })}
          />
        </NotFoundSourceWrapper>
      )}
    </OrdersListContainer>
  )
}

const ALL_STATUSES = [...Array(27).keys()]

// The conversations come in the order the page asks: by the newest message (the default) or by order number.
export const ConversationList = ({ sortBy, ...props }) => {
  const { onRedirectPage } = props
  const byNumber = sortBy === 'id'
  const listProps = {
    ...props,
    UIComponent: OrdersListingUI,
    orderStatus: ALL_STATUSES,
    useDefualtSessionManager: true,
    noGiftCardOrders: true,
    // where the SDK's reorder goes once the cart exists
    handleRedirectToCheckout: (uuid) => onRedirectPage && onRedirectPage({ page: 'checkout', params: { cartUuid: uuid } }),
    ...(byNumber
      ? { orderBy: 'id', orderDirection: 'desc' }
      : { profileMessages: true, orderBy: 'last_direct_message_at', orderDirection: 'asc' })
  }
  return <OrderListController {...listProps} />
}

export const sortOptions = (t) => [
  { value: 'last_direct_message_at', content: t('NEWEST', 'Newest'), showOnSelected: `${t('SORT_BY', 'Sort By')}: ${t('NEWEST', 'Newest')}` },
  { value: 'id', content: t('ORDER_NUMBER', 'Order number'), showOnSelected: `${t('SORT_BY', 'Sort By')}: ${t('ORDER_NUMBER', 'Order number')}` }
]
