import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useTheme } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useOrder } from '~components/contexts/OrderContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { BusinessController as BusinessSingleCard } from '~components/components/BusinessController'
import { SingleProductCard as ProductController } from '~components/components/SingleProductCard'
import { SingleOrderCard as OrderController } from '~components/components/SingleOrderCard'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { SheetOverlay } from '~ui/src/components/Overlay/overlays'
import { Confirm } from '~ui/src/components/Confirm'
import { generalUtilities } from '~ui/utils'
import { StoreRow, initialsOf } from '~ui/src/components/BusinessesListing/layouts/OriginalBusinessesListing/ListLayout/StoreRow'
import { useCardVisibility } from '~ui/src/components/BusinessesListing/layouts/OriginalBusinessesListing/cardVisibility'
import { isDeliveryOrder } from '~ui/src/components/BusinessesListing/layouts/OriginalBusinessesListing/listModel'
import { CardLink } from '~ui/src/styles/Card'
import { businessLogoPlaceholder, themeImage } from '~/utils/themeTokens'
import { entityLogoOr } from '~/utils/siteBranding'
import { themeHidden, themeVisible } from '~/utils/themeVisibility'
import { DISHES, ORDERS, STORES, dishOf, dishStores } from './favoritesModel'
import { useOrderReview } from './useOrderReview'
import {
  DishBody,
  DishCard,
  DishPhoto,
  DishStore,
  HeartSlot,
  Item,
  Dimmed,
  Logo,
  OrderActions,
  OrderButtons,
  OrderInitials,
  OrderMid,
  OrderRow,
  OrderTotal,
  Price,
  SrOnly,
  StoreChoice,
  StoreLogo,
  Unavailable,
  UndoStrip
} from './favoritesStyles'

const withValue = (text, key, value) => text.replace(`_${key}_`, value)

/**
 * The page's memory of what the customer took off during this visit: it stays where it was, dimmed, with Undo, until the
 * page is left (the favorites are not asked for again, so nothing jumps under the finger). `restores` counts how many times
 * a favorite came back: a row that keeps its own state (the store's heart) is drawn again with it.
 */
export const useRemoved = () => {
  const [state, setState] = useState(() => ({ gone: new Set(), restored: new Map() }))
  const change = (kind, id, off) => setState((current) => {
    const key = `${kind}:${id}`
    if (current.gone.has(key) === off) return current
    const gone = new Set(current.gone)
    const restored = new Map(current.restored)
    if (off) gone.add(key)
    else {
      gone.delete(key)
      restored.set(key, (restored.get(key) || 0) + 1)
    }
    return { gone, restored }
  })
  return useMemo(() => ({
    set: state.gone,
    has: (kind, id) => state.gone.has(`${kind}:${id}`),
    restores: (kind, id) => state.restored.get(`${kind}:${id}`) || 0,
    mark: (kind, id) => change(kind, id, true),
    unmark: (kind, id) => change(kind, id, false)
  }), [state])
}

// A button whose request is on its way shows it and answers no click until it answers (a second tap would send the same request
// again); it keeps the focus, so the page can move it where it belongs when the request is done
const useInFlight = () => {
  const [busy, setBusy] = useState(false)
  const pending = async (action) => {
    setBusy(true)
    try { await action() } finally { setBusy(false) }
  }
  return [busy, pending]
}

// What each controller says when its favorite changes: `favorite: false` is taken off, `true` is back
const tracker = (removed, kind) => (id, changes) => (changes?.favorite ? removed.unmark(kind, id) : removed.mark(kind, id))

// The button of the "Removed · Undo" strip. It saves the favorite again with the submodule's controller of that kind
// (the same POST the heart sends), so a second instance of the controller is its UIComponent.
const UndoButton = ({ label, onUndo }) => {
  const [, t] = useLanguage()
  const [busy, pending] = useInFlight()
  return (
    <Button size='sm' appearance='outline' color='neutral' loading={busy} aria-label={withValue(t('FAVORITES_UNDO_NAME', 'Undo: save _name_ again'), 'name', label)} onClick={() => pending(onUndo)}>
      {t('FAVORITES_UNDO', 'Undo')}
    </Button>
  )
}

// (the controllers hand their props on to the UIComponent: `label` is the name Undo says)
const UndoStoreUI = ({ label, handleFavoriteBusiness }) => <UndoButton label={label} onUndo={() => handleFavoriteBusiness(true)} />
const UndoDishUI = ({ label, handleFavoriteProduct }) => <UndoButton label={label} onUndo={() => handleFavoriteProduct(true)} />
const UndoOrderUI = ({ label, handleFavoriteOrder }) => <UndoButton label={label} onUndo={() => handleFavoriteOrder(true)} />

const UndoStore = ({ business, track }) => (
  <BusinessSingleCard business={business} label={business.name} handleUpdateBusinessList={track} UIComponent={UndoStoreUI} />
)

const UndoDish = ({ product, track }) => (
  <ProductController product={product} label={product.name} handleUpdateProducts={track} UIComponent={UndoDishUI} />
)

const UndoOrder = ({ order, track, label }) => (
  <OrderController order={order} label={label} handleUpdateOrderList={track} UIComponent={UndoOrderUI} />
)

// The heart of a row, where the focus goes back to when its favorite is restored
const HEART = 'button[aria-pressed], [data-doc-control="favorite-heart"]'

/**
 * A favorite that can be taken off. Gone, its content stays dimmed and out of reach (`inert`) and the strip over it says
 * so with Undo, not dimmed so its text keeps its contrast. The focus follows the customer: from the heart they pressed to
 * Undo, and back to the heart when it is restored. A live region that is always there announces it.
 */
export const Removable = ({ cell, gone, undo, doc, children }) => {
  const [, t] = useLanguage()
  const dimmed = useRef(null)
  const strip = useRef(null)
  const inStrip = useRef(false)
  useEffect(() => {
    const node = dimmed.current
    // (read before the content is made inert: it takes the focus out of it)
    const hadFocus = !!node && node.contains(document.activeElement)
    node?.toggleAttribute('inert', !!gone)
    if (gone && hadFocus) strip.current?.querySelector('button')?.focus()
    if (!gone && inStrip.current) {
      inStrip.current = false
      node?.querySelector(HEART)?.focus()
    }
  }, [gone])
  return (
    <Item $cell={cell} data-doc-state={gone ? 'removed' : undefined} {...(gone ? undefined : doc)}>
      <Dimmed ref={dimmed} $gone={gone} aria-hidden={gone ? 'true' : undefined}>{children}</Dimmed>
      <SrOnly role='status' aria-live='polite' aria-atomic='true'>{gone ? t('FAVORITES_REMOVED', 'Removed') : ''}</SrOnly>
      {gone && (
        <UndoStrip ref={strip} onFocus={() => { inStrip.current = true }}>
          <div>
            <span>{t('FAVORITES_REMOVED', 'Removed')}</span>
            {undo}
          </div>
        </UndoStrip>
      )}
    </Item>
  )
}

/* ------------------------------------------------------------------ stores */

/**
 * A store of the favorites: a row like the ones of the store list design (`StoreRow`), with its heart. The heart takes it off
 * and the strip over the row offers Undo (the row is drawn again then, with its heart on). Distance only when there is an
 * address to measure from.
 */
export const StoreItem = ({ business, removed, actions, hasLocation }) => {
  const theme = useTheme()
  const [orderState] = useOrder()
  const show = useCardVisibility()
  const track = tracker(removed, STORES)
  const item = useMemo(() => ({ ...business, favorite: true, distance: hasLocation ? business.distance : undefined }), [business, hasLocation])
  return (
    <Removable
      gone={removed.has(STORES, business.id)}
      undo={<UndoStore business={item} track={track} />}
      doc={{ 'data-doc-section': 'favorite-business-card', 'data-doc-business-id': business.id, 'data-doc-business-open': String(Boolean(business.open)) }}
    >
      <StoreRow
        key={removed.restores(STORES, business.id)}
        business={item}
        nameAs='h3'
        delivery={isDeliveryOrder(orderState?.options?.type)}
        show={{ ...show, distance: show.distance && hasLocation }}
        showFeatured={themeVisible(theme, 'business_card.featured')}
        businessUrlTemplate={actions.businessUrlTemplate}
        handleCustomClick={actions.openStore}
        onSchedule={actions.schedule}
        handleUpdateBusinessList={track}
      />
    </Removable>
  )
}

/* ------------------------------------------------------------------ dishes */

// The heart of a card that takes it off the favorites (an action, not a switch: its name says what it removes)
const RemoveHeart = ({ label, onRemove, inline }) => {
  const [, t] = useLanguage()
  const [busy, pending] = useInFlight()
  return (
    <HeartSlot $inline={inline}>
      <Button favorite bleed data-doc-control='favorite-heart' loading={busy} aria-label={withValue(t('FAVORITES_REMOVE_NAME', 'Remove _name_ from your favorites'), 'name', label)} onClick={() => pending(onRemove)}>
        <Icon name='heartFilled' aria-hidden='true' />
      </Button>
    </HeartSlot>
  )
}

const DishUI = ({ product, handleFavoriteProduct, actions, onChoose }) => {
  const theme = useTheme()
  const [, t] = useLanguage()
  const [{ parsePrice, optimizeImage }] = useUtils()
  const stores = dishStores(product)
  const first = stores[0]
  const dummy = themeHidden(theme, 'product.dummy_image') ? null : themeImage(theme, 'placeholder.product')
  const photo = product.images || dummy
  const logoOf = (business) => entityLogoOr(theme, business, businessLogoPlaceholder(theme))
  // one store: the store at that dish; several: ask which; none sells it now: say so
  const open = () => (stores.length > 1 ? onChoose(product, stores) : actions.openDish(first, dishOf(product)))
  return (
    <DishCard data-doc-section='favorite-dish-card' data-doc-product-id={product.id}>
      <DishPhoto $image={photo && optimizeImage ? optimizeImage(photo, 'h_400,c_limit') : photo} role={product.images ? 'img' : undefined} aria-label={product.images ? product.name : undefined} />
      {themeVisible(theme, 'product.favorite') && <RemoveHeart label={product.name} onRemove={() => handleFavoriteProduct(false)} />}
      <DishBody>
        <h3>
          {stores.length
            ? <CardLink as='button' $card='product_card' onClick={open}>{product.name}</CardLink>
            : product.name}
        </h3>
        {stores.length > 1
          ? <DishStore><span>{withValue(t('FAVORITES_IN_STORES', 'In _count_ stores'), 'count', stores.length)}</span></DishStore>
          : first && <DishStore><StoreLogo $image={logoOf(first).src} data-logo-plate={logoOf(first).plate || undefined} aria-hidden='true' /><span>{first.name}</span></DishStore>}
        {!stores.length && <Unavailable>{t('NOT_AVAILABLE_BUSINESSE', 'Business is not available for this product')}</Unavailable>}
        {product.price != null && <Price>{parsePrice(product.price)}</Price>}
      </DishBody>
    </DishCard>
  )
}

export const DishItem = ({ product, removed, actions, onChoose }) => {
  const track = tracker(removed, DISHES)
  return (
    <Removable cell gone={removed.has(DISHES, product.id)} undo={<UndoDish product={product} track={track} />}>
      <ProductController product={product} handleUpdateProducts={track} actions={actions} onChoose={onChoose} UIComponent={DishUI} />
    </Removable>
  )
}

// The window that asks which store a dish of several stores is opened in
export const ChooseStore = ({ choice, onClose, actions }) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const [{ optimizeImage }] = useUtils()
  const { product, stores } = choice || {}
  return (
    <SheetOverlay open={!!choice} onClose={onClose} title={t('FAVORITES_CHOOSE_STORE', 'Choose a store')}>
      {choice && (
        <>
          <p>{withValue(withValue(t('FAVORITES_CHOOSE_STORE_FOR', '“_dish_” is sold in _count_ stores.'), 'dish', product.name), 'count', stores.length)}</p>
          <StoreChoice>
            {stores.map((store) => {
              const logo = entityLogoOr(theme, store, businessLogoPlaceholder(theme))
              return (
                <li key={store.id}>
                  <Button appearance='outline' color='neutral' size='md' fullWidth align='start' onClick={() => { onClose(); actions.openDish(store, dishOf(product)) }}>
                    <StoreLogo $image={optimizeImage && logo.src ? optimizeImage(logo.src, 'h_200,c_limit') : logo.src} data-logo-plate={logo.plate || undefined} aria-hidden='true' />
                    {store.name}
                    {store.open === false && <small>{t('CLOSED', 'Closed')}</small>}
                  </Button>
                </li>
              )
            })}
          </StoreChoice>
        </>
      )}
    </SheetOverlay>
  )
}

/* ------------------------------------------------------------------ orders */

// The order statuses that have ended (the ones whose order can be reviewed): the page has always used this list
const PAST_ORDERS = [1, 2, 5, 6, 10, 11, 12, 15, 16, 17]

const OrderUI = ({ order, handleFavoriteOrder, handleRemoveCart, handleReorder, cartState, actions }) => {
  const theme = useTheme()
  const [, t] = useLanguage()
  const [{ carts }] = useOrder()
  const [{ parsePrice, parseDate, optimizeImage }] = useUtils()
  const { getOrderStatus } = generalUtilities()
  const [confirm, setConfirm] = useState(false)
  const review = useOrderReview(order)
  const group = order.business?.length > 1
  const business = group ? null : order.business
  const orderLogo = entityLogoOr(theme, business, '')
  const name = group ? `${t('GROUP_ORDER', 'Group Order')} ${t('INVOICE_NO', 'No.')} ${order.cart_group_id}` : (business?.name || t('GIFT_CARD', 'Gift Card'))
  const past = PAST_ORDERS.includes(order.status)
  const status = getOrderStatus(order.status)?.value
  const total = group ? order.total : (order.summary?.total ?? order.total)
  const canRepeat = !!order.cart && typeof order.id === 'number' && themeVisible(theme, 'orders.reorder_button')
  const cart = carts?.[`businessId:${order.business_id}`]
  const repeat = () => (cart?.products?.length > 0 ? setConfirm(true) : handleReorder(order.id))
  const summary = (order.products || []).map((product) => product.name).join(', ')
  const open = () => {
    window.sessionStorage.setItem('order-redirect', true)
    actions.goTo(order.cart_group_id
      ? { page: 'multi_orders', params: { orderId: order.cart_group_id } }
      : { page: 'order_detail', params: { orderId: order.uuid } })
  }
  return (
    <OrderRow data-doc-section='favorite-order-card' data-doc-order-id={order.id}>
      {orderLogo.src
        ? <Logo $image={optimizeImage ? optimizeImage(orderLogo.src, 'h_200,c_limit') : orderLogo.src} data-logo-plate={orderLogo.plate || undefined} aria-hidden='true' />
        : <OrderInitials aria-hidden='true'>{initialsOf(name)}</OrderInitials>}
      <OrderMid>
        <h3><CardLink as='button' $card='order_card' onClick={open}>{name}</CardLink></h3>
        <p>
          {t('ORDER_NUM', 'Order No.')} {order.id}
          {order.delivery_datetime_utc ? ` · ${parseDate(order.delivery_datetime_utc)}` : ''}
        </p>
        {summary && <p dir='auto'>{summary}</p>}
        {status && <p className='status'>{status}</p>}
      </OrderMid>
      <OrderActions>
        {total != null && <OrderTotal>{parsePrice(total)}</OrderTotal>}
        <OrderButtons>
          {past && review.canReview && (
            <Button size='sm' appearance='outline' color='neutral' aria-label={`${t('REVIEW', 'Review')} · ${name}`} onClick={review.open}>{t('REVIEW', 'Review')}</Button>
          )}
          {canRepeat && (
            <Button size='sm' color='primary' aria-label={`${t('ORDER_AGAIN', 'Order again')} · ${name}`} loading={cartState?.loading} disabled={cartState?.loading} onClick={repeat}>
              {t('ORDER_AGAIN', 'Order again')}
            </Button>
          )}
        </OrderButtons>
        {themeVisible(theme, 'orders.favorite') && !group && <RemoveHeart inline label={name} onRemove={() => handleFavoriteOrder(false)} />}
      </OrderActions>
      {review.dialog}
      <Confirm
        title={t('ORDER', 'Order')}
        content={t('QUESTION_DELETE_PRODUCTS_FROM_CART', 'Are you sure that you want to delete all products from cart?')}
        acceptText={t('ACCEPT', 'Accept')}
        open={confirm}
        onClose={() => { setConfirm(false); handleReorder(order.id) }}
        onCancel={() => { setConfirm(false); handleReorder(order.id) }}
        onAccept={() => { setConfirm(false); handleRemoveCart() }}
        closeOnBackdrop={false}
      />
    </OrderRow>
  )
}

export const OrderItem = ({ order, removed, actions, reorder }) => {
  const track = tracker(removed, ORDERS)
  const label = `${order.business?.name || ''} ${order.id}`.trim()
  return (
    <Removable gone={removed.has(ORDERS, order.id)} undo={<UndoOrder order={order} track={track} label={label} />}>
      <OrderController order={order} handleReorder={reorder} handleUpdateOrderList={track} actions={actions} UIComponent={OrderUI} />
    </Removable>
  )
}
