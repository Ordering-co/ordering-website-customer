import React from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { brandProduct } from '~/utils/franchiseBrand'
import { useLanguage } from '~components/contexts/LanguageContext'
import { goTo } from '../../chrome/navigate'
import { LOCATIONS_PATH, locationPath } from '../../../Locations/locationsRoutes'
import { fill } from '../../sections/FranchiseHome/text'
import { useFranchiseStores } from '../../useFranchiseStores'
import { HomeFooter } from '../editorial/Footer'
import { Chips, CityChip, NearIn, NearLine, NearMe, NearTitle } from './styles'
import { cityChips } from './text'
import { useAnchors } from './useAnchors'

/**
 * The band over the footer: "<product> near me" (the brand's own word, `site.brand.product`, else "Stores near me") as a link to
 * the page of all the stores (`/locations`), the real number of them and a chip for the cities of their addresses, each to a
 * store of it. No stores: no band.
 */
const NearMeBand = () => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const history = useHistory()
  const stores = useFranchiseStores().data || []
  if (!stores.length) return null

  const product = brandProduct(theme)
  const title = product ? fill(t('LANDING_DEALS_PRODUCT_NEAR_ME', '_product_ near me'), { product }) : t('LANDING_DEALS_STORES_NEAR_ME', 'Stores near me')
  return (
    <NearMe aria-labelledby='landing-near-me-title' data-deals-near-me=''>
      <NearIn>
        <div>
          <NearTitle id='landing-near-me-title'><a href={LOCATIONS_PATH} onClick={goTo(history, LOCATIONS_PATH)}>{title}</a></NearTitle>
          <NearLine>
            {stores.length === 1
              ? t('LANDING_DEALS_NEAR_LINE_ONE', '1 location. Find it and see today\'s hours.')
              : fill(t('LANDING_DEALS_NEAR_LINE', '_count_ locations. Find yours and see today\'s hours.'), { count: stores.length })}
          </NearLine>
        </div>
        <Chips aria-label={t('LANDING_DEALS_BY_CITY', 'Locations by city')}>
          {cityChips(stores).map(({ city, slug }) => <CityChip key={slug} href={locationPath(slug)} onClick={goTo(history, locationPath(slug))}>{city}</CityChip>)}
          {/* "All 1 locations" is not a thing: with one store the title already leads to its page */}
          {stores.length > 1 && <CityChip href={LOCATIONS_PATH} onClick={goTo(history, LOCATIONS_PATH)}>{fill(t('LANDING_DEALS_ALL_LOCATIONS', 'All _count_ locations'), { count: stores.length })}</CityChip>}
        </Chips>
      </NearIn>
    </NearMe>
  )
}

/** The Deals footer: the editorial's (`HomeFooter`, carbon) with the menu and the deals as its links and "near me" over it. */
export const DealsFooter = () => <HomeFooter anchors={useAnchors()} menuKeys={['featured', 'deals']} companyKeys={['locations']} before={<NearMeBand />} />

export default DealsFooter
