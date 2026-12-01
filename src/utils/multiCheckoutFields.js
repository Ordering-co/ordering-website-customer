import { findCheckoutField, isCheckoutFieldRequired } from '~ui/src/utils/checkoutFields'

/**
 * The order type's checkout fields that /multi-checkout does NOT ask, even when
 * the order type marks them required: the page has no control for them.
 * `comments` is the order's note, written per cart in the single checkout; the
 * multi-checkout has no such field, so requiring it would leave the customer
 * with nothing to fill. Every other required field of the type is asked here
 * (the customer's details, coupon, driver tip, the card's zipcode).
 */
export const MULTI_CHECKOUT_UNASKED_FIELDS = ['comments']

/** The order type's field this page asks (`undefined` for one it does not). */
export const multiCheckoutField = (fields, orderType, code) => (
  MULTI_CHECKOUT_UNASKED_FIELDS.includes(code) ? undefined : findCheckoutField(fields, orderType, code)
)

// the gateways whose selected card carries its zipcode (`paymethod_data.card`)
const CARD_ZIPCODE_GATEWAYS = ['stripe', 'stripe_connect_v2']

/**
 * The order type requires the card's zipcode (an account reads `required`, a
 * guest `required_with_guest`) and the card chosen has none.
 */
export const cardZipcodeMissing = ({ field, isGuest, paymethodSelected }) => {
  if (!isCheckoutFieldRequired(field, isGuest)) return false
  if (!CARD_ZIPCODE_GATEWAYS.includes(paymethodSelected?.paymethod?.gateway)) return false
  const card = paymethodSelected?.paymethod_data?.card
  return !!card && !card.zipcode
}

/**
 * Where the order types' fields (the rules of the order) stand. `failed` true is
 * a failed read, whether or not the API said why (the controller's own signal);
 * for a consumer without it, `loaded` false with an `error` is a failed read
 * too. Either way a failed read is not "no rules". `loaded` false with neither
 * is a read that has not started or is under way. A state without `loaded` is
 * judged by `loading`, `error` and `fields` alone.
 */
export const checkoutFieldsStatus = (state) => {
  const loading = !!state?.loading
  const failedRead = state?.failed === true || !!state?.error
  const pending = loading || (state?.loaded === false && !failedRead)
  const failed = !pending && (failedRead || !Array.isArray(state?.fields))
  return { pending, failed, ready: !pending && !failed }
}
