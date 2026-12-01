import React, { useState } from 'react'
import { useTheme } from 'styled-components'
import { siteName } from '~/utils/siteSettings'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useBrand } from '../../sections/FranchiseHome'
import { fill } from '../../sections/FranchiseHome/text'
import { OffscreenTitle } from '../../sections/Hero/styles'
import { ReadError } from '../editorial/Frame'
import { Block } from '../editorial/styles'
import { OrderPanel } from '../partyShoppe/OrderPanel'
import { LANDING_HERO_ID } from '../shared/PhoneOrderBar'
import { useCoupons } from '../shared/useCoupons'
import { Big, BigFrom, BigLine, BigTitle, BoxSlot, Cover, Start, StartGrid } from './styles'
import { cheapestOf } from './text'

/**
 * `hero` of the Deals home : the box that starts the order and, beside it, the brand's headline over its cover. The box
 * is the Party Shoppe's order panel (templates/partyShoppe/OrderPanel.jsx), worded here as Delivery or Carryout, the address or the
 * nearest shop, and "Order online" (it enters the order flow as that panel does; nothing is added to the cart). Under the headline,
 * "Deals from $12" when the coupons say a price (`cheapestOf`) and the main store's line. The brand's words are `useBrand`'s, so
 * a site with no brand content is the main store's page; without a cover (or one that does not load) the hero is the carbon.
 * Loading is the same band with the box; with nothing to say and the read failed, the message with a retry.
 */
export const DealsHero = () => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const brand = useBrand()
  const { items } = useCoupons({ packs: true })
  // a cover that does not load leaves the band without photo; another cover starts afresh
  const [failedCover, setFailedCover] = useState(null)
  const cover = brand.cover === failedCover ? '' : brand.cover
  const from = cheapestOf(items)

  return (
    <Start id={LANDING_HERO_ID} data-landing-section='hero' data-franchise-home='deals' aria-labelledby={brand.headline ? 'landing-hero-title' : undefined} aria-busy={brand.loading || undefined}>
      {cover && <Cover src={cover} alt='' fetchpriority='high' decoding='async' onError={() => setFailedCover(cover)} />}
      <StartGrid>
        <Big>
          {brand.loading && (
            <>
              <OffscreenTitle>{siteName(theme)}</OffscreenTitle>
              <Block aria-hidden='true' $tone='ink' $ratio='3 / 1' />
            </>
          )}
          {!brand.loading && !brand.headline && brand.error && <ReadError retry={brand.retry} />}
          {!brand.loading && brand.headline && (
            <>
              <BigTitle id='landing-hero-title'>{brand.headline}</BigTitle>
              {from && <BigFrom>{fill(t('LANDING_DEALS_FROM', 'Deals from _price_'), { price: from })}</BigFrom>}
              {brand.tagline && <BigLine>{brand.tagline}</BigLine>}
              {/* the brand's words are there but the main store's read failed (its line and photo): say it, the box stays */}
              {brand.storeError && <ReadError retry={brand.retry} />}
            </>
          )}
        </Big>
        {/* the headline is first in the page's order; the grid puts the box at the left of it on a computer */}
        <BoxSlot>
          <OrderPanel first='delivery' labels={{ pickup: t('LANDING_DEALS_CARRYOUT', 'Carryout'), button: t('LANDING_DEALS_ORDER_ONLINE', 'Order online') }} />
        </BoxSlot>
      </StartGrid>
    </Start>
  )
}
