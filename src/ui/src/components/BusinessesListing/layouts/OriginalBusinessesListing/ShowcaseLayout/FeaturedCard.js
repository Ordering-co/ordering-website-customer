import React from 'react'
import { useTheme } from 'styled-components'
import { entityLogo } from '~/utils/siteBranding'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { BusinessController as BusinessSingleCard } from '~components/components/BusinessController'
import { themeVisible } from '~/utils/themeVisibility'
import { initialsOf, MarkedName } from '../ListLayout/StoreRow'
import { FeaturedTag, Initials, Logo, RibbonTag, SrOnly } from '../ListLayout/styles'
import { OfferTag } from '../cardStyles'
import { StoreFavorite } from '../StoreFavorite'
import { StoreClosed, StoreMeta, StoreName, useStoreFacts } from '../storeParts'
import { DISH_COUNT } from '../useStoreDishes'
import { Card, CardBody, CoverBox, CoverImage, DishItem, DishLink, DishName, DishPrice, DishSkeleton, DishWas, Dishes, Head, HeartPlace, LineMarks, LogoBox, Marks, Pic, Text } from './styles'

// The shapes a store's ribbon can take in the API (`ribbon.shape`)
const RIBBON_ROUNDED = 'rectangle_round'
const RIBBON_CAPSULE = 'capsule_shape'

const withValue = (text, key, value) => text.replace(`_${key}_`, value)

const Dish = ({ business, dish, hit, term, facts, href, onOpen, image }) => (
  <DishItem>
    <DishLink
      href={href}
      aria-label={withValue(withValue(withValue(facts.t('LISTING_DISH_LABEL', '_dish_, _price_, at _store_'), 'dish', dish.name), 'price', facts.parsePrice(dish.price)), 'store', business.name)}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.button) return
        event.preventDefault()
        onOpen(business, dish)
      }}
    >
      <Pic $hit={hit}><img src={image(dish.image)} alt='' loading='lazy' draggable='false' /></Pic>
      <DishName aria-hidden='true'>{hit ? <MarkedName name={dish.name} term={term} /> : dish.name}</DishName>
      <DishPrice aria-hidden='true'>
        {facts.parsePrice(dish.price)}
        {dish.regularPrice && <DishWas>{facts.parsePrice(dish.regularPrice)}</DishWas>}
      </DishPrice>
    </DishLink>
  </DishItem>
)

/**
 * A featured store of the `showcase` design, in the block at the top: its cover, its name that opens it, what it takes
 * to choose it (rating, time and fee, or when it opens and Schedule when it is closed) and three of its dishes with
 * photo and price, each a link that opens the store at that dish. While the dishes load they are placeholders; a store
 * with none that has a photo and a price has no row of dishes. Inside the submodule's `BusinessController` (it records
 * the click and keeps the favorite). Props of `FeaturedCardUI` besides the controller's: `dishes` (`{ status, list }`),
 * `matched` (the dish a search matched, first), `searchTerm`, `wide`, `show`, `delivery`, `showBadge`, `dishHref`,
 * `onDish`, `onSchedule`, `nameAs`, `businessUrlTemplate`.
 */
const FeaturedCardUI = (props) => {
  const { business, dishes, matched, searchTerm, wide, show, showBadge, dishHref, onDish, onSchedule, nameAs, businessState, handleFavoriteBusiness } = props
  const theme = useTheme()
  const [, t] = useLanguage()
  const [{ optimizeImage }] = useUtils()
  const facts = useStoreFacts(props)
  const image = (url) => (optimizeImage ? optimizeImage(url, 'h_300,c_limit') : url)
  const cover = themeVisible(theme, 'business_card.header') && business.header
  const own = entityLogo(theme, business)
  const logoUrl = show.logo && own.src
  const ribbon = business.ribbon?.enabled && business.ribbon?.text ? business.ribbon : null
  const loading = !dishes || dishes.status === 'loading'
  const list = dishes?.list || []
  const logo = show.logo && (logoUrl
    ? <Logo $size='lg' $image={image(logoUrl)} data-logo-plate={own.plate || undefined} aria-hidden='true' />
    : <Initials $size='lg' aria-hidden='true'>{initialsOf(business.name)}</Initials>)

  return (
    <Card $disabled={!facts.enabled} $wide={wide} $cover={!!cover} data-featured-card=''>
      {cover && (
        <CoverBox $wide={wide} $short={!loading && list.length === 0}>
          <CoverImage $image={image(cover)} aria-hidden='true' />
          {((showBadge && business.featured) || ribbon || facts.offer) && (
            <Marks>
              {showBadge && business.featured && <FeaturedTag>{t('FEATURED', 'Featured')}</FeaturedTag>}
              {facts.offer && <OfferTag>{t('DISCOUNT', 'Discount')} {facts.offer}</OfferTag>}
              {ribbon && <RibbonTag $color={ribbon.color} $rounded={ribbon.shape === RIBBON_ROUNDED} $capsule={ribbon.shape === RIBBON_CAPSULE}>{ribbon.text}</RibbonTag>}
            </Marks>
          )}
        </CoverBox>
      )}
      <CardBody $wide={wide}>
        <Head>
          {logo && <LogoBox $over={!!cover} $wide={wide}>{logo}</LogoBox>}
          <Text>
            <StoreName facts={facts} business={business} nameAs={nameAs} />
            {!cover && ((showBadge && business.featured) || facts.offer) && (
              <LineMarks>
                {showBadge && business.featured && <FeaturedTag>{t('FEATURED', 'Featured')}</FeaturedTag>}
                {facts.offer && <OfferTag>{t('DISCOUNT', 'Discount')} {facts.offer}</OfferTag>}
              </LineMarks>
            )}
            {facts.closed ? <StoreClosed facts={facts} business={business} onSchedule={onSchedule} /> : null}
            <StoreMeta facts={facts} />
          </Text>
          {show.favorite && (
            <HeartPlace><StoreFavorite businessState={businessState} handleFavoriteBusiness={handleFavoriteBusiness} /></HeartPlace>
          )}
        </Head>
        {loading && (
          <Dishes aria-hidden='true'>
            {[...Array(DISH_COUNT).keys()].map((index) => <DishItem key={index}><DishSkeleton /></DishItem>)}
          </Dishes>
        )}
        {!loading && list.length > 0 && (
          <Dishes>
            {list.map((dish) => (
              <Dish
                key={`${dish.id}-${dish.name}`}
                business={business}
                dish={dish}
                hit={matched && dish === list[0] && (dish.id === matched.id || dish.name === matched.name)}
                term={searchTerm}
                facts={facts}
                href={dishHref(business, dish)}
                onOpen={onDish}
                image={image}
              />
            ))}
          </Dishes>
        )}
        {loading && <SrOnly role='status'>{t('LOADING', 'Loading')}</SrOnly>}
      </CardBody>
    </Card>
  )
}

export const FeaturedCard = (props) => <BusinessSingleCard {...props} UIComponent={FeaturedCardUI} />
