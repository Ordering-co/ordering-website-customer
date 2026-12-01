import React, { useEffect, useRef } from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useEvent } from '~components/contexts/EventContext'
import { useConfig } from '~components/contexts/ConfigContext'
import { useOrder } from '~components/contexts/OrderContext'
import { Alert } from '~ui/src/components/Confirm'
import { INVALID_API_JSON_BODY } from '~components/utils/parseApiJsonBody'
import { isMomentSavePending } from '~ui/src/components/MomentControl/momentSave'
import { isPreorderAvailable } from '~/utils/preorder'

// What the API answers when a product has no menu at the order's time (translateKey reads both)
const NO_MENUS = ['Error adding product, no menus', 'ERROR_ADD_PRODUCT_NOT_MENUS']

/**
 * A text of the API's error as a string. The SDK hands each text of an error as one of its models, built from the
 * string: its characters under '0', '1'… (the dialog read none of them and showed its generic error).
 */
export const apiText = (item) => {
  if (typeof item === 'string' || !item || typeof item !== 'object' || typeof item[0] !== 'string') return item
  let text = ''
  for (let index = 0; typeof item[index] === 'string'; index++) text += item[index]
  return text
}

// The alert OrderProvider opens when the API rejects an order change. It cannot tell which
// change it was: one that opens while a picker's Save is in flight is the rejection of that
// Save, and with no readable reason it is about the time. That is read once,
// when it opens: an alert of another operation later does not inherit it.
// A response that is not JSON arrives as the SDK's technical text when the
// remote dictionary lacks INVALID_JSON_RESPONSE: the code says it.
export const OrderAlert = (props) => {
  const [, t] = useLanguage()
  const [events] = useEvent()
  const [{ configs }] = useConfig()
  const [orderState] = useOrder()
  const aboutTime = useRef(false)
  // the API refused a product for want of a menu at this time: the store closed with the page open. It is
  // not an error to the customer: the alert says the store is closed (and that the order can be scheduled, when the
  // store takes preorders), and the store page asks for the store again, so its form turns to Schedule for later or to
  // the closed label. Read once, when it opens (a ref: StrictMode renders twice).
  const noMenus = useRef(false)
  const wasOpen = useRef(false)
  const items = [].concat(props.content ?? []).map(apiText)
  if (props.open && !wasOpen.current) {
    aboutTime.current = isMomentSavePending()
    noMenus.current = items.some((item) => NO_MENUS.includes(item))
  }
  if (!props.open) {
    aboutTime.current = false
    noMenus.current = false
  }
  wasOpen.current = !!props.open
  useEffect(() => { if (props.open && noMenus.current) events.emit('menu_unavailable') }, [props.open])

  if (noMenus.current) {
    const canSchedule = isPreorderAvailable({ configs, orderType: orderState?.options?.type })
    return (
      <Alert
        {...props}
        title={t('STORE_CLOSED', 'Store closed')}
        content={canSchedule
          ? t('PRODUCT_CLOSED_SCHEDULE_HINT', 'The store is closed right now. Schedule your order for later to add it to your cart.')
          : t('ERROR_ADD_PRODUCT_BUSINESS_CLOSED', 'The business is closed at the moment')}
      />
    )
  }
  const content = Array.isArray(props.content)
    ? items.map((item) => item === INVALID_API_JSON_BODY.result[0]
      ? t('INVALID_JSON_RESPONSE', "We couldn't confirm your order. Your cart and details are saved, please try again.")
      : item)
    : apiText(props.content)
  return (
    <Alert
      {...props}
      content={content}
      fallbackContent={aboutTime.current
        ? t('MOMENT_SAVE_ERROR', 'We couldn\'t save that time. Choose another time or try again.')
        : undefined}
    />
  )
}
