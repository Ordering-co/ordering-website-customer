/**
 * The checkout fields of the order types (`/validation_field_order_types`):
 * a field an order type leaves unset (`enabled` / `required` null, as the API
 * creates them) takes the project's (its `validation_field`). `null` was read
 * as disabled, so an order type with no fields of its own showed none.
 */
export const normalizeCheckoutField = (field) => {
  if (!field || typeof field !== 'object') return field
  const projectField = field.validation_field || {}
  return {
    ...field,
    enabled: field.enabled ?? projectField.enabled ?? false,
    required: field.required ?? projectField.required ?? false
  }
}

/** The checkout fields state (`{ fields, loading, error }`), normalized. */
export const normalizeCheckoutFieldsState = (state) => {
  if (!state || !Array.isArray(state.fields)) return state
  return { ...state, fields: state.fields.map(normalizeCheckoutField) }
}

// The details form draws these and the user can store them. A required code
// outside this list (a leftover project field) has no input, so it must not
// keep checkout on "Continue to payment".
export const CUSTOMER_DETAIL_FIELD_CODES = ['name', 'middle_name', 'lastname', 'second_lastname', 'email', 'mobile_phone', 'birthdate']

export const isCustomerDetailRequirement = (code) => CUSTOMER_DETAIL_FIELD_CODES.includes(code)

/**
 * The order type's field with this code (`coupon`, `comments`, `driver_tip`,
 * `zipcode`…) among the fields of `/validation_field_order_types`, whatever
 * their order type (or already filtered to one: the type is still checked).
 */
export const findCheckoutField = (fields, orderType, code) => (
  Array.isArray(fields)
    ? fields.find((field) => field?.order_type_id === orderType && field?.validation_field?.code === code)
    : undefined
)

/** The order type shows this field (`enabled` of the normalized field). */
export const isCheckoutFieldEnabled = (field) => !!field?.enabled

/**
 * The order type requires this field: an account reads `required`, a guest
 * `required_with_guest`. A field that is not enabled is never required.
 */
export const isCheckoutFieldRequired = (field, isGuest) => (
  isCheckoutFieldEnabled(field) && !!(isGuest ? field?.required_with_guest : field?.required)
)

// The order types that take a driver tip: delivery and catering delivery
// always; pickup and catering pickup only when the project allows it
// (`driver_tip_allowed_at_pickup`). Checkout, MultiCheckout and Cart share it.
export const DRIVER_TIP_DELIVERY_ORDER_TYPES = [1, 7]
export const DRIVER_TIP_PICKUP_ORDER_TYPES = [2, 8]

/** The order type takes a driver tip (`configs` is the site's configs map). */
export const driverTipAppliesToOrderType = (orderType, configs) => (
  DRIVER_TIP_DELIVERY_ORDER_TYPES.includes(orderType) ||
  (configs?.driver_tip_allowed_at_pickup?.value === '1' && DRIVER_TIP_PICKUP_ORDER_TYPES.includes(orderType))
)
