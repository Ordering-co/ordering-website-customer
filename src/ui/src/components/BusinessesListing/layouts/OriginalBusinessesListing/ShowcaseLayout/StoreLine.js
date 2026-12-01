import React from 'react'
import { useTheme } from 'styled-components'
import { entityLogo } from '~/utils/siteBranding'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { BusinessController as BusinessSingleCard } from '~components/components/BusinessController'
import { themeVisible } from '~/utils/themeVisibility'
import { businessTypes } from '../listModel'
import { initialsOf } from '../ListLayout/StoreRow'
import { FeaturedTag } from '../ListLayout/styles'
import { OfferTag, Types } from '../cardStyles'
import { StoreFavorite } from '../StoreFavorite'
import { StoreClosed, StoreMatch, StoreMeta, StoreName, useStoreFacts } from '../storeParts'
import { Line, LineKind, LineText, Thumb, ThumbInitials } from './styles'

/**
 * An ordinary store of the `showcase` design (and a featured one that did not fit the block of dishes): a row with a
 * thumbnail, its name that opens it, its types, and rating, time and fee, or, when it is closed, when it opens and
 * Schedule. It asks for no dishes. A featured store that is a row says so (`showBadge`). Inside the submodule's
 * `BusinessController`. Props of `StoreLineUI` besides the controller's: `show`, `delivery`, `showBadge`, `dish` (the
 * dish a search matched), `searchTerm`, `onSchedule`, `nameAs`, `businessUrlTemplate`.
 */
const StoreLineUI = (props) => {
  const { business, onSchedule, nameAs, show, showBadge, dish, searchTerm, businessState, handleFavoriteBusiness } = props
  const theme = useTheme()
  const [, t] = useLanguage()
  const [{ optimizeImage }] = useUtils()
  const facts = useStoreFacts(props)
  const image = (url) => (optimizeImage ? optimizeImage(url, 'h_200,c_limit') : url)
  const cover = themeVisible(theme, 'business_card.header') && business.header
  const own = entityLogo(theme, business)
  const picture = cover || (show.logo && own.src)
  const types = businessTypes(business).slice(0, 3).map((type) => type.name).join(', ')
  const featured = showBadge && business.featured

  return (
    <Line $disabled={!facts.enabled}>
      {picture
        ? <Thumb $image={image(picture)} data-logo-plate={!cover && own.plate ? own.plate : undefined} aria-hidden='true' />
        : <ThumbInitials aria-hidden='true'>{initialsOf(business.name)}</ThumbInitials>}
      <LineText>
        <StoreName facts={facts} business={business} nameAs={nameAs} />
        {(featured || types || facts.offer) && (
          <LineKind>
            {featured && <FeaturedTag>{t('FEATURED', 'Featured')}</FeaturedTag>}
            {facts.offer && <OfferTag>{t('DISCOUNT', 'Discount')} {facts.offer}</OfferTag>}
            {types && <Types>{types}</Types>}
          </LineKind>
        )}
        {facts.closed ? <StoreClosed facts={facts} business={business} onSchedule={onSchedule} /> : <StoreMeta facts={facts} />}
        <StoreMatch facts={facts} dish={dish} searchTerm={searchTerm} />
      </LineText>
      {show.favorite && <StoreFavorite businessState={businessState} handleFavoriteBusiness={handleFavoriteBusiness} />}
    </Line>
  )
}

export const StoreLine = (props) => <BusinessSingleCard {...props} UIComponent={StoreLineUI} />
