import React from 'react'
import { useTheme } from 'styled-components'

import { useLanguage } from '~components/contexts/LanguageContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { generalUtilities } from '~ui/utils'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { CardLink } from '~ui/src/styles/Card'
import { slotButtonOptions } from '~/utils/themeGroups'
import { themeVisible } from '~/utils/themeVisibility'
import { StepSegments } from '../../OrderDetails/designParts'
import { minutesText } from '../../OrderDetails/orderView'
import { useNow } from '../../OrderDetails/useNow'
import { dishLine, groupOfStatus, isGroupOrder, orderDateText, orderNumber, orderTitle, orderTotal } from '../ordersModel'
import { openOrderPage, useOrderReview, useReorder } from '../orderActions'
import { StatusBadge, StoreLogos, useOrderView } from './orderParts'
import { Actions, Card, Dishes, HiddenTitle, Meta, Note, Steps, Top } from './refinedCardStyles'

/**
 * The order card of My orders in its `classic` design (Tabs and cards): the logo and name of the store, what was
 * ordered, the status in the customer's words with the time it says, and what to do next (Track order, Reorder, Review).
 * The whole card opens the order. It is the order card of the theme: what the theme hides (the logo, the number, the
 * date, the total, the buttons, the favorite) stays hidden. The logic is the SDK's: it gets what SingleOrderCard gets.
 */
export const RefinedOrderCard = (props) => {
  const {
    order,
    onRedirectPage,
    handleReorder,
    handleRemoveCart,
    handleFavoriteOrder,
    handleUpdateOrderList,
    setRefreshOrders,
    reorderLoading,
    cartState,
    isCustomerMode
  } = props
  const [, t] = useLanguage()
  const theme = useTheme()
  const [{ parsePrice, timeFormat }] = useUtils()
  const { orderTypes } = generalUtilities()
  const now = useNow()
  const view = useOrderView(order, now)
  const { reorder, dialog: reorderDialog } = useReorder({ handleReorder, handleRemoveCart })
  // the list is read again when the review ends: the driver's `user_review` comes from the API
  const { open: openReview, dialog: reviewDialog, pending: reviewPending } = useOrderReview({ handleUpdateOrderList, onRefresh: () => setRefreshOrders && setRefreshOrders(true) })

  const group = groupOfStatus(order.status)
  const past = group === 'past'
  const title = orderTitle(order, t)
  const number = orderNumber(order)
  const typeText = orderTypes?.find((type) => type.value === order.delivery_type)?.text

  // what the theme shows of the card (visibility.orders.*)
  const show = (key) => themeVisible(theme, `orders.${key}`)
  const open = () => openOrderPage(order, onRedirectPage)

  // when: the estimated time of an order that goes (with how soon), the day of a scheduled one, the date of a past one
  const estimate = view.estimate
  const clock = estimate ? (estimate.isToday ? estimate.time : `${estimate.date}, ${estimate.time}`) : ''
  const minutes = minutesText(estimate, t)
  const when = past
    ? (show('date') && order.delivery_datetime_utc ? orderDateText(order, timeFormat) : '')
    : clock && `${view.scheduled ? '' : `${view.estimateLabel}: `}${clock}${minutes ? ` · ${minutes}` : ''}`

  const unread = Number(order.unread_count) || 0
  const canReorder = order.cart && typeof order.id === 'number' && show('reorder_button')
  const canReview = past && !view.terminal && reviewPending(order) && show('review_order_button') && !isCustomerMode
  const canFavorite = !isGroupOrder(order) && show('favorite') && !isCustomerMode

  return (
    <>
      <Card data-doc-section='order-history-card' data-doc-status={order.status}>
        <Top>
          {!isCustomerMode && show('business_logo') && <StoreLogos order={order} />}
          <div className='id'>
            <h3 title={title}>
              <CardLink as='button' $card='order_card' onClick={open}>
                {show('business_name') ? title : <HiddenTitle>{title}</HiddenTitle>}
              </CardLink>
            </h3>
            <p className='sub'>
              {show('order_number') && <span>{t('ORDER_NUM', 'Order No.')} <bdi>{number}</bdi></span>}
              {show('order_number') && show('delivery_type') && typeText && ' · '}
              {show('delivery_type') && typeText}
            </p>
          </div>
          {show('total') && <span className='total'>{parsePrice(orderTotal(order))}</span>}
          <span className='chevron' aria-hidden='true'><Icon name={theme.rtl ? 'chevronLeft' : 'chevronRight'} /></span>
        </Top>
        <Meta>
          {show('order_status') && <StatusBadge view={view} />}
          {when && <span className='when'>{when}</span>}
        </Meta>
        {!past && view.steps.length > 0 && !view.scheduled && (
          <Steps><StepSegments view={view} labels={false} /></Steps>
        )}
        {view.terminal && order.status === 5 && <Note>{t('REJECTED_BY_BUSINESS', 'Rejected by business')}</Note>}
        <Dishes><bdi>{dishLine(order)}</bdi></Dishes>
        <Actions>
          {!past && !view.scheduled && (
            <Button data-doc-control='order-history-track' color='primary' size='md' onClick={open}>{t('ORDERS_TRACK', 'Track order')}</Button>
          )}
          {!past && !view.scheduled && unread > 0 && (
            <Button
              data-doc-control='order-history-messages'
              color='neutral'
              appearance='outline'
              size='md'
              onClick={() => onRedirectPage && onRedirectPage({ page: 'messages' })}
            >
              {`${t('MESSAGES', 'Messages')} (${unread})`}
            </Button>
          )}
          {view.scheduled && (
            <Button data-doc-control='order-history-view' color='neutral' appearance='outline' size='md' onClick={open}>{t('VIEW_ORDER', 'View Order')}</Button>
          )}
          {past && canReorder && (
            <Button
              data-doc-control='order-history-reorder'
              {...slotButtonOptions(theme, 'order_card', 'reorder', { color: 'primary' })}
              shape='text'
              onClick={() => reorder(order)}
              disabled={reorderLoading || cartState?.loading}
              loading={reorderLoading || cartState?.loading}
            >
              {t('REORDER', 'Reorder')}
            </Button>
          )}
          {canReview && (
            <Button
              data-doc-control='order-history-review'
              {...slotButtonOptions(theme, 'order_card', 'review', { color: 'neutral', appearance: 'outline' })}
              shape='text'
              onClick={() => openReview(order)}
            >
              {t('REVIEW', 'Review')}
            </Button>
          )}
          {canFavorite && (
            <Button
              className='favorite'
              favorite
              iconLine
              borderInset
              aria-pressed={!!order.favorite}
              aria-label={t('FAVORITE', 'Favorite')}
              onClick={() => handleFavoriteOrder && handleFavoriteOrder(!order.favorite)}
            >
              <Icon name={order.favorite ? 'heartFilled' : 'heartOutline'} />
            </Button>
          )}
        </Actions>
      </Card>
      {reorderDialog}
      {reviewDialog}
    </>
  )
}

export default RefinedOrderCard
