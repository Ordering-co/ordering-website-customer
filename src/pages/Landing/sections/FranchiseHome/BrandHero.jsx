import React, { useState } from 'react'
import { useTheme } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { entityLogo, logoPlateColor } from '~/utils/siteBranding'
import { Button } from '~ui/src/design-system/components/Button'
import { LandingHeroMedia } from '../../templates/shared/LandingHeroMedia'
import { LogoPlate } from '../../templates/shared/LogoPlate'
import { LANDING_HERO_ID } from '../../templates/shared/PhoneOrderBar'
import { ErrorBox } from '../shared/styles'
import { StoreFinder } from './StoreFinder'
import { BrandHeroLoading } from './loading'
import { HeroCopy, HeroGrid, HeroLine, HeroMediaSlot, HeroRoot, HeroTitle } from './styles'
import { useBrand } from './useBrand'

// The cover's block reserves this shape before the photo arrives, so nothing moves when it does
const COVER_RATIO = '5 / 4'

/**
 * The hero of a franchise's home, variant `brand` ("Brand with a finder", the default): the brand's logo on its plate,
 * its headline (the page's only h1), the short line under it and the finder that takes the visitor to the stores
 * (StoreFinder); beside them, or under on a phone, the cover as a block of its own: never text over the photo. What it
 * tells is `useBrand()`: the site's brand content over the main store's data, field by field, so a site with none is the
 * main store's page. A cover that is missing or does not load leaves no block: the copy has the width.
 * Loading is its skeleton in the same layout; when the brand has nothing to say and its read failed, the message with a
 * retry; with a headline and only the main store's read failed (the stores' list answered), the same message and retry
 * under the finder, which stays. One implementation for the three designs; `tone` is the band's surface (`plain` or `alt`).
 */
export const BrandHero = ({ tone = 'plain' }) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const brand = useBrand()
  const logo = entityLogo(theme, brand)
  // a cover that does not load closes its column up
  const [coverFailed, setCoverFailed] = useState(false)

  // the hero tells what the main store has (its photo, its line): it waits for it, as the designs' own heroes do
  if (brand.loading) return <BrandHeroLoading tone={tone} />
  if (!brand.headline && brand.error) {
    return (
      <HeroRoot id={LANDING_HERO_ID} data-landing-section='hero' data-franchise-home='brand' $tone={tone}>
        <HeroGrid $solo>
          <ErrorBox role='alert'>
            <p>{t('LANDING_LOAD_ERROR', 'We could not load this restaurant.')}</p>
            <Button type='button' onClick={brand.retry}>{t('RETRY', 'Retry')}</Button>
          </ErrorBox>
        </HeroGrid>
      </HeroRoot>
    )
  }

  const cover = coverFailed ? '' : brand.cover
  return (
    <HeroRoot id={LANDING_HERO_ID} data-landing-section='hero' data-franchise-home='brand' aria-labelledby={brand.headline ? 'landing-hero-title' : undefined} $tone={tone}>
      <HeroGrid $solo={!cover}>
        <HeroCopy>
          {logo.src && <LogoPlate logo={logo.src} name={brand.name || brand.headline} kind='screen' background={logoPlateColor(theme, logo.plate) || undefined} />}
          {brand.headline && <HeroTitle id='landing-hero-title'>{brand.headline}</HeroTitle>}
          {brand.tagline && <HeroLine>{brand.tagline}</HeroLine>}
          <StoreFinder brand={brand.name} />
          {/* the brand's own words are there but the main store's read failed (its line, photo and story): say it, and let the visitor retry, with the finder still in place */}
          {brand.storeError && (
            <ErrorBox role='alert'>
              <p>{t('LANDING_LOAD_ERROR', 'We could not load this restaurant.')}</p>
              <Button type='button' onClick={brand.retry}>{t('RETRY', 'Retry')}</Button>
            </ErrorBox>
          )}
        </HeroCopy>
        {cover && <HeroMediaSlot><LandingHeroMedia photo={cover} ratio={COVER_RATIO} eager onFail={() => setCoverFailed(true)} /></HeroMediaSlot>}
      </HeroGrid>
    </HeroRoot>
  )
}
