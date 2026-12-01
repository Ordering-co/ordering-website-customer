// The one rule for "can the customer schedule this order?" .
// The header's moment control, the order context bar and the preorder page
// all ask this function, so the setting never reads differently in each place.
//
// Decisions:
// - Catering (order types 7 and 8) can always be scheduled, whatever the
//   `preorder_status_enabled` setting says (decision of Sergio).
// - Any other type follows the setting.
// - A missing setting is OFF, as in api-core: the setting's `default_value` is
//   '0' (database/migrations/sql/2026_08_06_142700_upsert_config_categories_and_configs.php,
//   key `preorder_status_enabled`) and `Config::getPreorderSettings()`
//   (app/Models/Config.php) starts at `false` and is true only when the value
//   is 1. Only the string '1' (or the number 1) enables it.
// - Professionals (appointments, `isProfessional`) pick a date and time
//   because the booking IS a scheduled slot, so they are available without the
//   setting. This is explicit here and only applies where the caller knows the
//   business is professional (BusinessPreorder). api-core reads the setting in
//   OrderHelper.php (~l.347) and OrderController.php (~l.4436 and ~l.5594) only
//   to mark an order that carries a delivery_datetime as a preorder (status
//   13); it does not block or allow the professional/appointment flow.

const CATERING_ORDER_TYPES = [7, 8]

export const isCateringOrderType = (orderType) => (
  (typeof orderType === 'number' || (typeof orderType === 'string' && orderType.trim() !== '')) &&
  CATERING_ORDER_TYPES.includes(Number(orderType))
)

export const isPreorderAvailable = ({ configs, orderType, isProfessional = false } = {}) => (
  !!isProfessional ||
  isCateringOrderType(orderType) ||
  String(configs?.preorder_status_enabled?.value) === '1'
)

// The preorder timing settings . api-core stores each one per
// order type as `delivery,15|pickup,10|eatin,15|curbside,15|driver_thru,15|
// seat_delivery,15|catering_delivery,15|catering_pickup,15`
// (`Config::getPreorderSettings()`, `parseConfigType6`: the key is the type's
// name, the value an integer); older projects hold a plain number for every
// type. This is the one place that reads them, so a value that is missing, for
// another type or not a number is `undefined` (never NaN) and each reader
// picks its own default.
const PREORDER_TYPE_NAMES = {
  1: 'delivery',
  2: 'pickup',
  3: 'eatin',
  4: 'curbside',
  5: 'driver_thru',
  6: 'seat_delivery',
  7: 'catering_delivery',
  8: 'catering_pickup'
}

// the API says driver_thru where the web's settings say drivethru
const typeToken = (name) => String(name).trim().toLowerCase().replace(/[\s_-]/g, '').replace(/^drivethru$/, 'driverthru')

// the token of an order type given as its id (1, '2') or its name ('pickup')
const orderTypeToken = (orderType) => {
  if (typeof orderType !== 'number' && (typeof orderType !== 'string' || orderType.trim() === '')) return undefined
  const name = PREORDER_TYPE_NAMES[Number(orderType)] ?? (Number.isNaN(Number(orderType)) ? orderType : undefined)
  return name === undefined ? undefined : typeToken(name)
}

const configRawValue = (configs, key) => {
  if (!configs || typeof configs !== 'object') return undefined
  if (!Array.isArray(configs) && configs[key]) return configs[key].value
  return Object.values(configs).find(config => config?.key === key)?.value
}

const wholeNumber = (value) => {
  if (typeof value === 'number') return Number.isInteger(value) && value >= 0 ? value : undefined
  return typeof value === 'string' && /^\d+$/.test(value.trim()) ? parseInt(value, 10) : undefined
}

/**
 * The value of a per order type preorder setting for an order type (id or
 * name), or undefined when the setting has none for it.
 */
export const readPreorderValue = (configs, key, orderType) => {
  const raw = configRawValue(configs, key)
  if (typeof raw === 'number') return wholeNumber(raw)
  if (typeof raw !== 'string' || raw.trim() === '') return undefined
  if (!raw.includes(',')) return wholeNumber(raw)
  const token = orderTypeToken(orderType)
  if (token === undefined) return undefined
  for (const part of raw.split('|')) {
    const [name, value] = part.split(',')
    if (typeToken(name) === token) return wholeNumber(value)
  }
  return undefined
}

/**
 * The five preorder values of an order type, each a whole number or undefined.
 * The slot interval and the time range are minutes above zero.
 */
export const getPreorderValues = ({ configs, orderType } = {}) => {
  const read = (key, { min = 0 } = {}) => {
    const value = readPreorderValue(configs, key, orderType)
    return value !== undefined && value >= min ? value : undefined
  }
  return {
    preorderSlotInterval: read('preorder_slot_interval', { min: 1 }),
    preorderLeadTime: read('preorder_lead_time'),
    preorderTimeRange: read('preorder_time_range', { min: 1 }),
    preorderMaximumDays: read('preorder_maximum_days'),
    preorderMinimumDays: read('preorder_minimum_days')
  }
}

// the slot interval the picker shows when the setting has no valid value
export const DEFAULT_SLOT_INTERVAL = 30

/**
 * The minutes between the times the picker offers, for an order type.
 */
export const getPreorderSlotInterval = ({ configs, orderType } = {}) => (
  getPreorderValues({ configs, orderType }).preorderSlotInterval ?? DEFAULT_SLOT_INTERVAL
)
