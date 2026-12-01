/**
 * The contract between `CheckoutUI` (index.js) and the three designs of `/checkout`
 * (`components.checkout.base.template`).
 *
 * `CheckoutUI` keeps ALL the state and the logic: the controller's props, the guest and customer forms, the
 * payment, the missing items, the place order guards (`placeOrderBusy`, `outcomeUnknown`, the slow and error
 * states). It builds one `view` object and hands it to the design the theme chose:
 *
 *   classic     -> `view.renderClassic()` (the two steps, index.js)
 *   single_page -> `<CheckoutSinglePageDesign view={view} />` (its payment is never locked by the details, and a click on
 *                  its button saves the guest's details and then places the order)
 *   steps       -> `<CheckoutStepsDesign view={view} />`
 *
 * A design only COMPOSES `view`: it never reads a context for the order, never calls the controller, never
 * re-implements a rule. If a design needs something that is not here, it is added here (once) and documented.
 *
 * Every renderer in `view.parts` is a plain function returning a node (or `false`/`null` when the block does not
 * apply: a kiosk, a hidden section, a loading cart). They are NOT components: call them, do not mount them. Their
 * markup carries the `data-doc-section` / `data-doc-control` hooks that docs and e2e use (`checkout-place-order`,
 * `checkout-payment-section`, `checkout-customer-details`, ...); a design keeps them by reusing the part.
 *
 * @typedef {Object} CheckoutMissingItem
 * @property {string} key         customer_details | student | payment_method | card_selection | card_required |
 *                                cash | zipcode | comments | driver_tip | coupon | place_spot | time
 * @property {string} label       what is missing, in the language ("your details", "a payment method")
 * @property {string} selector    the element to scroll to and focus (the classic design's block)
 * @property {string} block       the block a design groups it under: one of `CHECKOUT_BLOCKS`
 *
 * @typedef {Object} CheckoutViewData
 * @property {Object} cart                       the cart being checked out (status 2 is "payment pending")
 * @property {boolean} cartLoading
 * @property {boolean} cartPending               the payment is being confirmed (`cart.status === 2`)
 * @property {{id, name, address, phone, notes, logo, loaded, loading, error, closed}} business
 *           `logo` is the theme's placeholder when the store has none; `closed` is `business.open === false`
 * @property {{type, isDelivery, isPickup, isKiosk, isCustomerMode, isGiftCard, isFree, label, address}} order
 *           `type` is the order type id (1 and 7 delivery, 2 and 8 pickup); `label` its name ("Pickup"); `address` is
 *           where it is delivered as the order has it (a string), null in a pickup
 * @property {{chosen, gateway, label}} payment
 *           the method chosen, named for a review: `label` is a card as "Visa · •••• 4242", else the method's own
 *           name; null when nothing is chosen or the order is free. `chosen` is whether a method is chosen
 * @property {{value, label, isScheduled, canChange, shown}} moment
 *           `value` is the order's moment (null: ASAP), `label` how it reads ("ASAP" or "11/24 12:30 PM");
 *           `canChange` is whether the store takes preorders and the theme shows the moment control
 *           `shown` is whether the page has a place that reads the time (`parts.contextCard()` is not false: a gift card
 *           has no store and a theme can hide it); a design with no such place leaves its When block out
 * @property {{isGuest, guestAllowed, blocked, formOpen, formDirty, saving, detailsComplete, detailsDone, name,
 *           phone, email, liveName, livePhone}} customer
 *           `liveName` / `livePhone` are what the customer is typing in the open form (the form's own state,
 *           reported through `onValuesChange` of UserFormDetailsUI), else what is saved. `name` is whole
 *           (`orderCustomerInfo`, the same composition the order page uses)
 * @property {{value, label, cartTotal, toPay}} total
 *           what is charged (`cart.balance`, else the total; never below 0) and it formatted with the store's currency.
 *           `toPay` is whether it is less than the order's total (`cartTotal`): a wallet or a coupon covers the rest,
 *           and a design that names the amount calls it "Total to pay"
 * @property {CheckoutMissingItem[]} missing     the ordered fixable gaps (empty when nothing stands in the way)
 * @property {{fieldsPending, fieldsFailed, fieldsReady, hardBlocked, readyToPlace, reconciling, step1Done,
 *           step2Done, stepsDone, paymentLocked, showSteps, stepLabel}} progress
 *           `paymentLocked` is "payment waits for the details" (classic opens it when step 1 is done)
 * @property {{busy, submitting, saving, verifying, placing, error, slow, disabled, label}} submit
 *           `label` is what the button says (it starts with "Continue to payment" or "Place Order" and ends with
 *           the amount when it has one); `error` is false | 'failed' | 'unconfirmed' | 'pending'
 * @property {{show, room}} bottomBar            the fixed bar of a phone (`show`) and the room the page keeps for it
 * @property {number} width                      the window's width
 *
 * @typedef {Object} CheckoutViewParts
 * @property {() => *} header              the order context of a phone / the docked row (what OrderContextUI draws)
 * @property {() => *} pendingNotice       "your payment is pending" with its release action
 * @property {() => *} progress            the classic progress (two named steps)
 * @property {() => *} contextCard         where (the store or the address) and when, with Change; false when `data.moment.shown` is false
 * @property {() => *} customerForm        the guest / customer details (UserDetails, the student, the kiosk's name)
 * @property {() => *} customerExtras      what the order needs next to the details (instructions, spot, reservation)
 * @property {() => *} customerActions     Edit / Cancel of the details form
 * @property {(options?: {always?: boolean}) => *} willAskFor
 *           the "They will ask for" card (name and phone as typed): while the details form is open; `always` also
 *           shows it with the saved details (the one page)
 * @property {(options?: {plain?: boolean, bare?: boolean}) => *} payment
 *           the payment methods, folded to the chosen one (and the wallet). `plain`: a block of a page, with no card
 *           and no step number. `bare` (with `plain`): also without the accordion's heading row (Payment, Required,
 *           Change), the methods always open, for a screen that has its own heading
 * @property {() => *} dockedContext       the order context docked under the header (769 to 1023 px), else false
 * @property {() => *} paymentNotices      the chosen card and a failed payment
 * @property {() => *} driverTips          the tip, in delivery and (when the store allows it) pickup
 * @property {() => *} totals              the bill with the coupon, offers and the comment (Cart without products)
 * @property {() => *} orderSummary        the product lines (Cart without the bill)
 * @property {() => *} rewards             the loyalty banner
 * @property {() => *} storeRow            the store's logo, name and address
 * @property {() => *} warnings            the blocking notices of the cart (address, products, payment, tip...)
 * @property {(options?: {slot?: string, size?: string}) => *} placeOrderButton
 *           the main button (`data-doc-control="checkout-place-order"`): slot `place_order` (size `lg`) or
 *           `place_order_mobile` (`md`)
 * @property {() => *} placeOrderError     the "your order wasn't placed" alert (over the button)
 * @property {() => *} slowNotice          "still sending" (under the button)
 * @property {() => *} missingList         "Still needed: ..." with a button per gap
 * @property {() => *} modals              every dialog the checkout opens (alert, confirm, details, sign up, login,
 *                                         moment, iframe). Render it once
 *
 * @typedef {Object} CheckoutViewActions
 * @property {() => void} placeOrder              the main button's click (continues to payment or places the order)
 * @property {(selector: string) => void} focusAndScrollTo
 * @property {(openFormIfClosed?: boolean) => boolean} submitGuestForm   true when a form was there to submit
 * @property {(item: CheckoutMissingItem) => void} goToMissing           what a "Still needed" button does
 * @property {() => void} openLogin
 * @property {() => void} openSignup               "Sign up for faster checkout"
 * @property {() => void} openMoment               the dialog that changes when the order is wanted
 * @property {() => void} editCustomer
 * @property {() => void} cancelCustomerEdit
 * @property {() => void} togglePayment
 *
 * @typedef {Object} CheckoutView
 * @property {string} template                     classic | single_page | steps
 * @property {CheckoutViewData} data
 * @property {CheckoutViewParts} parts
 * @property {CheckoutViewActions} actions
 * @property {{placeOrderBar, paymentDisclosure}} refs
 * @property {() => *} renderClassic               the two steps design, whole (for a design not built yet)
 */

/** The blocks a design groups `missing` by (`CheckoutMissingItem.block`). */
export const CHECKOUT_BLOCKS = {
  WHEN: 'when',
  DETAILS: 'details',
  PAYMENT: 'payment',
  TIP: 'tip',
  TOTALS: 'totals',
  SPOT: 'spot'
}

const MISSING_BLOCK = {
  time: CHECKOUT_BLOCKS.WHEN,
  customer_details: CHECKOUT_BLOCKS.DETAILS,
  student: CHECKOUT_BLOCKS.DETAILS,
  payment_method: CHECKOUT_BLOCKS.PAYMENT,
  card_selection: CHECKOUT_BLOCKS.PAYMENT,
  card_required: CHECKOUT_BLOCKS.PAYMENT,
  cash: CHECKOUT_BLOCKS.PAYMENT,
  zipcode: CHECKOUT_BLOCKS.PAYMENT,
  driver_tip: CHECKOUT_BLOCKS.TIP,
  comments: CHECKOUT_BLOCKS.TOTALS,
  coupon: CHECKOUT_BLOCKS.TOTALS,
  place_spot: CHECKOUT_BLOCKS.SPOT
}

/** The block of a missing item's `key` (an unknown key belongs to the details, the first thing asked). */
export const missingBlock = (key) => MISSING_BLOCK[key] ?? CHECKOUT_BLOCKS.DETAILS

/** The items of `missing` that belong to `block`. */
export const missingInBlock = (missing, block) => (missing ?? []).filter((item) => item.block === block)
