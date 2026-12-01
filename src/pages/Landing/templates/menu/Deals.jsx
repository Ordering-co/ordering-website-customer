import React from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { useStoreLanding } from '../../useStoreLanding'
import { OrderLink } from '../../sections/shared/OrderLink'
import { dealParts, sentenceCase } from './text'
import { Deal, DealBody, DealFoot, DealList, DealMedia, DealName, DealParts, DealPrice, DealsInner, DealsRoot, DealsTitle, DealText } from './styles'

// the band shows the first three combos with a photo
const DEALS_SHOWN = 3

/**
 * What the band shows of the store's combo categories (`useStoreLanding`'s `deals.data`): the dishes it paints (the first
 * three with a photo) and its title (the first category's name, else "Meal deals"). No dishes: the band is not painted,
 * and nothing should link to it.
 */
export const dealsBand = (categories, t) => {
  const dishes = (categories || []).flatMap((category) => category.dishes).filter((dish) => dish.image).slice(0, DEALS_SHOWN)
  const first = dishes.length ? categories.find((category) => category.dishes.some((dish) => dish.id === dishes[0].id)) : null
  return { dishes, title: sentenceCase(first?.name) || t('LANDING_DEALS', 'Meal deals') }
}

/**
 * The meal deals band: the store's own categories of combos ("Popular Meal Deals", "Combos"), their first dishes with a photo,
 * each with what it holds ("1 Donburi + 1 Side + 1 Drink", from its description) and its price, in the theme's primary
 * color. The store has none (or they have no photo): nothing is painted, not even a gap. `showPrice` false is the brand
 * home's showcase: the deals without their price (each store has its own).
 */
export const MenuDeals = ({ store, showPrice = true }) => {
  const { deals } = useStoreLanding(store, ['deals'])
  const [, t] = useLanguage()
  const [{ parsePrice }] = useUtils()
  const { dishes, title } = dealsBand(deals.data, t)
  if (!dishes.length) return null

  return (
    <DealsRoot id='landing-deals' data-landing-section='deals' aria-labelledby='landing-deals-title'>
      <DealsInner>
        <DealsTitle id='landing-deals-title'>{title}</DealsTitle>
        <DealList>
          {dishes.map((dish) => {
            const parts = dealParts(dish.description)
            return (
              <Deal key={dish.id}>
                <DealMedia><img src={dish.image} alt='' loading='lazy' decoding='async' /></DealMedia>
                <DealBody>
                  <DealName>{dish.name}</DealName>
                  {parts
                    ? <DealParts>{parts.map((part, index) => <li key={`${index}-${part}`}>{part}</li>)}</DealParts>
                    : dish.description && <DealText>{dish.description}</DealText>}
                  <DealFoot>
                    {showPrice && Number.isFinite(Number(dish.price)) && <DealPrice>{parsePrice(dish.price)}</DealPrice>}
                    {/* the product has no page of its own: the menu is where it is added */}
                    <OrderLink aria-label={`${t('ORDER_NOW', 'Order now')}: ${dish.name}`}>{t('ORDER_NOW', 'Order now')}</OrderLink>
                  </DealFoot>
                </DealBody>
              </Deal>
            )
          })}
        </DealList>
      </DealsInner>
    </DealsRoot>
  )
}
