const cents = (value) => Math.round(Number(value) * 100)

/**
 * A generic "Discount" row is this program's discount when the document has no store
 * offer and the discount amount is the referral reduction, to the cent.
 */
const isReferralReduction = ({ referral, offers, amount, discount }) => {
  if (!referral?.applied) return false
  if (Array.isArray(offers) && offers.length > 0) return false
  const reduction = Number(amount)
  const shown = Number(discount)
  if (!(reduction > 0) || !(shown > 0)) return false
  return cents(shown) === cents(reduction)
}

const referralLabel = (isReferral, t) => (
  isReferral
    ? t('REFERRAL_DISCOUNT', 'Referral discount')
    : t('DISCOUNT', 'Discount')
)

export const isReferralDiscountRow = (cart) => isReferralReduction({
  referral: cart?.referral,
  offers: cart?.offers,
  amount: cart?.referral?.total_reduction ?? cart?.referral?.amount,
  discount: cart?.discount
})

export const discountRowLabel = (cart, t) => referralLabel(isReferralDiscountRow(cart), t)

// Order details: the API stores the referral on order.summary.referral (any role).
export const isReferralOrderDiscount = (order) => isReferralReduction({
  referral: order?.summary?.referral,
  offers: order?.offers,
  amount: order?.summary?.referral?.amount,
  discount: order?.summary?.discount ?? order?.discount
})

export const orderDiscountRowLabel = (order, t) => referralLabel(isReferralOrderDiscount(order), t)
