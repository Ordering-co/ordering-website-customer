import React from 'react'
import { labelFromApi } from '~ui/utils/labelFromApi'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Icon } from '~ui/src/design-system/components/Icon'
import { CustomerBlock, CustomerName, DetailList, DetailRow } from './designStyles'

// One detail of the order: its icon, its name (above) and its value
// (`lines`: a value of several lines, each its own block)
const Detail = ({ icon, label, lines, children }) => (
  <DetailRow>
    <dt><Icon name={icon} aria-hidden='true' />{label}</dt>
    <dd>{lines ? lines.filter(Boolean).map((line) => <span key={line}>{line}</span>) : children}</dd>
  </DetailRow>
)

/** `Order for Ana`: who the order is for, whole. */
export const orderForText = (t, name) => t('ORDER_VIEW_ORDER_FOR', 'Order for _name_').replace('_name_', () => name)

/** How the order was paid, in words: a card (brand and last digits) or the method's name. Empty when unknown. */
export const paymentText = (payment, t) => {
  if (payment.brand) return `${payment.brand.toUpperCase()}${payment.last4 ? ` •••• ${payment.last4}` : ''}`
  if (payment.label) return labelFromApi(t, payment.label, payment.key)
  return ''
}

/** Whether the card has anything to say (the name, or a detail the order has and the theme shows). */
export const customerHasContent = (info, payment, showName = true) => !!((showName && info.name) || info.address || info.pickupPoint || info.phone || info.email || info.comment || payment.brand || payment.label)

/**
 * Who ordered and the details the page keeps: the name (whole, it is what is said at the counter), the phone
 * and the email in part (the page of a guest's order opens from a link that can be shared), where it goes or
 * where it is picked up, how it was paid and the notes. A detail the order does not have, or the theme hides,
 * is not there. `info` is `orderCustomerInfo(order)`, `payment` is `orderPayment(order)`.
 */
export const OrderCustomerCard = ({ info, payment, mode, showName = true, showPlace = true, ...props }) => {
  const [, t] = useLanguage()
  const paid = paymentText(payment, t)
  const delivery = mode === 'delivery'
  const hasDetails = !!(info.address || (showPlace && info.pickupPoint) || info.pickupName || info.phone || info.email || paid || info.comment)
  if (!(showName && info.name) && !hasDetails) return null

  return (
    <CustomerBlock data-doc-section='order-customer' {...props}>
      {showName && info.name && <CustomerName>{orderForText(t, info.name)}</CustomerName>}
      {hasDetails && (
        <DetailList>
          {delivery && info.address && (
            <Detail icon='geoAlt' label={t('DELIVERY_ADDRESS', 'Delivery Address')} lines={[info.address, info.addressNotes]} />
          )}
          {!delivery && showPlace && info.pickupPoint && (
            <Detail icon='store' label={t('PICKUP_ADDRESS', 'Pickup Address')} lines={[info.storeName, info.pickupPoint]} />
          )}
          {!delivery && info.pickupName && (
            <Detail icon='user' label={t('ORDER_VIEW_PICKUP_NAME', 'Pickup under the name')}>{info.pickupName}</Detail>
          )}
          {info.phone && <Detail icon='phone' label={t('PHONE', 'Phone')}>{info.phone}</Detail>}
          {info.email && <Detail icon='envelope' label={t('EMAIL', 'Email')}>{info.email}</Detail>}
          {paid && <Detail icon='creditCard' label={t('PAYMENT_METHOD', 'Payment method')}>{paid}</Detail>}
          {info.comment && <Detail icon='message' label={t('ORDER_VIEW_NOTES', 'Order notes')}>{info.comment}</Detail>}
        </DetailList>
      )}
    </CustomerBlock>
  )
}
