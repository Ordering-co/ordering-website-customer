import React, { useState } from 'react'
import { useUtils } from '~components/contexts/UtilsContext'
import { OrderLink } from '../../sections/shared/OrderLink'
import { dishName, nativeLang, usableDescription } from './facts'
import { useText } from './parts'
import { useCoverDishes, useLocale } from './useMagazine'
import {
  Band, Buy, BuyPrice, Feature, FeatureDescription, FeatureFallback, FeatureMedia, FeatureName, FeatureNative, FeatureSub, FeatureText, FeaturesHead, Headline, SkeletonBlock, Wrap
} from './styles'

// the name of a dish this long is set smaller
const LONG_NAME = 24

// the dish's photo; without one, or one that does not load, the dish is set in type
const DishPhoto = ({ dish, fallback }) => {
  const [failed, setFailed] = useState(false)
  const photo = dish.image && !failed
  return (
    <FeatureMedia>
      {photo && <img src={dish.image} alt='' loading='lazy' decoding='async' onError={() => setFailed(true)} />}
      {!photo && <FeatureFallback aria-hidden='true'>{fallback}</FeatureFallback>}
    </FeatureMedia>
  )
}

/**
 * `featured` of the magazine: the four dishes the cover announces, each told as a feature with its photo, its own
 * description, its price and "Order this" (to the menu). The first is a main dish, never a side
 * (see coverDishes). No dishes: no section. `showPrice` false is the brand home's showcase: the dishes without their
 * price (the prices are each store's), "Order this" stays.
 */
export const MagazineFeatured = ({ store, showPrice = true }) => {
  const t = useText()
  const locale = useLocale()
  const [{ parsePrice }] = useUtils()
  const { dishes, loading } = useCoverDishes(store)
  if (loading && !dishes.length) return <Band id='landing-featured' data-landing-section='featured' aria-busy='true'><Wrap><SkeletonBlock $width='30%' /><SkeletonBlock $tall /></Wrap></Band>
  if (!dishes.length) return null
  return (
    <Band id='landing-featured' data-landing-section='featured' aria-labelledby='landing-featured-title'>
      <Wrap>
        <FeaturesHead>
          <Headline id='landing-featured-title'>{t('LANDING_TO_START_WITH', 'To start with')}</Headline>
        </FeaturesHead>
        <div>
          {dishes.map((dish, index) => {
            const { title, sub, native } = dishName(dish.name)
            const description = usableDescription(dish.description)
            const nativeAttributes = native ? { lang: nativeLang(native, locale) || undefined } : {}
            return (
              <Feature key={dish.id ?? dish.name} id={`landing-feature-${index + 1}`} data-even={index % 2 === 1}>
                <DishPhoto dish={dish} fallback={native || title} />
                <FeatureText>
                  <FeatureName $long={title.length > LONG_NAME}>{title}</FeatureName>
                  {sub && <FeatureSub>{sub}</FeatureSub>}
                  {native && <FeatureNative {...nativeAttributes}>{native}</FeatureNative>}
                  {description && <FeatureDescription>{description}</FeatureDescription>}
                  <Buy>
                    {showPrice && Number(dish.price) > 0 && <BuyPrice>{parsePrice(dish.price)}</BuyPrice>}
                    <OrderLink aria-label={t('LANDING_ORDER_THIS_NAMED', 'Order this: _name_', { name: title })}>{t('LANDING_ORDER_THIS', 'Order this')}</OrderLink>
                  </Buy>
                </FeatureText>
              </Feature>
            )
          })}
        </div>
      </Wrap>
    </Band>
  )
}
