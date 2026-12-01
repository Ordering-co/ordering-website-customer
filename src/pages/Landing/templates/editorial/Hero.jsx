import React, { useState } from 'react'
import { useTheme } from 'styled-components'
import { brandPromo } from '~/utils/franchiseBrand'
import { siteName } from '~/utils/siteSettings'
import { useLanguage } from '~components/contexts/LanguageContext'
import { usePageSections } from '~ui/hooks/usePageSections'
import { Button } from '~ui/src/design-system/components/Button'
import { jumpTo } from '../../chrome/navigate'
import { useBrand } from '../../sections/FranchiseHome'
import { OffscreenTitle } from '../../sections/Hero/styles'
import { useStoreSelector } from '../../sections/FranchiseHome/storeEntry'
import { useFranchiseStores } from '../../useFranchiseStores'
import { LANDING_HERO_ID } from '../shared/PhoneOrderBar'
import { ReadError, useBrandLink } from './Frame'
import { useStory } from './useStory'
import { Hero, HeroImage, HeroIn, HeroLine, HeroTitle, Promo } from './styles'

/**
 * Where "Start your order" goes: the stores of the page when it paints them, else the selector (storeEntry.js), the
 * visitor's way to a store.
 */
export const useStartOrder = () => {
  const { isVisible } = usePageSections('landing')
  const { data: stores } = useFranchiseStores()
  const selector = useStoreSelector()
  return isVisible('locations') && stores?.length > 0
    ? { href: '#landing-locations', onClick: jumpTo('landing-locations') }
    : { href: selector.href, onClick: selector.onLinkClick }
}

/**
 * The `hero` of the editorial home: the brand's cover across the page with its headline, its line and "Start your order"
 * (the page's only h1). It tells what the brand says over what the main store has (`useBrand`), so a site with no brand
 * content is the main store's page; without a cover (or one that does not load) the hero is the page's inverse surface.
 * Loading is a bar of the same band; with nothing to say and the read failed, the message with a retry.
 */
export const EditorialHero = () => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const brand = useBrand()
  const start = useStartOrder()
  const story = useStory()
  // a cover that does not load leaves the band without photo; another cover starts afresh
  const [failedCover, setFailedCover] = useState(null)

  if (brand.loading) {
    const title = siteName(theme)
    return (
      <Hero id={LANDING_HERO_ID} data-landing-section='hero' data-franchise-home='editorial' aria-busy='true'>
        {title && <OffscreenTitle>{title}</OffscreenTitle>}
      </Hero>
    )
  }
  if (!brand.headline && brand.error) {
    return (
      <Hero id={LANDING_HERO_ID} data-landing-section='hero' data-franchise-home='editorial'>
        <HeroIn><ReadError retry={brand.retry} /></HeroIn>
      </Hero>
    )
  }

  const cover = brand.cover === failedCover ? '' : brand.cover
  return (
    <Hero id={LANDING_HERO_ID} data-landing-section='hero' data-franchise-home='editorial' aria-labelledby={brand.headline ? 'landing-hero-title' : undefined} $photo={!!cover}>
      {cover && <HeroImage src={cover} alt='' fetchpriority='high' decoding='async' onError={() => setFailedCover(cover)} />}
      <HeroIn>
        {brand.headline && <HeroTitle id='landing-hero-title'>{brand.headline}</HeroTitle>}
        {/* a store that tells its story in its short line has it in the story's section: the hero is the headline and the button */}
        {brand.tagline && !story.inStory && <HeroLine>{brand.tagline}</HeroLine>}
        <Button color='primary' size='lg' nativeButton={false} render={<a href={start.href} onClick={start.onClick} />}>
          {t('LANDING_START_ORDER', 'Start your order')}
        </Button>
        {/* the brand's words are there but the main store's read failed (its line and photo): say it, the button stays */}
        {brand.storeError && <ReadError retry={brand.retry} />}
      </HeroIn>
    </Hero>
  )
}

/**
 * The thin band under the hero (`site.brand.promo_*`): a line and its link (a gift card, an offer). Nothing written, no
 * band.
 */
export const EditorialPromo = () => {
  const link = useBrandLink()
  const promo = brandPromo(useTheme())
  if (!promo) return null
  const anchor = promo.label ? link(promo.url) : null
  return (
    <Promo data-editorial-promo=''>
      <p>{promo.text}</p>
      {anchor && <a {...anchor}>{promo.label}</a>}
    </Promo>
  )
}

/** `hero` of the map: the hero and, under it, the promo band. */
export const EditorialTop = () => <><EditorialHero /><EditorialPromo /></>
