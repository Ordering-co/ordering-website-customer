import React from 'react'
import { useTheme } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { siteName } from '~/utils/siteSettings'
import { useBrand } from '../../sections/FranchiseHome'
import { OffscreenTitle } from '../../sections/Hero/styles'
import { useFranchiseStores } from '../../useFranchiseStores'
import { LANDING_HERO_ID } from '../shared/PhoneOrderBar'
import { ReadError, useMainRead } from '../editorial/Frame'
import { Block } from '../editorial/styles'
import { menuTotal } from '../editorial/text'
import { OrderPanel } from './OrderPanel'
import { Hero, HeroGrid, HeroLine, HeroTitle, Proof, Stripe } from './styles'
import { splitHeadline } from './text'

/**
 * `hero` of the Party Shoppe home: the brand's headline (its last word in the accent), its line, a few real figures (the
 * number of shops and of items on the menu; none written when there is nothing to count) and the order panel. The brand's words are
 * `useBrand`'s, so a site with no brand content is the main store's page. Loading is the same band with the panel; with nothing to say
 * and the read failed, the message with a retry.
 */
export const PartyHero = () => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const brand = useBrand()
  const stores = useFranchiseStores()
  const menu = useMainRead('menu')
  const shops = stores.data?.length || 0
  const items = menuTotal(menu.data)
  const [start, last] = splitHeadline(brand.headline)

  return (
    <>
    <Hero id={LANDING_HERO_ID} data-landing-section='hero' data-franchise-home='party_shoppe' aria-labelledby={brand.headline ? 'landing-hero-title' : undefined} aria-busy={brand.loading || undefined}>
      <HeroGrid>
        <div>
          {brand.loading && (
            <>
              <OffscreenTitle>{siteName(theme)}</OffscreenTitle>
              <Block aria-hidden='true' $tone='ink' $ratio='3 / 1' />
            </>
          )}
          {!brand.loading && !brand.headline && brand.error && <ReadError retry={brand.retry} />}
          {!brand.loading && brand.headline && (
            <>
              <HeroTitle id='landing-hero-title'>{start}{last && <span>{last}</span>}</HeroTitle>
              {brand.tagline && <HeroLine>{brand.tagline}</HeroLine>}
              {(shops > 0 || items > 0) && (
                <Proof>
                  {shops > 0 && <div><dt>{t('LANDING_PARTY_PROOF_SHOPS', 'shops')}</dt><dd>{shops}</dd></div>}
                  {items > 0 && <div><dt>{t('LANDING_PARTY_PROOF_ITEMS', 'things on the menu')}</dt><dd>{items}</dd></div>}
                </Proof>
              )}
              {/* the brand's words are there but the main store's read failed (its line and photo): say it, the panel stays */}
              {brand.storeError && <ReadError retry={brand.retry} />}
            </>
          )}
        </div>
        <OrderPanel />
      </HeroGrid>
    </Hero>
    <Stripe aria-hidden='true' />
    </>
  )
}
