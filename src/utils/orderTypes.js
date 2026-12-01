// The order types of the platform and what the site allows: the one place that
// knows their ids, how the `order_types_allowed` config is read, each type's
// translated name and description, and the "allowed types" filter every order
// type selector applies (the header's tabs, the cart's quick switch, the
// listing's chips, the service type select).

export const ORDER_TYPES = {
  DELIVERY: 1,
  PICKUP: 2,
  EAT_IN: 3,
  CURBSIDE: 4,
  DRIVE_THRU: 5,
  SEAT_DELIVERY: 6,
  CATERING_DELIVERY: 7,
  CATERING_PICKUP: 8,
  RESERVATION: 9
}

// Whether seat delivery (6) is offered in the order type selectors. It is not
// yet: the checkout cannot complete it.
// - `placeSpotTypes = [3, 4, 5]` in Checkout/index.js (~375) and
//   `orderTypesAllowed = [3, 4, 5]` of the submodule's PlaceSpot
//   (src/@/components/src/components/PlaceSpot/index.js:42): no seat or spot
//   is asked for a type 6 order;
// - the title of the checkout's context card (Checkout/index.js ~616-623)
//   falls to "Pickup at ...";
// - `ORDER_TYPE_LABELS` (Checkout/index.js ~142) has no 6.
// Every place that starts, applies or persists an order type goes through
// `isOrderTypeSupported` (the selectors by `parseOrderTypesAllowed` or
// `filterAllowedOrderTypes`, the `order_type` of the URL, the entry type of a
// store, and the provider's fallback by `SUPPORTED_ORDER_TYPES`), which drops
// the 6 while this is false even if `order_types_allowed` has it; its name,
// description, icon and group stay, so offering it again is changing this line
// to true.
export const SEAT_DELIVERY_OFFERED = false

/** Whether the web supports (offers, starts in and stores) the order type. The one list every caller reads. */
export const isOrderTypeSupported = (type, { seatDelivery = SEAT_DELIVERY_OFFERED } = {}) =>
  seatDelivery || type !== ORDER_TYPES.SEAT_DELIVERY

/**
 * The order type ids the web supports, for the order provider's
 * `supportedOrderTypes` prop: its fallback never picks a type outside it.
 */
export const SUPPORTED_ORDER_TYPES = Object.values(ORDER_TYPES).filter((type) => isOrderTypeSupported(type))

// Two groups: the types brought to a delivery address (delivery and catering
// delivery) and every other one, which has no delivery address to give: picked
// up, eaten in, brought to the car or to the seat (seat delivery takes the
// seat's spot in the checkout, not the customer's address), catering pickup and
// reservation.
export const ORDER_TYPE_GROUPS = [
  [ORDER_TYPES.DELIVERY, ORDER_TYPES.CATERING_DELIVERY],
  [
    ORDER_TYPES.PICKUP,
    ORDER_TYPES.EAT_IN,
    ORDER_TYPES.CURBSIDE,
    ORDER_TYPES.DRIVE_THRU,
    ORDER_TYPES.SEAT_DELIVERY,
    ORDER_TYPES.CATERING_PICKUP,
    ORDER_TYPES.RESERVATION
  ]
]

export const isDeliveryOrderType = (type) => ORDER_TYPE_GROUPS[0].includes(type)

export const isPickupOrderType = (type) => ORDER_TYPE_GROUPS[1].includes(type)

/**
 * The `order_types_allowed` value ("1|2|6|7|8") as order type ids: numbers
 * only, in the config's order and without repeats. A missing or empty value
 * (the configuration still loading, or no types set) is [].
 */
export const parseOrderTypesAllowed = (value, { seatDelivery = SEAT_DELIVERY_OFFERED } = {}) => {
  if (value == null) return []
  const types = String(value)
    .split('|')
    .map((entry) => entry.trim())
    .filter((entry) => entry !== '')
    .map(Number)
    .filter(Number.isInteger)
    .filter((type) => isOrderTypeSupported(type, { seatDelivery }))
  return [...new Set(types)]
}

/** The allowed order type ids of the site's configs (`useConfig()`'s `configs`). */
export const orderTypesAllowedFromConfigs = (configs, options) => parseOrderTypesAllowed(configs?.order_types_allowed?.value, options)

/**
 * Every order type the platform knows, in the order a selector lists them,
 * with its translated name and one line of description. `t` is
 * `useLanguage()`'s.
 * @returns {{ value: number, text: string, description: string }[]}
 */
export const orderTypeDefinitions = (t) => [
  { value: ORDER_TYPES.DELIVERY, text: t('DELIVERY', 'Delivery'), description: t('ORDERTYPE_DESCRIPTION_DELIVERY', 'We bring your order to your door') },
  { value: ORDER_TYPES.PICKUP, text: t('PICKUP', 'Pickup'), description: t('ORDERTYPE_DESCRIPTION_PICKUP', 'Order ahead and pick it up at the store') },
  { value: ORDER_TYPES.EAT_IN, text: t('EAT_IN', 'Eat in'), description: t('ORDERTYPE_DESCRIPTION_EATIN', 'Order ahead and enjoy it at the restaurant') },
  { value: ORDER_TYPES.CURBSIDE, text: t('CURBSIDE', 'Curbside'), description: t('ORDERTYPE_DESCRIPTION_CURBSIDE', 'We bring your order out to your car') },
  { value: ORDER_TYPES.DRIVE_THRU, text: t('DRIVE_THRU', 'Drive thru'), description: t('ORDERTYPE_DESCRIPTION_DRIVETHRU', 'Pick up your order without leaving your car') },
  { value: ORDER_TYPES.SEAT_DELIVERY, text: t('SEAT_DELIVERY', 'Seat delivery'), description: t('ORDERTYPE_DESCRIPTION_SEAT_DELIVERY', 'We bring your order to your seat') },
  { value: ORDER_TYPES.CATERING_DELIVERY, text: t('CATERING_DELIVERY', 'Catering Delivery'), description: t('ORDERTYPE_DESCRIPTION_CATERING_DELIVERY', 'Food for groups, delivered to your event') },
  { value: ORDER_TYPES.CATERING_PICKUP, text: t('CATERING_PICKUP', 'Catering Pickup'), description: t('ORDERTYPE_DESCRIPTION_CATERING_PICKUP', 'Food for groups, ready for you to pick up') },
  { value: ORDER_TYPES.RESERVATION, text: t('RESERVATION', 'Reservation'), description: t('ORDERTYPE_DESCRIPTION_RESERVATION', 'Book a table in advance') }
]

const definitionOf = (t, type) => orderTypeDefinitions(t).find((definition) => definition.value === type)

/** The translated name of an order type, or undefined for a type the platform does not know. */
export const orderTypeName = (t, type) => definitionOf(t, type)?.text

/** The translated one-line description of an order type, or undefined for an unknown type. */
export const orderTypeDescription = (t, type) => definitionOf(t, type)?.description

/**
 * The entries of `orderTypes` (each with a numeric `value`) the site allows,
 * in the list's own order. `allowed` is the ids of `parseOrderTypesAllowed`: an
 * empty one allows nothing. Without a list at all (`null`) nothing is filtered
 * out but what is not offered (SEAT_DELIVERY_OFFERED); no selector relies on it
 * (they resolve a missing list to the site's configs first, an unloaded config
 * being an empty list), it is kept only as a guard for a caller with no list.
 */
export const filterAllowedOrderTypes = (orderTypes, allowed, { seatDelivery = SEAT_DELIVERY_OFFERED } = {}) => {
  if (!Array.isArray(orderTypes)) return []
  const isOffered = (type) => isOrderTypeSupported(type.value, { seatDelivery })
  const offered = orderTypes.every(isOffered) ? orderTypes : orderTypes.filter(isOffered)
  if (!Array.isArray(allowed)) return offered
  return offered.filter((type) => allowed.includes(type.value))
}

// the field of a store's menu (api-core `Menu`) that offers each order type. Catering and reservation
// are not here: the menus a customer can read (`GET business/:id/menus`) are the ones that offer one of these six,
// so a catering-only menu never shows up and those types are never narrowed by the store.
const MENU_TYPE_FIELDS = {
  [ORDER_TYPES.DELIVERY]: 'delivery',
  [ORDER_TYPES.PICKUP]: 'pickup',
  [ORDER_TYPES.EAT_IN]: 'eatin',
  [ORDER_TYPES.CURBSIDE]: 'curbside',
  [ORDER_TYPES.DRIVE_THRU]: 'driver_thru',
  [ORDER_TYPES.SEAT_DELIVERY]: 'seat_delivery'
}
/** The menu fields to ask for (with `enabled`) to know a store's order types. */
export const MENU_ORDER_TYPE_FIELDS = Object.values(MENU_TYPE_FIELDS)

/**
 * The order types a store offers, from its menus: a type counts when an enabled menu offers it, open or not right
 * now (the schedule is the preorder's and the closed state's, not the selector's). `null` when the menus do not say
 * (no list, no enabled menu offering one of the six): the selector then keeps the site's types.
 * The menu's own `enabled` is the one that counts: the store's catalog for an order type (api-core
 * `BusinessController`, `menus.<type> = true AND menus.enabled = true`) reads that field. `GET business/:id/menus`
 * also lists menus with `enabled: false` (for example, a disabled "Main" with curbside and drive thru,
 * whose catalog for those types is empty), so it is read again here.
 */
export const storeOrderTypesFromMenus = (menus) => {
  if (!Array.isArray(menus)) return null
  const enabled = menus.filter((menu) => menu && menu.enabled !== false)
  const types = Object.entries(MENU_TYPE_FIELDS)
    .filter(([, field]) => enabled.some((menu) => menu[field]))
    .map(([type]) => Number(type))
  if (!types.length) return null
  return [...types, ORDER_TYPES.CATERING_DELIVERY, ORDER_TYPES.CATERING_PICKUP, ORDER_TYPES.RESERVATION]
}

/**
 * The site's allowed types (`parseOrderTypesAllowed`) narrowed to the ones the chosen store offers, in the site's
 * order. Without store types, or when they would leave none, the site's: the selector never empties for want of data.
 */
export const narrowToStoreTypes = (allowed, storeTypes) => {
  if (!Array.isArray(allowed) || !Array.isArray(storeTypes)) return allowed
  const narrowed = allowed.filter((type) => storeTypes.includes(type))
  return narrowed.length ? narrowed : allowed
}
