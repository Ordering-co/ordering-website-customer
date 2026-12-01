import React, { useEffect, useMemo, useRef, useState } from 'react'
import Skeleton from 'react-loading-skeleton'
import { useTheme } from 'styled-components'
import { useHistory, useLocation } from 'react-router-dom'

import { useLanguage } from '~components/contexts/LanguageContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { OrderList } from '~components/components/OrderList'
import { SingleOrderCard as SingleOrderCardController } from '~components/components/SingleOrderCard'
import { generalUtilities } from '~ui/utils'
import { themeControlHeight, themeSpace } from '~/utils/themeTokens'
import { themeHidden, themeVisible } from '~/utils/themeVisibility'
import { slotButtonOptions } from '~/utils/themeGroups'
import { entityLogo } from '~/utils/siteBranding'
import { usePageSections } from '~ui/hooks/usePageSections'
import { useWindowSize } from '~ui/hooks/useWindowSize'
import { Button } from '~ui/src/design-system/components/Button'
import { Chip } from '~ui/src/design-system/components/Chip'
import { Icon } from '~ui/src/design-system/components/Icon'
import { SearchField } from '~ui/src/components/SearchScreen'
import { CardLink } from '~ui/src/styles/Card'
import { AccountInviteOnEnter } from '../../AccountInvite'
import { EstimateText, StepSegments } from '../../OrderDetails/designParts'
import { useNow } from '../../OrderDetails/useNow'
import { ReorderAgain } from '../reorderAgain'
import { openOrderPage, useOrderReview, useReorder, useReorderRedirect } from '../orderActions'
import {
  ALL_STATUSES,
  byMonth,
  deliveryMoment,
  dishCount,
  groupOfStatus,
  isGroupOrder,
  isNotDelivered,
  mergeGroupOrders,
  orderDateText,
  orderKey,
  orderNumber,
  orderProducts,
  orderStores,
  orderTitle,
  orderTotal,
  previousDishes,
  searchText,
  fold,
  sortRecentFirst,
  storeFilters
} from '../ordersModel'
import { Container, Title } from '../styles'
import { DishThumbs, GiftCardsLink, LoadError, NoOrders, StatusBadge, StoreLogos, itemsText, newMessagesText, statusWord, useGiftCardsInWallet, useOrderView } from './orderParts'
import {
  Back,
  Block,
  Columns,
  DESKTOP,
  Filters,
  More,
  Month,
  None,
  NowCard,
  NowList,
  Preview,
  Row,
  Rows,
  SearchBox,
  Sr
} from './timelineStyles'

/* My orders, `timeline` (Now and history): "Now" on top, each order in progress with its steps and its time; "Order
   again" with the dishes of always; and the history as receipts that can be searched and filtered by store, with Reorder
   a touch away. No tabs: what the tabs hid (the stores, the products) is where it is used. Behind the page there is one
   list of orders, all of them, from the SDK; what shows follows `pages.orders` of the theme. */

// The history, the stores and the dishes are made of what the customer has loaded: the first pages load on their own
// (this many pages after the first, of 30 orders), the rest with "Load more orders"
const AUTO_PAGES = 3

const FavoriteToggle = ({ order, handleFavoriteOrder }) => {
  const [, t] = useLanguage()
  return (
    <Button
      className='favorite'
      favorite
      bleed
      iconLine
      borderInset
      aria-pressed={!!order.favorite}
      aria-label={t('FAVORITE', 'Favorite')}
      onClick={() => handleFavoriteOrder(!order.favorite)}
    >
      <Icon name={order.favorite ? 'heartFilled' : 'heartOutline'} />
    </Button>
  )
}

// The favorite of the SDK's order card (its controller keeps it), for the order of the preview
const OrderFavorite = (props) => (
  <SingleOrderCardController {...props} UIComponent={FavoriteToggle} />
)

/** An order in progress: the status in words, the estimated time, its steps, and the way to follow it. */
const NowOrder = ({ order, now, onOpen, onMessages }) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const [{ parsePrice }] = useUtils()
  const { orderTypes } = generalUtilities()
  const view = useOrderView(order, now)
  const count = dishCount(order)
  const unread = Number(order.unread_count) || 0
  const typeText = orderTypes?.find((type) => type.value === order.delivery_type)?.text
  const summary = (
    <span className='summary'>
      <b>{itemsText(count, t)}</b>
      {themeVisible(theme, 'orders.total') && <> · {parsePrice(orderTotal(order))}</>}
    </span>
  )
  const top = (
    <div className='top'>
      {themeVisible(theme, 'orders.business_logo') && <StoreLogos order={order} size='sm' />}
      <span className='store'><bdi>{orderTitle(order, t)}</bdi></span>
      <span className='number'><bdi>#{orderNumber(order)}</bdi></span>
    </div>
  )

  if (view.scheduled) {
    const estimate = view.estimate
    return (
      <NowCard data-doc-section='order-history-card' data-doc-status={order.status}>
        <div className='body'>
          {top}
          <div className='scheduled'>
            <StatusBadge view={view} />
            <span>{estimate ? `${estimate.isToday ? '' : `${estimate.date}, `}${estimate.time}` : ''}{typeText ? ` · ${typeText}` : ''}</span>
          </div>
          <div className='items'><DishThumbs order={order} />{summary}</div>
          <div className='actions'>
            <Button data-doc-control='order-history-view' color='neutral' appearance='outline' size='md' onClick={() => onOpen(order)}>{t('VIEW_ORDER', 'View Order')}</Button>
          </div>
        </div>
      </NowCard>
    )
  }

  return (
    <NowCard data-doc-section='order-history-card' data-doc-status={order.status}>
      <div className='band'>
        {top}
        <h3>{view.title}</h3>
        <EstimateText view={view} className='time' />
        <StepSegments view={view} />
      </div>
      <div className='body'>
        <div className='items'><DishThumbs order={order} />{summary}</div>
        <div className='actions'>
          <Button data-doc-control='order-history-track' color='primary' size='md' fullWidth onClick={() => onOpen(order)}>{t('ORDERS_TRACK', 'Track order')}</Button>
          {unread > 0 && (
            <Button data-doc-control='order-history-messages' color='neutral' appearance='outline' size='md' fullWidth onClick={() => onMessages(order)}>
              <Icon name='message' aria-hidden='true' />
              {newMessagesText(unread, t)}
            </Button>
          )}
        </div>
      </div>
    </NowCard>
  )
}

/** A past order as a receipt row: when, the store, its dishes and what to do with it. */
const HistoryRow = ({ order, now, current, isDesktop, onSelect, onOpen, onReorder, onReview, canReorder, canReview }) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const [{ parsePrice }] = useUtils()
  const view = useOrderView(order, now)
  const date = deliveryMoment(order)
  const count = dishCount(order)
  const notDelivered = isNotDelivered(order)
  const items = itemsText(count, t)
  const label = `${orderTitle(order, t)} · ${t('ORDER', 'Order')} #${orderNumber(order)} · ${date.format('ll')}`
  return (
    <Row data-id={orderKey(order)} data-current={current ? 'true' : undefined} data-doc-section='order-history-card' data-doc-status={order.status}>
      <div className='date'>
        <span className='day'>{date.format('D')}</span>
        <span className='month'>{date.format('MMM')}</span>
      </div>
      <div>
        <div className='name'>
          <CardLink
            as='button'
            $card='order_card'
            aria-label={label}
            aria-current={isDesktop && current ? 'true' : undefined}
            onClick={() => (isDesktop ? onSelect(order) : onOpen(order))}
          >
            <bdi>{orderTitle(order, t)}</bdi>
          </CardLink>
        </div>
        <div className='thumbs'><DishThumbs order={order} /></div>
        <div className='sub'>
          {themeVisible(theme, 'orders.order_number') && <span><bdi>#{orderNumber(order)}</bdi></span>}
          <span>{items}</span>
          {notDelivered || view.scheduled
            ? <StatusBadge view={view} />
            : <span>{statusWord(view, t)}</span>}
        </div>
      </div>
      <div className='end'>
        {themeVisible(theme, 'orders.total') && <span className='total'>{parsePrice(orderTotal(order))}</span>}
        {canReorder(order) && (
          <Button data-doc-control='order-history-reorder' color='neutral' appearance='outline' size='md' onClick={() => onReorder(order)}>
            <Icon name='arrowLeftRight' aria-hidden='true' />
            {t('REORDER', 'Reorder')}
          </Button>
        )}
        {!isDesktop && canReview(order) && (
          <Button data-doc-control='order-history-review' color='neutral' appearance='outline' size='md' onClick={() => onReview(order)}>
            <Icon name='star' aria-hidden='true' />
            {t('REVIEW', 'Review')}
          </Button>
        )}
      </div>
    </Row>
  )
}

/** The order of the history picked on a wide screen: what it had and what to do with it, without leaving the list. */
const OrderPreview = ({ order, now, canReorder, canReview, onOpen, onReorder, onReview, onStore, handleUpdateOrderList }) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const [{ parsePrice, optimizeImage, timeFormat }] = useUtils()
  const { orderTypes } = generalUtilities()
  const view = useOrderView(order, now)
  const typeText = orderTypes?.find((type) => type.value === order.delivery_type)?.text
  const store = orderStores(order)[0]
  return (
    <Preview aria-label={t('ORDERS_PREVIEW', 'Order preview')} data-doc-section='order-history-preview'>
      <div className='head'>
        <StoreLogos order={order} />
        <div className='who'>
          <h2><bdi>{orderTitle(order, t)}</bdi></h2>
          <p className='meta'>
            {t('ORDER', 'Order')} <bdi>#{orderNumber(order)}</bdi>
            {order.delivery_datetime_utc ? ` · ${orderDateText(order, timeFormat)}` : ''}
            {typeText ? ` · ${typeText}` : ''}
          </p>
          <StatusBadge view={view} />
        </div>
      </div>
      <ul className='lines'>
        {orderProducts(order).map((product, index) => (
          <li key={product.id ?? index}>
            {product.images
              ? <img src={optimizeImage(product.images, 'h_86,c_limit')} alt='' loading='lazy' decoding='async' style={{ width: '100%' }} />
              : <span aria-hidden='true' />}
            <span>
              <bdi>{product.name}</bdi>
              <span className='qty'>× {product.quantity || 1}</span>
            </span>
            <span>{parsePrice(product.total ?? (product.price || 0) * (product.quantity || 1))}</span>
          </li>
        ))}
      </ul>
      <div className='grand'><span>{t('TOTAL', 'Total')}</span><span>{parsePrice(orderTotal(order))}</span></div>
      <div className='actions'>
        <Button data-doc-control='order-history-view' color='primary' size='md' onClick={() => onOpen(order)}>{t('VIEW_ORDER', 'View Order')}</Button>
        {canReorder(order) && <Button data-doc-control='order-history-reorder' color='neutral' appearance='outline' size='md' onClick={() => onReorder(order)}>{t('REORDER', 'Reorder')}</Button>}
        {canReview(order) && <Button data-doc-control='order-history-review' color='neutral' appearance='outline' size='md' onClick={() => onReview(order)}>{t('REVIEW', 'Review')}</Button>}
        {store?.slug && !isGroupOrder(order) && (
          <Button data-doc-control='order-history-store' color='neutral' appearance='outline' size='md' onClick={() => onStore(store)}>
            <Icon name='store' aria-hidden='true' />
            {t('ORDERS_VIEW_STORE', 'View store')}
          </Button>
        )}
        {!isGroupOrder(order) && themeVisible(theme, 'orders.favorite') && (
          <OrderFavorite order={order} handleUpdateOrderList={handleUpdateOrderList} />
        )}
      </div>
    </Preview>
  )
}

const TimelineSkeleton = () => {
  const theme = useTheme()
  const row = { height: themeControlHeight(theme, 'choice'), style: { marginBottom: themeSpace(theme, 'md') } }
  return (
    <div aria-busy='true' data-doc-section='order-history-loading'>
      <Skeleton width='30%' style={{ marginBottom: themeSpace(theme, 'md') }} />
      <Skeleton height={themeControlHeight(theme, 'choice')} count={2} style={{ marginBottom: themeSpace(theme, 'md') }} />
      <Skeleton width='30%' style={{ marginBottom: themeSpace(theme, 'md') }} />
      <Skeleton {...row} count={3} />
    </div>
  )
}

const TimelineOrdersUI = (props) => {
  const {
    orderList,
    pagination,
    loadMoreOrders,
    loadOrders,
    handleReorder,
    handleRemoveCart,
    handleUpdateOrderList,
    reorderState,
    onRedirectPage,
    onBusinessClick
  } = props
  const [, t] = useLanguage()
  const theme = useTheme()
  const location = useLocation()
  const history = useHistory()
  const { width } = useWindowSize()
  const now = useNow()
  const { sections } = usePageSections('orders')
  const isDesktop = width >= DESKTOP

  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [selectedKey, setSelectedKey] = useState(null)
  const headingRef = useRef(null)
  const wasDishesView = useRef(false)

  const orders = useMemo(() => mergeGroupOrders(orderList.orders), [orderList.orders])
  const loading = orderList.loading && orders.length === 0
  const failed = !!orderList.error && orders.length === 0

  // the first pages load on their own, so the counts and the dishes are of more than the last orders
  useEffect(() => {
    if (orderList.loading || orderList.error || !pagination?.totalPages) return
    if (pagination.currentPage < pagination.totalPages && pagination.currentPage <= AUTO_PAGES) loadMoreOrders()
  }, [orderList.loading, pagination?.currentPage, pagination?.totalPages])
  const hasMore = !!pagination?.totalPages && pagination.currentPage < pagination.totalPages

  useReorderRedirect({ reorderState, orders, onRedirectPage })
  const { reorder, dialog: reorderDialog } = useReorder({ handleReorder, handleRemoveCart })
  // the list is read again when the review ends: the driver's `user_review` comes from the API
  const { open: openReview, dialog: reviewDialog, pending: reviewPending } = useOrderReview({ handleUpdateOrderList, onRefresh: () => loadOrders(false, false, false, true) })

  // what the theme shows (pages.orders sections and visibility.orders.*), as the orders page always did
  const keys = sections.filter((section) => section.group === 'main' && section.visible).map((section) => section.key)
  const showTabsPart = sections.find((section) => section.key === 'tabs')?.visible !== false
  const showHistory = keys.includes('past_orders')
  const canReorder = (order) => !!order.cart && typeof order.id === 'number' && themeVisible(theme, 'orders.reorder_button')
  const canReview = (order) => groupOfStatus(order.status) === 'past' && !isNotDelivered(order) && reviewPending(order) && themeVisible(theme, 'orders.review_order_button')

  const byGroup = (group) => orders.filter((order) => groupOfStatus(order.status) === group)
  const nowOrders = keys
    .filter((key) => key === 'upcoming_orders' || key === 'active_orders')
    .flatMap((key) => (key === 'upcoming_orders'
      ? byGroup('upcoming').sort((a, b) => deliveryMoment(a) - deliveryMoment(b))
      : sortRecentFirst(byGroup('active'))))
  const pastOrders = useMemo(() => (showHistory ? sortRecentFirst(byGroup('past')) : []), [orders, showHistory])

  const dishes = showTabsPart && showHistory && !themeHidden(theme, 'orders.products_tab') ? previousDishes(orders) : []
  const stores = showTabsPart && showHistory && !themeHidden(theme, 'orders.business_tab') ? storeFilters(pastOrders) : []
  const notDelivered = pastOrders.filter(isNotDelivered)
  const chips = stores.length >= 2
    ? [{ key: 'all', count: pastOrders.length }, ...stores.map((item) => ({ key: `store:${item.id}`, store: item.store, count: item.count })), ...(notDelivered.length ? [{ key: 'canceled', count: notDelivered.length }] : [])]
    : []
  const activeFilter = chips.some((chip) => chip.key === filter) ? filter : 'all'

  const folded = fold(query)
  const inFilter = (order) => activeFilter === 'all' ||
    (activeFilter === 'canceled' ? isNotDelivered(order) : orderStores(order).some((store) => `store:${store.id}` === activeFilter))
  const shown = pastOrders.filter((order) => inFilter(order) && (!folded || searchText(order).includes(folded)))
  const months = byMonth(shown)

  // what the search screen suggests : the stores, dishes and order numbers of the history that hold the term
  const suggestOrders = (term) => {
    const wanted = fold(term)
    const stores = pastOrders.flatMap(orderStores).filter((store, at, all) => all.findIndex((other) => other.id === store.id) === at && fold(store.name).includes(wanted))
    const dishNames = [...new Set(pastOrders.flatMap(orderProducts).map((product) => String(product.name || '').replace(/\s+/g, ' ').trim()))].filter((name) => name && fold(name).includes(wanted))
    const numbered = pastOrders.filter((order) => String(orderNumber(order)).includes(wanted))
    return [
      { title: t('SEARCH_GROUP_STORES', 'Stores'), items: stores.map((store) => ({ key: `store-${store.id}`, label: store.name, image: store.logo, imageDark: store.logo_dark, storeLogo: true, icon: 'store', term: store.name })) },
      { title: t('SEARCH_GROUP_DISHES', 'Dishes'), items: dishNames.map((name) => ({ key: `dish-${name}`, label: name, icon: 'bag', term: name })) },
      { title: t('SEARCH_GROUP_ORDER_NUMBERS', 'Order numbers'), items: numbered.map((order) => ({ key: `order-${orderKey(order)}`, label: `#${orderNumber(order)}`, sub: orderTitle(order, t), icon: 'receipt', term: String(orderNumber(order)) })) }
    ]
  }
  const selected = shown.find((order) => orderKey(order) === selectedKey) ?? shown[0]

  const onOpen = (order) => openOrderPage(order, onRedirectPage)
  const onMessages = () => onRedirectPage && onRedirectPage({ page: 'messages' })
  const onStore = (store) => onBusinessClick && onBusinessClick(store)

  // "See all" of Order again is a view of its own, in the address (?view=dishes)
  const viewDishes = new URLSearchParams(location.search).get('view') === 'dishes' && dishes.length > 0
  const goView = (name) => {
    const search = new URLSearchParams(location.search)
    if (name) search.set('view', name)
    else search.delete('view')
    history.push({ pathname: location.pathname, search: search.toString() ? `?${search.toString()}` : '', state: location.state })
  }
  useEffect(() => {
    if (viewDishes) headingRef.current?.focus({ preventScroll: true })
    else if (wasDishesView.current) document.querySelector('[data-doc-control="reorder-again-all"]')?.focus({ preventScroll: true })
    wasDishesView.current = viewDishes
  }, [viewDishes])

  if (loading) return <TimelineSkeleton />
  if (failed) return <LoadError onRetry={() => loadOrders(false, false, false, true)} />
  if (!nowOrders.length && !pastOrders.length) return <NoOrders onRedirectPage={onRedirectPage} t={t} />

  if (viewDishes) {
    return (
      <>
        <Back>
          <Button data-doc-control='order-history-back' appearance='link' type='button' onClick={() => goView(null)} aria-label={`${t('BACK', 'Back')}: ${t('MY_ORDERS', 'My orders')}`}>
            <Icon name={theme.rtl ? 'arrowRight' : 'arrowLeft'} aria-hidden='true' />
            {t('BACK', 'Back')}
          </Button>
        </Back>
        <Block>
          <h2 ref={headingRef} tabIndex={-1}>{t('ORDER_AGAIN', 'Order again')} <span className='count'>· {dishes.length}</span></h2>
          <ReorderAgain view='grid' products={dishes} onBusinessClick={onBusinessClick} />
        </Block>
      </>
    )
  }

  const historyBlock = showHistory && pastOrders.length > 0 && (
    <Block data-doc-section='order-history-group' data-doc-group='past'>
      <h2>{t('ORDERS_HISTORY', 'History')}</h2>
      <SearchBox>
        <SearchField
          scope='orders'
          dataDocControl='order-history-search'
          search={query}
          onSearch={setQuery}
          placeholder={t('ORDERS_SEARCH', 'Search by store or dish')}
          suggest={suggestOrders}
          count={(term) => pastOrders.filter((order) => inFilter(order) && searchText(order).includes(fold(term))).length}
        />
      </SearchBox>
      {chips.length > 0 && (
        <Filters role='group' aria-label={t('ORDERS_FILTER_LABEL', 'Filter the history')}>
          {chips.map((chip) => {
            const name = chip.key === 'all' ? t('ALL', 'All') : chip.key === 'canceled' ? t('ORDERS_FILTER_CANCELED', 'Canceled') : chip.store.name
            return (
              <Chip
                key={chip.key}
                selected={activeFilter === chip.key}
                aria-label={`${name} (${chip.count})`}
                data-doc-control='order-history-filter'
                onClick={() => setFilter(activeFilter === chip.key ? 'all' : chip.key)}
              >
                {entityLogo(theme, chip.store).src && <img className='logo' src={entityLogo(theme, chip.store).src} data-logo-plate={entityLogo(theme, chip.store).plate || undefined} alt='' loading='lazy' />}
                <bdi>{name}</bdi>
                <span className='n' aria-hidden='true'>{chip.count}</span>
              </Chip>
            )
          })}
        </Filters>
      )}
      <Sr role='status' aria-live='polite'>{t('ORDERS_SHOWING', 'Showing _count_ in the history').replace('_count_', shown.length)}</Sr>
      {months.map((month) => (
        <div key={month.key}>
          <Month>{month.date.format('MMMM YYYY')}</Month>
          <Rows>
            {month.orders.map((order) => (
              <HistoryRow
                key={orderKey(order)}
                order={order}
                now={now}
                current={isDesktop && !!selected && orderKey(selected) === orderKey(order)}
                isDesktop={isDesktop}
                onSelect={(item) => setSelectedKey(orderKey(item))}
                onOpen={onOpen}
                onReorder={reorder}
                onReview={openReview}
                canReorder={canReorder}
                canReview={canReview}
              />
            ))}
          </Rows>
        </div>
      ))}
      {shown.length === 0 && (
        <None>
          <p>{folded ? t('ORDERS_NO_MATCH', 'Nothing matches “_query_”').replace('_query_', query.trim()) : t('ORDERS_NO_FILTER', 'No orders in this filter')}</p>
          <Button color='neutral' appearance='outline' size='md' onClick={() => { if (folded) setQuery(''); else setFilter('all') }}>
            {folded ? t('ORDERS_CLEAR_SEARCH', 'Clear search') : t('ORDERS_SHOW_ALL', 'Show all')}
          </Button>
        </None>
      )}
      {hasMore && !orderList.loading && (
        <More>
          <Button
            data-doc-control='order-history-load-more'
            {...slotButtonOptions(theme, 'orders_page', 'load_more', { color: 'primary', appearance: 'outline' })}
            shape='text'
            onClick={() => loadMoreOrders()}
          >
            {t('LOAD_MORE_ORDERS', 'Load more orders')}
          </Button>
        </More>
      )}
    </Block>
  )

  const nowBlock = nowOrders.length > 0 && (
    <Block data-doc-section='order-history-group' data-doc-group='now'>
      <h2>{t('ORDERS_NOW', 'Now')} <span className='count'>· {nowOrders.length}</span></h2>
      <NowList>
        {nowOrders.map((order) => <NowOrder key={orderKey(order)} order={order} now={now} onOpen={onOpen} onMessages={onMessages} />)}
      </NowList>
    </Block>
  )

  // Now and the history in the order the theme gives their sections; Order again is the step between them
  const nowFirst = keys.findIndex((key) => key === 'upcoming_orders' || key === 'active_orders') <= keys.indexOf('past_orders') ||
    !keys.includes('past_orders')
  const again = dishes.length > 0 && (
    <Block as='div' data-doc-section='order-history-again'>
      <ReorderAgain products={dishes} onBusinessClick={onBusinessClick} onSeeAll={() => goView('dishes')} />
    </Block>
  )
  const main = nowFirst ? <>{nowBlock}{again}{historyBlock}</> : <>{historyBlock}{again}{nowBlock}</>

  return (
    <>
      {isDesktop && historyBlock
        ? (
          <Columns>
            <div>{main}</div>
            {/* a search or a filter with no results leaves the column empty, so the page does not jump */}
            {selected
              ? (
                <OrderPreview
                  order={selected}
                  now={now}
                  canReorder={canReorder}
                  canReview={canReview}
                  onOpen={onOpen}
                  onReorder={reorder}
                  onReview={openReview}
                  onStore={onStore}
                  handleUpdateOrderList={handleUpdateOrderList}
                />
                )
              : <div aria-hidden='true' />}
          </Columns>
          )
        : main}
      {reorderDialog}
      {reviewDialog}
    </>
  )
}

export const TimelineOrders = (props) => {
  const [, t] = useLanguage()
  const hasGiftCardsLink = useGiftCardsInWallet()
  const { onRedirectPage } = props
  return (
    <>
      <AccountInviteOnEnter entry='orders' />
      <Container data-doc-section='order-history'>
        <Title>{t('MY_ORDERS', 'My Orders')}</Title>
        {hasGiftCardsLink && <GiftCardsLink onRedirectPage={onRedirectPage} />}
        <OrderList
          {...props}
          UIComponent={TimelineOrdersUI}
          orderStatus={ALL_STATUSES}
          noGiftCardOrders
          useDefualtSessionManager
          paginationSettings={{ initialPage: 1, pageSize: 30, controlType: 'infinity' }}
          handleRedirectToCheckout={(uuid) => onRedirectPage && onRedirectPage({ page: 'checkout', params: { cartUuid: uuid } })}
        />
      </Container>
    </>
  )
}

export default TimelineOrders
