import React from 'react'
import { useTheme } from 'styled-components'
import { entityLogo } from '~/utils/siteBranding'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { BusinessController as BusinessSingleCard } from '~components/components/BusinessController'
import { themeVisible } from '~/utils/themeVisibility'
import { businessTypes } from '../listModel'
import { initialsOf } from '../ListLayout/StoreRow'
import { FeaturedTag, Logo, Initials, RibbonTag } from '../ListLayout/styles'
import { OfferTag, Types } from '../cardStyles'
import { StoreFavorite } from '../StoreFavorite'
import { StoreClosed, StoreMatch, StoreMeta, StoreName, useStoreFacts } from '../storeParts'
import { BigInitials, BigLogo, Body, Card, Cover, FavoritePlace, Marks, Media, Mounted, Plain } from './styles'

// The shapes a store's ribbon can take in the API (`ribbon.shape`)
const RIBBON_ROUNDED = 'rectangle_round'
const RIBBON_CAPSULE = 'capsule_shape'

/**
 * A store of the `grid` design: its cover with its logo over the lower edge (without a cover, the logo large in its
 * place: no generic photo), the name that opens it, the types, and what it takes to choose it: rating, time and fee, or,
 * when it is closed, when it opens and Schedule (no veil over the photo). Inside the submodule's `BusinessController`
 * (it records the click, keeps the closing time and the favorite); the legacy card stays for the call center.
 * Props of `StoreCardUI` besides the controller's: `show` (which figures the theme shows), `delivery`, `dish` (the
 * dish a search matched), `searchTerm`, `showFeatured`, `onSchedule`, `nameAs`, `businessUrlTemplate`.
 */
const StoreCardUI = (props) => {
  const { business, onSchedule, nameAs, show, dish, searchTerm, showFeatured, businessState, handleFavoriteBusiness } = props
  const theme = useTheme()
  const [, t] = useLanguage()
  const [{ optimizeImage }] = useUtils()
  const facts = useStoreFacts(props)
  const cover = themeVisible(theme, 'business_card.header') && business.header
  const own = entityLogo(theme, business)
  const logoUrl = show.logo && own.src
  const plate = own.plate || undefined
  const types = businessTypes(business).slice(0, 3).map((type) => type.name).join(', ')
  const ribbon = business.ribbon?.enabled && business.ribbon?.text ? business.ribbon : null
  const featured = showFeatured && business.featured
  const image = (url) => (optimizeImage ? optimizeImage(url, 'h_400,c_limit') : url)

  // The logo: over the cover when there is one, large in its place when there is not (or its initials)
  const mounted = cover && show.logo && (logoUrl ? <Logo $size='xl' $image={image(logoUrl)} data-logo-plate={plate} aria-hidden='true' /> : <Initials $size='xl' aria-hidden='true'>{initialsOf(business.name)}</Initials>)
  const plain = !cover && show.logo && (logoUrl ? <BigLogo $size='xl' $image={image(logoUrl)} data-logo-plate={plate} aria-hidden='true' /> : <BigInitials $size='xl' aria-hidden='true'>{initialsOf(business.name)}</BigInitials>)

  return (
    <Card $disabled={!facts.enabled}>
      <Media>
        {cover ? <Cover $image={image(cover)} aria-hidden='true' /> : <Plain aria-hidden='true'>{plain}</Plain>}
        {(featured || ribbon || facts.offer) && (
          <Marks>
            {featured && <FeaturedTag>{t('FEATURED', 'Featured')}</FeaturedTag>}
            {facts.offer && <OfferTag>{t('DISCOUNT', 'Discount')} {facts.offer}</OfferTag>}
            {ribbon && <RibbonTag $color={ribbon.color} $rounded={ribbon.shape === RIBBON_ROUNDED} $capsule={ribbon.shape === RIBBON_CAPSULE}>{ribbon.text}</RibbonTag>}
          </Marks>
        )}
        {show.favorite && (
          <FavoritePlace><StoreFavorite businessState={businessState} handleFavoriteBusiness={handleFavoriteBusiness} /></FavoritePlace>
        )}
        {mounted && <Mounted>{mounted}</Mounted>}
      </Media>
      <Body $mounted={!!mounted}>
        <StoreName facts={facts} business={business} nameAs={nameAs} />
        {types && <Types>{types}</Types>}
        {facts.closed && <StoreClosed facts={facts} business={business} onSchedule={onSchedule} />}
        <StoreMeta facts={facts} />
        <StoreMatch facts={facts} dish={dish} searchTerm={searchTerm} />
      </Body>
    </Card>
  )
}

export const StoreCard = (props) => <BusinessSingleCard {...props} UIComponent={StoreCardUI} />
