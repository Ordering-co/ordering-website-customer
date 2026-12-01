import React, { useMemo, useState } from 'react'
import { useTheme } from 'styled-components'
import { siteName } from '~/utils/siteSettings'
import { useLanguage } from '~components/contexts/LanguageContext'
import { jumpTo } from '../../chrome/navigate'
import { useBrand } from '../../sections/FranchiseHome'
import { OffscreenTitle } from '../../sections/Hero/styles'
import { LANDING_HERO_ID } from '../shared/PhoneOrderBar'
import { ReadError, useMainRead } from '../editorial/Frame'
import { useStartOrder } from '../editorial/Hero'
import { useStory } from '../editorial/useStory'
import { heroSlides } from '../hospitality/text'
import { Cta, Hero, HeroCard, HeroCta, HeroIn, HeroLine, HeroPhoto, HeroTitle } from './styles'
import { useAnchors } from './useAnchors'

/**
 * `hero` of the Neighborhood home: the brand's photo inset from the page's edges with rounded corners, the headline (the page's only h1)
 * at the bottom left over a dark gradient and, at the right, "Start order" (the shops of the page when it paints them, else the store
 * selector) and "Find your shop". The photo is the brand's cover, else the lead dish of the menu with a photo (`heroSlides`); one that
 * does not load leaves the card on the page's inverse surface. Loading is the card's box; with nothing to say and the read failed,
 * the message with a retry.
 */
export const NeighborhoodHero = () => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const brand = useBrand()
  const start = useStartOrder()
  const story = useStory()
  const menu = useMainRead('menu')
  const anchors = useAnchors()
  // a photo that does not load leaves the card without it
  const [failed, setFailed] = useState('')
  // a store that tells its story in its short line has it in the story's section: the hero is the headline and the buttons
  const line = story.inStory ? '' : brand.tagline
  const photo = useMemo(
    () => heroSlides({ cover: brand.cover, headline: brand.headline, tagline: line }, menu.data)[0]?.image || '',
    [brand.cover, brand.headline, line, menu.data]
  )

  if (brand.loading) {
    return (
      <Hero id={LANDING_HERO_ID} data-landing-section='hero' data-franchise-home='neighborhood' aria-busy='true'>
        <OffscreenTitle>{siteName(theme)}</OffscreenTitle>
      </Hero>
    )
  }
  if (!brand.headline && brand.error) {
    return (
      <Hero id={LANDING_HERO_ID} data-landing-section='hero' data-franchise-home='neighborhood'>
        <HeroCard><HeroIn><ReadError retry={brand.retry} /></HeroIn></HeroCard>
      </Hero>
    )
  }

  const find = anchors.find(({ key }) => key === 'locations')
  return (
    <Hero id={LANDING_HERO_ID} data-landing-section='hero' data-franchise-home='neighborhood' aria-labelledby='landing-hero-title'>
      <HeroCard>
        {photo && photo !== failed && <HeroPhoto src={photo} alt='' fetchpriority='high' decoding='async' onError={() => setFailed(photo)} />}
        <HeroIn>
          <div>
            <HeroTitle id='landing-hero-title'>{brand.headline}</HeroTitle>
            {line && <HeroLine>{line}</HeroLine>}
            {/* the brand's words are there but the main store's read failed (its line and photo): say it, the buttons stay */}
            {brand.storeError && <ReadError retry={brand.retry} />}
          </div>
          <HeroCta>
            <Cta href={start.href} onClick={start.onClick}>{t('LANDING_START_ORDER_SHORT', 'Start order')}</Cta>
            {find && <Cta $outline href={`#${find.id}`} onClick={jumpTo(find.id)}>{t('LANDING_NEIGHBORHOOD_FIND_TITLE', 'Find your shop')}</Cta>}
          </HeroCta>
        </HeroIn>
      </HeroCard>
    </Hero>
  )
}
