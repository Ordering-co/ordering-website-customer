import React, { useMemo } from 'react'
import { useTheme } from 'styled-components'

import { useConfig } from '~components/contexts/ConfigContext'
import { isWalletEnabled as isWalletConfigEnabled } from '~components/utils/configHelpers'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { Badge } from '~ui/src/styles/Badge'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { NotFoundSource } from '~ui/src/components/NotFoundSource'
import { buildOrderView } from '../../OrderDetails/orderView'
import { businessLogoPlaceholder } from '~/utils/themeTokens'
import { entityLogoOr } from '~/utils/siteBranding'
import { themeHidden } from '~/utils/themeVisibility'
import { orderProducts, orderStores } from '../ordersModel'
import { Logos, Panel, Thumbs, WalletLink } from './orderPartsStyles'

/* The parts of an order both designs draw the same way. */

/** The order as the order's page says it (four steps, the estimated time, finished or not), at the moment `now`. */
export const useOrderView = (order, now) => {
  const [, t] = useLanguage()
  const [{ configs }] = useConfig()
  const [{ timeFormat }] = useUtils()
  return useMemo(() => buildOrderView({ order, info: {}, statusText: '', t, now, configs, timeFormat }), [order, now, configs, timeFormat])
}

/** The status in the customer's words: the step it is in, or what ended it (canceled, not completed, scheduled). */
export const statusWord = (view, t) => {
  if (view.terminal) return view.title
  if (view.scheduled) return t('STORE_ORDER_SCHEDULED', 'Order scheduled')
  return view.steps[view.step]?.label ?? ''
}

/** The color of the status: the order is going (primary), done (success), did not end well (danger) or waits for its day (warning). */
export const statusVariant = (view) => {
  if (view.terminal) return 'danger'
  if (view.scheduled) return 'warning'
  return view.done ? 'success' : 'primary'
}

/** `1 item`, `3 items` */
export const itemsText = (count, t) => (count === 1
  ? t('ORDER_VIEW_ONE_ITEM', '1 item')
  : t('ORDER_VIEW_ITEMS', '_count_ items').replace('_count_', count))

/** `1 new message`, `3 new messages` */
export const newMessagesText = (count, t) => (count === 1
  ? t('ORDERS_NEW_MESSAGE', '1 new message')
  : t('ORDERS_NEW_MESSAGES', '_count_ new messages').replace('_count_', count))

export const StatusBadge = ({ view, ...props }) => {
  const [, t] = useLanguage()
  return <Badge $variant={statusVariant(view)} $size='md' {...props}>{statusWord(view, t)}</Badge>
}

/** The logo of the store, two of them overlapped for an order of several stores; nothing when the theme hides logos. */
export const StoreLogos = ({ order, size = 'md' }) => {
  const theme = useTheme()
  const [{ optimizeImage }] = useUtils()
  const placeholder = businessLogoPlaceholder(theme)
  const logos = orderStores(order).slice(0, 2).map((store) => entityLogoOr(theme, store, placeholder)).filter((logo) => logo.src)
  if (!logos.length) return null
  return (
    <Logos $size={size} aria-hidden='true'>
      {logos.map((logo, index) => <img key={index} src={optimizeImage(logo.src, 'h_400,c_limit')} data-logo-plate={logo.plate || undefined} alt='' loading='lazy' decoding='async' />)}
    </Logos>
  )
}

/** The pictures of what was ordered (the initial of the dish without one). */
export const DishThumbs = ({ order, max = 4, size = 'sm' }) => {
  const [{ optimizeImage }] = useUtils()
  const products = orderProducts(order).slice(0, max)
  if (!products.length) return null
  return (
    <Thumbs $size={size} aria-hidden='true'>
      {products.map((product, index) => (product.images
        ? <img key={index} src={optimizeImage(product.images, 'h_86,c_limit')} alt='' loading='lazy' decoding='async' />
        : <span key={index} className='initial'>{(String(product.name || '').match(/\p{L}/u)?.[0] || '·').toUpperCase()}</span>))}
    </Thumbs>
  )
}

/** The empty state of the page: no orders at all, with the way to the stores. */
export const NoOrders = ({ onRedirectPage, t }) => (
  <div data-doc-section='order-history-empty'>
    <NotFoundSource variant='empty' headingLevel='h2' icon='receipt' content={t('YOU_DONT_HAVE_ORDERS', 'You don\'t have any orders')}>
      <Button data-doc-control='order-history-empty-action' color='primary' size='md' onClick={() => onRedirectPage && onRedirectPage({ page: 'search' })}>
        {t('ORDER_NOW', 'Order now')}
      </Button>
    </NotFoundSource>
  </div>
)

/** The orders did not load: what happened and a way to try again, in place. */
export const LoadError = ({ onRetry }) => {
  const [, t] = useLanguage()
  return (
    <Panel role='alert' data-doc-section='order-history-error'>
      <Icon name='warning' aria-hidden='true' />
      <h2>{t('ORDERS_LOAD_ERROR', 'We couldn’t load your orders')}</h2>
      <p>{t('ORDERS_LOAD_ERROR_HELP', 'Check your connection and try again.')}</p>
      <Button data-doc-control='order-history-retry' color='primary' size='md' onClick={onRetry}>{t('RETRY', 'Retry')}</Button>
    </Panel>
  )
}

/** The gift cards live in the wallet: a link to it where their tab was (the theme's `orders.gift_cards_tab` and the site's gift cards decide). */
export const useGiftCardsInWallet = () => {
  const theme = useTheme()
  const [{ configs }] = useConfig()
  const walletOn = configs?.cash_wallet?.value && isWalletConfigEnabled(configs)
  const giftOff = configs?.platform_store_giftcard_enabled?.value === '0' || configs?.platform_store_giftcard_enabled?.value === false
  return !!walletOn && !giftOff && !themeHidden(theme, 'orders.gift_cards_tab')
}

export const GiftCardsLink = ({ onRedirectPage }) => {
  const [, t] = useLanguage()
  return (
    <WalletLink data-doc-section='order-history-gift-cards'>
      <Button
        data-doc-control='order-history-gift-cards'
        appearance='link'
        type='button'
        href='/wallets?wallet=gift_card'
        onClick={(event) => {
          event.preventDefault()
          onRedirectPage && onRedirectPage({ page: 'wallets', search: '?wallet=gift_card' })
        }}
      >
        {t('ORDERS_GIFT_CARDS_IN_WALLET', 'Your gift cards are now in Wallet')}
      </Button>
    </WalletLink>
  )
}
