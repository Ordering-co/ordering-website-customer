import React from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { LazyDialog } from '~ui/src/components/Overlay/lazyOverlay'
import { Button } from '~ui/src/design-system/components/Button'
import { DialogBody } from './styles'

const lineReason = (t, reason) => {
  switch (reason) {
    case 'out_of_stock': return t('SOLD_OUT', 'Sold out')
    case 'disabled': return t('DISABLED_PRODUCT', 'Disabled product')
    case 'snoozed': return t('FRANCHISE_CART_TEMPORARY', 'Temporarily unavailable')
    case 'unavailable_option': return t('FRANCHISE_CART_OPTION', 'A selected option is unavailable')
    case 'unavailable_ingredient': return t('FRANCHISE_CART_INGREDIENT', 'A selected ingredient is unavailable')
    case 'unavailable_service': return t('FRANCHISE_CART_SERVICE', 'The selected service is unavailable')
    case 'ambiguous_match':
    case 'missing_key': return t('FRANCHISE_CART_NO_MATCH', 'Couldn’t match this item at this location')
    case 'not_found': return t('FRANCHISE_CART_NOT_SOLD', 'Not sold at this location')
    default: return t('NOT_AVAILABLE', 'Not available')
  }
}

const contextLabel = (t, field) => {
  switch (field) {
    case 'driver_tip':
    case 'driver_tip_rate': return t('DRIVER_TIP', 'Driver tip')
    case 'coupon': return t('COUPON', 'Coupon')
    case 'paymethod_data':
    case 'paymethod_id': return t('PAYMENT_METHOD', 'Payment method')
    case 'address_id': return t('ADDRESS', 'Address')
    case 'reservation': return t('RESERVATION', 'Reservation')
    case 'vehicle': return t('VEHICLE_TYPE', 'Vehicle type')
    case 'agent_id': return t('AGENT', 'Agent')
    case 'delivery_option_id': return t('FRANCHISE_CART_DELIVERY_OPTION', 'Delivery option')
    case 'place_id': return t('FRANCHISE_CART_PLACE', 'Order location')
    case 'spot_number': return t('FRANCHISE_CART_SPOT', 'Parking spot')
    case 'student_id': return t('FRANCHISE_CART_STUDENT', 'Student')
    default: return t('ORDER_DETAILS', 'Order Details')
  }
}

export const CartChanges = ({ source, result, store, onClose }) => {
  const [, t] = useLanguage()
  const [{ parsePrice }] = useUtils()
  if (result.recovered) {
    return (
      <LazyDialog open onClose={onClose} title={t('FRANCHISE_CART_UPDATED', 'Your cart has been updated')} size='sm' phone='sheet'>
        <DialogBody data-doc-section='franchise-cart-changes'>
          <p>{t('FRANCHISE_CART_MOVED', 'Your cart moved to _STORE_.').replace('_STORE_', store.name)}</p>
          <Button onClick={onClose}>{t('CONTINUE', 'Continue')}</Button>
        </DialogBody>
      </LazyDialog>
    )
  }
  const { unavailable, discarded, cart } = result
  const removed = unavailable.map(line => {
    const product = source.products.find(p => String(p.line_id) === String(line.line_id))
    const name = product?.name || `${t('PRODUCT', 'Product')} #${line.product_id ?? line.line_id}`
    return { key: `line-${line.line_id}`, text: `${name} — ${lineReason(t, line.reason)}` }
  })
  for (const offer of discarded.offers || []) {
    const original = source.offers?.find(item => String(item.id ?? item.offer_id) === String(offer.id))
    const name = original?.coupon || original?.name || `#${offer.id}`
    removed.push({ key: `offer-${offer.id}`, text: `${t('OFFERS_AND_COUPONS', 'Offers and coupons')} · ${name}` })
  }
  for (const wallet of discarded.wallets || []) {
    const name = source.wallets?.find(item => String(item.id) === String(wallet.id))?.name || `#${wallet.id}`
    removed.push({ key: `wallet-${wallet.id}`, text: `${t('WALLET', 'Wallet')} · ${name}` })
  }
  for (const item of discarded.context || []) {
    removed.push({ key: `context-${item.field}`, text: contextLabel(t, item.field) })
  }
  return (
    <LazyDialog open onClose={onClose} title={t('FRANCHISE_CART_UPDATED', 'Your cart has been updated')} size='sm' phone='sheet'>
      <DialogBody data-doc-section='franchise-cart-changes'>
        <p>{t('FRANCHISE_CART_NEW_TOTAL', 'Your total at _STORE_ is _TOTAL_.').replace('_STORE_', store.name).replace('_TOTAL_', parsePrice(cart.total))}</p>
        {source.total != null && Number(source.total) !== Number(cart.total) && (
          <p>{t('FRANCHISE_CART_PREVIOUS_TOTAL', 'Previous estimated total: _TOTAL_.').replace('_TOTAL_', parsePrice(source.total))}</p>
        )}
        {removed.length > 0 && (
          <div>
            <strong>{t('FRANCHISE_CART_REMOVED', 'Removed from your cart')}</strong>
            <ul>{removed.map(item => <li key={item.key}>{item.text}</li>)}</ul>
          </div>
        )}
        <Button onClick={onClose}>{t('CONTINUE', 'Continue')}</Button>
      </DialogBody>
    </LazyDialog>
  )
}
