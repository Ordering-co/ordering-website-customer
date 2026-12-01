import React, { useEffect, useRef, useState } from 'react'
import { formatPhoneNumberIntl } from 'react-phone-number-input'
import { useConfig } from '~components/contexts/ConfigContext'
import { DialogOverlay } from '~ui/src/components/Overlay/overlays'
import { MomentContent } from '~ui/src/components/MomentContent'
import { bottomNavRoom } from '~ui/src/components/NavigationBar/styles'
import { getCateringValues } from '~ui/utils'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon as BaseIcon } from '~ui/src/design-system/components/Icon'
import { ChevronIcon } from '~ui/src/styles/Chevron'
import { guestCellphone } from '~/utils/guestContact'
import { ContextTimeRow, MissingItemsHint, ProgressSteps, SummaryToggle, WillAskForCard } from './styles'

/** A phone as the store will read it: international ("+1 212 555 0148") when it can be, else as it was written. */
export const formatCustomerPhone = (phone) => {
  const value = String(phone ?? '').trim()
  if (!value) return ''
  try {
    return formatPhoneNumberIntl(value) || value
  } catch {
    return value
  }
}

/** The saved phone of a customer: its country code and number together, else the number alone. */
export const savedCustomerPhone = (customer) => {
  // a guest's phone is its saved guest contact (an empty alias does not hide the number), an account's its own
  const number = customer?.guest_id ? guestCellphone(customer) : customer?.cellphone
  if (!number) return ''
  const code = String(customer?.country_phone_code ?? '').replace('+', '')
  return formatCustomerPhone(code ? `+${code}${String(number).replace(/[\s().-]/g, '')}` : number)
}

// ---- the pieces the designs share  ----

/**
 * The label of the main button with its amount: `Place Order · $24.50`, `Continue to payment · $24.50`. The words
 * come first and in the store's language; e2e and docs find the button by them. No amount (a total the cart does
 * not have yet) leaves the words alone.
 */
export const labelWithAmount = (label, amount) => (amount ? `${label} · ${amount}` : label)

/**
 * The named steps of the progress (a picture: the text is also in the step cards' headings). `steps` are
 * `{ key, label, state }` with a state of done, current or pending.
 */
export const CheckoutProgressSteps = ({ steps }) => (
  <ProgressSteps aria-hidden='true'>
    {steps.map((step) => (
      <li key={step.key} data-state={step.state}>
        <span className='step-name'>
          {step.state === 'done' && <BaseIcon name='check' />}
          <span>{step.label}</span>
        </span>
        <span className='step-bar' />
      </li>
    ))}
  </ProgressSteps>
)

/**
 * The time of the order, as a row of the context card: what is read ("ASAP", a date and hour) and Change. A closed
 * store asks for the time, so its note comes first and the action reads "Choose a time". Without `onChange` (the
 * store takes no preorders) the time is only read.
 */
export const ContextTime = ({ label, onChange, closed, mustChoose, t }) => (
  <ContextTimeRow data-doc-section='checkout-time'>
    {closed && onChange && (
      <p className='time-note' role={mustChoose ? 'alert' : undefined}>
        {t('CHECKOUT_STORE_CLOSED_CHOOSE_TIME', 'The store is closed now. Choose when you want your order.')}
      </p>
    )}
    <span className='time-icon' aria-hidden='true'><BaseIcon name='clock' /></span>
    <p className='time-text'>{label}</p>
    {onChange && (
      <Button
        type='button'
        appearance='link'
        size='sm'
        data-doc-control='checkout-time-change'
        className='time-change'
        aria-label={`${t('CHECKOUT_CHANGE_TIME', 'Change the time')}: ${label}`}
        onClick={onChange}
      >
        {mustChoose ? t('CHECKOUT_CHOOSE_TIME', 'Choose a time') : t('CHANGE', 'Change')}
      </Button>
    )}
  </ContextTimeRow>
)

/**
 * "They will ask for": the whole name and the phone, as they are written, as the store will read them. The name
 * is composed by `orderCustomerInfo`, the same as the order's page. Nothing written yet says where it will appear.
 */
export const WillAskFor = ({ name, phone, delivery, t }) => (
  <WillAskForCard data-doc-section='checkout-will-ask-for'>
    <p className='ask-label'>
      {delivery
        ? t('CHECKOUT_WILL_ASK_FOR_DELIVERY', 'The driver will ask for')
        : t('CHECKOUT_WILL_ASK_FOR_PICKUP', 'At the counter they will ask for')}
    </p>
    {name
      ? <p className='ask-name'>{name}</p>
      : <p className='ask-name' data-empty=''>{t('CHECKOUT_WILL_ASK_FOR_EMPTY', 'Your name will appear here')}</p>}
    {/* the number reads left to right in any language, as an inline piece of a line that follows the page's side */}
    {phone && <p className='ask-phone'><bdi dir='ltr'>{phone}</bdi></p>}
  </WillAskForCard>
)

/**
 * The order folded at the top of a phone's checkout: the first photos, how many items and the total, in a row
 * that opens the lines (`children`). Controlled by `open`.
 */
export const OrderSummaryToggle = ({ products, count, total, totalLabel, open, onToggle, id, label, itemsLabel, children }) => (
  <SummaryToggle aria-label={label} data-doc-section='checkout-summary-toggle'>
    <Button type='button' appearance='plain' fullWidth className='toggle' aria-expanded={open} aria-controls={id} onClick={onToggle}>
      <span className='thumbs' aria-hidden='true'>
        {products.slice(0, 3).map((product, index) => (
          product?.images
            ? <img key={product?.code ?? product?.id ?? index} src={product.images} alt='' />
            : <span key={product?.code ?? product?.id ?? index} className='no-photo'><BaseIcon name='store' /></span>
        ))}
      </span>
      <span className='count'>{itemsLabel}</span>
      <span className='amount'>{totalLabel && <span className='vh'>{totalLabel}: </span>}{total}</span>
      <span className='chevron' aria-hidden='true'><ChevronIcon kind='disclose' open={open} /></span>
    </Button>
    <div className='body' id={id} hidden={!open}>{open ? children : null}</div>
  </SummaryToggle>
)

// The order type's name (the keys OrderContextUI's own order type select uses, translated everywhere that one is)
export const ORDER_TYPE_LABELS = {
  1: ['DELIVERY', 'Delivery'],
  2: ['PICKUP', 'Pickup'],
  3: ['EAT_IN', 'Eat in'],
  4: ['CURBSIDE', 'Curbside'],
  5: ['DRIVE_THRU', 'Drive thru'],
  7: ['CATERING_DELIVERY', 'Catering Delivery'],
  8: ['CATERING_PICKUP', 'Catering Pickup'],
  9: ['RESERVATION', 'Reservation']
}

/**
 * The dialog that changes when the order is wanted: the header's picker as it is (it holds the moment as a draft and
 * Save applies it; the dialog stays open while it saves). `orderType` picks the catering rules of a catering order.
 */
export const MomentDialog = ({ open, onClose, orderType }) => {
  const [{ configs }] = useConfig()
  const [busy, setBusy] = useState(false)
  if (!open) return null
  const catering = orderType === 7 ? 'catering_delivery' : orderType === 8 ? 'catering_pickup' : null
  return (
    <DialogOverlay legacyMaxWidth open={open} onClose={busy ? undefined : onClose} showCloseButton={!busy} width='50%'>
      <MomentContent onClose={onClose} onBusyChange={setBusy} cateringPreorder={!!catering} isHeader {...getCateringValues(catering, configs)} />
    </DialogOverlay>
  )
}

/**
 * The bar fixed at the bottom of a phone: its height, measured, less what the navigation under it already covers,
 * is the room the page keeps at its end. Returns the ref for the bar and that room.
 */
export const usePlaceOrderBarRoom = (show, theme) => {
  const ref = useRef(null)
  const [height, setHeight] = useState(0)
  useEffect(() => {
    const bar = ref.current
    if (!show || !bar) {
      setHeight(0)
      return undefined
    }
    const measure = () => setHeight(bar.getBoundingClientRect().height)
    measure()
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    observer?.observe(bar)
    return () => observer?.disconnect()
  }, [show, theme])
  return [ref, Math.max(0, Math.ceil(height) - bottomNavRoom(theme))]
}

/** Scrolls the first element of `selector` into view and focuses its first control (guarded: jsdom has neither). */
export const focusAndScrollTo = (selector) => {
  const el = document.querySelector(selector)
  if (!el) return
  el.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
  el.querySelector?.('input, select, textarea, button, [tabindex]')?.focus?.()
}

/**
 * "Still needed: a payment method": what keeps the order from going, each a link that takes the customer to it.
 * `items` are `{ key, label, selector }`; nothing missing draws nothing.
 */
export const MissingList = ({ items, onGo = (item) => focusAndScrollTo(item.selector), t }) => {
  if (!items?.length) return null
  return (
    <MissingItemsHint data-doc-section='checkout-missing'>
      {t('CHECKOUT_STILL_NEEDED', 'Still needed:')}{' '}
      {items.map((item, index) => (
        <React.Fragment key={item.key}>
          {index > 0 && (index === items.length - 1 ? ` ${t('AND', 'and')} ` : ', ')}
          <Button type='button' appearance='link' size='sm' className='missing-link' onClick={() => onGo(item)}>{item.label}</Button>
        </React.Fragment>
      ))}
    </MissingItemsHint>
  )
}
