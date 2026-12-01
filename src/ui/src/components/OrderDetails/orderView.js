import moment from 'moment'
import { REJECTED_STATUSES } from './layouts/Tracking/trackingUtils'
import { getOrderEtaUtc } from './orderEtaUtc'
import { orderDeliveryUtc } from '~/utils/businessTime'

/* What the order's page says about where the order is, in the customer's words: one of four steps (received,
   being prepared, on its way or ready, delivered or picked up), the time each step happened, the estimated time
   and what comes next. It is the same for the three designs; they only draw it differently. */

const DELIVERY_TYPES = [1, 7]

export const isDeliveryOrder = (order) => DELIVERY_TYPES.includes(order?.delivery_type)
export const orderMode = (order) => (isDeliveryOrder(order) ? 'delivery' : 'pickup')

export const STEP_COUNT = 4
const DONE = 3
const PREORDER = 13
const DRIVER_ARRIVED = 26

// The step each status of the API is in. A status that is not here counts as the first step.
const STEP_OF_STATUS = {
  delivery: { 0: 0, 13: 0, 3: 1, 4: 1, 7: 1, 8: 1, 14: 1, 18: 1, 22: 1, 24: 1, 25: 1, 9: 2, 19: 2, 23: 2, 26: 2, 1: 3, 11: 3, 15: 3 },
  pickup: { 0: 0, 13: 0, 3: 1, 7: 1, 8: 1, 14: 1, 22: 1, 24: 1, 25: 1, 4: 2, 9: 2, 18: 2, 19: 2, 20: 2, 21: 2, 23: 2, 26: 2, 1: 3, 11: 3, 15: 3 }
}

// The statuses whose time (`reporting_data.at['status:N']`) says when each step happened
const STATUSES_OF_STEP = {
  delivery: [[0, 13], [7, 14, 8, 22, 24, 25], [9, 19, 23, 26], [11, 1, 15]],
  pickup: [[0, 13], [7, 14, 8], [4, 20, 21], [11, 1, 15]]
}

export const stepOfStatus = (mode, status) => STEP_OF_STATUS[mode][parseInt(status, 10)] ?? 0

/** `canceled` (by the customer), `not_completed` (rejected, failed, not picked up) or null while the order goes on. */
export const terminalKind = (status) => {
  const value = parseInt(status, 10)
  if (value === 16) return 'canceled'
  return REJECTED_STATUSES.includes(value) ? 'not_completed' : null
}

/** The UTC time (`YYYY-MM-DD HH:mm:ss`) the order reached a step: the earliest of the step's statuses. */
export const stepTimeUtc = (order, mode, index) => {
  const at = order?.reporting_data?.at ?? {}
  const times = STATUSES_OF_STEP[mode][index].map((status) => at[`status:${status}`]).filter(Boolean).sort()
  return times[0] ?? (index === 0 ? order?.created_at ?? null : null)
}

// `HH:mm:ss` and `hh:mm:ss A` are the site's formats; the page does not say seconds
export const shortTimeFormat = (format) => String(format || 'HH:mm').replace(/[:.]ss/g, '')

const clock = (utc, format) => {
  if (!utc) return ''
  const value = moment.utc(utc, ['YYYY-MM-DD HH:mm:ss', moment.ISO_8601])
  return value.isValid() ? value.local().format(format) : ''
}

const isoOf = (utc) => {
  if (!utc) return ''
  const value = moment.utc(utc, ['YYYY-MM-DD HH:mm:ss', moment.ISO_8601])
  return value.isValid() ? value.toISOString() : ''
}

const stepLabels = (mode, t) => (mode === 'delivery'
  ? [t('ORDER_VIEW_STEP_RECEIVED', 'Received'), t('ORDER_VIEW_STEP_PREPARING', 'Preparing'), t('ORDER_VIEW_STEP_ON_THE_WAY', 'On the way'), t('ORDER_VIEW_STEP_DELIVERED', 'Delivered')]
  : [t('ORDER_VIEW_STEP_RECEIVED', 'Received'), t('ORDER_VIEW_STEP_PREPARING', 'Preparing'), t('ORDER_VIEW_STEP_READY', 'Ready for pickup'), t('ORDER_VIEW_STEP_PICKED_UP', 'Picked up')])

const copyOf = ({ mode, step, status, terminal, scheduled, order, info, times, statusText, t }) => {
  if (terminal) {
    return {
      title: terminal === 'canceled' ? t('ORDER_VIEW_TITLE_CANCELED', 'Order canceled') : t('ORDER_VIEW_TITLE_NOT_COMPLETED', 'Order not completed'),
      subtitle: statusText || '',
      next: ''
    }
  }
  const store = info.storeName
  const delivery = mode === 'delivery'
  if (step === 0) {
    return {
      title: scheduled ? t('STORE_ORDER_SCHEDULED', 'Order scheduled') : t('ORDER_VIEW_TITLE_RECEIVED', 'Order received'),
      subtitle: scheduled && times.scheduled
        ? t('ORDER_VIEW_SUB_SCHEDULED', 'Scheduled for _when_.').replace('_when_', () => times.scheduled)
        : t('ORDER_VIEW_SUB_RECEIVED', 'The store will confirm it in a moment.'),
      next: t('ORDER_VIEW_NEXT_RECEIVED', 'Next: the kitchen starts preparing it.')
    }
  }
  if (step === 1) {
    return {
      title: t('ORDER_VIEW_TITLE_PREPARING', 'Your order is being prepared'),
      subtitle: times.preparing
        ? t('ORDER_VIEW_SUB_PREPARING_AT', 'The kitchen started at _time_.').replace('_time_', () => times.preparing)
        : t('ORDER_VIEW_SUB_PREPARING', 'The kitchen is working on it.'),
      next: delivery
        ? t('ORDER_VIEW_NEXT_DELIVERY_PREPARING', 'Next: a driver picks it up and brings it to you.')
        : t('ORDER_VIEW_NEXT_PICKUP_PREPARING', 'Next: we let you know when it is ready.')
    }
  }
  if (step === 2) {
    if (delivery) {
      const arrived = parseInt(status, 10) === DRIVER_ARRIVED
      return arrived
        ? {
            title: t('ORDER_VIEW_TITLE_DRIVER_ARRIVED', 'Your driver has arrived'),
            subtitle: t('ORDER_VIEW_SUB_DRIVER_ARRIVED', 'Meet your driver at the delivery address.'),
            next: t('ORDER_VIEW_NEXT_DRIVER_ARRIVED', 'Next: go and receive your order.')
          }
        : {
            title: t('ORDER_VIEW_TITLE_ON_THE_WAY', 'Your order is on the way'),
            subtitle: t('ORDER_VIEW_SUB_ON_THE_WAY', 'A driver has your order and is heading to you.'),
            next: t('ORDER_VIEW_NEXT_ON_THE_WAY', 'Next: it arrives. Keep your phone close.')
          }
    }
    return {
      title: t('ORDER_VIEW_TITLE_READY', 'Ready for pickup!'),
      subtitle: store
        ? t('ORDER_VIEW_SUB_READY_AT_STORE', 'It is waiting for you at _store_.').replace('_store_', () => store)
        : t('ORDER_VIEW_SUB_READY', 'It is waiting for you at the store.'),
      next: info.name
        ? t('ORDER_VIEW_NEXT_READY', 'Next: give your name at the counter: _name_.').replace('_name_', () => info.name)
        : t('ORDER_VIEW_NEXT_READY_NUMBER', 'Next: give your order number at the counter: _number_.').replace('_number_', () => `#${order?.id}`)
    }
  }
  return {
    title: delivery ? t('ORDER_VIEW_TITLE_DELIVERED', 'Delivered. Enjoy!') : t('ORDER_VIEW_TITLE_PICKED_UP', 'Picked up. Enjoy!'),
    subtitle: delivery
      ? (times.done ? t('ORDER_VIEW_SUB_DELIVERED_AT', 'Delivered at _time_.').replace('_time_', () => times.done) : t('ORDER_VIEW_SUB_DELIVERED', 'Your order was delivered.'))
      : (times.done ? t('ORDER_VIEW_SUB_PICKED_UP_AT', 'Picked up at _time_.').replace('_time_', () => times.done) : t('ORDER_VIEW_SUB_PICKED_UP', 'Your order was picked up.')),
    next: t('ORDER_VIEW_NEXT_DONE', 'How was it? Rate it or order it again.')
  }
}

/**
 * The estimated time of an order that is still going: when it is, in how many minutes, and whether it is
 * today. Null without a delivery time (the API gave none) or when the order is over, and for a pickup that is
 * ready (it waits for the customer, there is no time to come).
 */
export const orderEstimate = ({ order, now = moment(), configs, timeFormat }) => {
  const utc = orderDeliveryUtc(order)
  if (!utc) return null
  const status = parseInt(order?.status, 10)
  const target = status === PREORDER ? moment.utc(utc) : getOrderEtaUtc(order, now, configs)
  if (!target?.isValid?.()) return null
  const local = moment(target).local()
  const minutes = Math.ceil(local.diff(now, 'seconds') / 60)
  return {
    time: local.format(shortTimeFormat(timeFormat)),
    // the short date of the app's language (moment's own locale, which the page sets)
    date: local.format('ddd, ll'),
    minutes,
    isToday: local.isSame(now, 'day'),
    scheduled: status === PREORDER
  }
}

/**
 * The view of an order for the page. `info` is `orderCustomerInfo(order)`, `statusText` the status in the API's
 * words (shown only when the order did not finish), `t` the language lookup, `timeFormat` the site's.
 */
export const buildOrderView = ({ order, info, statusText, t, now = moment(), configs, timeFormat }) => {
  const mode = orderMode(order)
  const status = parseInt(order?.status, 10)
  const terminal = terminalKind(status)
  const step = terminal ? null : stepOfStatus(mode, status)
  const scheduled = status === PREORDER
  const format = shortTimeFormat(timeFormat)
  const stepTimes = [0, 1, 2, 3].map((index) => clock(stepTimeUtc(order, mode, index), format))
  const estimate = terminal || step === DONE || (mode === 'pickup' && step === 2) ? null : orderEstimate({ order, now, configs, timeFormat })
  const scheduledAt = scheduled && estimate ? `${estimate.isToday ? '' : `${estimate.date}, `}${estimate.time}` : ''
  const labels = stepLabels(mode, t)
  const steps = terminal
    ? []
    : labels.map((label, index) => ({
      key: ['received', 'preparing', mode === 'delivery' ? 'on_the_way' : 'ready', mode === 'delivery' ? 'delivered' : 'picked_up'][index],
      label,
      state: index < step || step === DONE ? 'done' : index === step ? 'now' : 'todo',
      // only the steps the order has reached say when; the future ones have no time to promise but the last
      time: index <= step ? stepTimes[index] : '',
      iso: index <= step ? isoOf(stepTimeUtc(order, mode, index)) : ''
    }))
  const copy = copyOf({
    mode,
    step,
    status,
    terminal,
    scheduled,
    order,
    info,
    statusText,
    t,
    times: { preparing: stepTimes[1], done: stepTimes[3], scheduled: scheduledAt }
  })
  return {
    mode,
    status,
    terminal,
    step,
    done: step === DONE,
    scheduled,
    arrived: mode === 'delivery' && status === DRIVER_ARRIVED,
    steps,
    estimate,
    estimateLabel: mode === 'delivery' ? t('ORDER_VIEW_ETA_DELIVERY', 'Estimated arrival') : t('ORDER_VIEW_ETA_PICKUP', 'Estimated pickup time'),
    doneTime: stepTimes[3],
    ...copy
  }
}

/** `in 13 min` or `any moment now`, from an estimate; empty when it has no minutes to say. */
export const minutesText = (estimate, t) => {
  if (!estimate || estimate.scheduled || !estimate.isToday) return ''
  if (estimate.minutes <= 0) return t('ORDER_VIEW_ANY_MOMENT', 'any moment now')
  return estimate.minutes > 180 ? '' : t('ORDER_VIEW_IN_MINUTES', 'in _min_ min').replace('_min_', () => estimate.minutes)
}
