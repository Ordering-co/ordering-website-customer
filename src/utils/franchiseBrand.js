/**
 * What the franchise homes (src/pages/Landing/templates) read from `site.brand`: promo band, tiles, coupons,
 * and the Deals and Hospitality blocks. Kept apart from siteSettings.js, which the entry chunk imports:
 * only the lazy homes need these, so they stay out of the first load .
 */
import { siteText } from './siteSettings'

/** The franchise home's promo band (`site.brand.promo_*`), or null when it has no text. */
export const brandPromo = (theme) => {
  const text = siteText(theme, 'brand.promo_text')
  return text ? { text, label: siteText(theme, 'brand.promo_link_label'), url: siteText(theme, 'brand.promo_link_url') } : null
}

/** The franchise home's gift card / merch tiles (`site.brand.tile_1..3_*`): only those with a title, in order. */
export const brandTiles = (theme) => [1, 2, 3]
  .map((n) => ({
    title: siteText(theme, `brand.tile_${n}_title`),
    text: siteText(theme, `brand.tile_${n}_text`),
    url: siteText(theme, `brand.tile_${n}_url`),
    image: siteText(theme, `brand.tile_${n}_image`)
  }))
  .filter((tile) => tile.title)

/**
 * The franchise home's coupons (`site.brand.coupon_1..3_*`, implementation notes): only those with a price and a title, in order. They are the
 * brand's own offers; without any, the coupon block shows the main store's real offers or nothing (templates/shared/couponsOf.js).
 */
export const brandCoupons = (theme) => [1, 2, 3]
  .map((n) => ({
    price: siteText(theme, `brand.coupon_${n}_price`),
    title: siteText(theme, `brand.coupon_${n}_title`),
    text: siteText(theme, `brand.coupon_${n}_text`),
    url: siteText(theme, `brand.coupon_${n}_url`),
    image: siteText(theme, `brand.coupon_${n}_image`)
  }))
  .filter((coupon) => coupon.price && coupon.title)

/** What the brand sells in one word (`site.brand.product`, "Pizza"), for the Deals home's "Pizza near me" ; '' when it has none. */
export const brandProduct = (theme) => siteText(theme, 'brand.product')

// One optional block of the Hospitality home (`site.brand.rewards_*`, `site.brand.egift_*`): null without a title
const brandBlock = (theme, name) => {
  const title = siteText(theme, `brand.${name}_title`)
  return title ? { title, text: siteText(theme, `brand.${name}_text`), url: siteText(theme, `brand.${name}_url`), image: siteText(theme, `brand.${name}_image`) } : null
}

/** The Hospitality home's rewards block (`site.brand.rewards_*`, implementation notes): `{ title, text, url, image }` or null without a title. */
export const brandRewards = (theme) => brandBlock(theme, 'rewards')

/** The Hospitality home's eGift card block (`site.brand.egift_*`, implementation notes): `{ title, text, url, image }` or null without a title. */
export const brandGift = (theme) => brandBlock(theme, 'egift')
