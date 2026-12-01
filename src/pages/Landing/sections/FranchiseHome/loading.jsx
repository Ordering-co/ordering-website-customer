import React from 'react'
import { useTheme } from 'styled-components'
import { siteName } from '~/utils/siteSettings'
import { LANDING_HERO_ID } from '../../templates/shared/PhoneOrderBar'
import { OffscreenTitle } from '../Hero/styles'
import { SkeletonBlock } from '../shared/styles'
import { HeroCopy, HeroGrid, HeroMediaSlot, HeroRoot } from './styles'

// The loading states of the franchise home, in the layout of the real hero (the same band, grid and column), so
// nothing moves when the content arrives. The page's h1 is the site's name, heard and not seen, while it loads.

/** The brand hero while the main store loads: the headline, its line, the finder's box and the cover. */
export const BrandHeroLoading = ({ tone }) => {
  const title = siteName(useTheme())
  return (
    <HeroRoot id={LANDING_HERO_ID} data-landing-section='hero' data-franchise-home='brand' aria-busy='true' $tone={tone}>
      {title && <OffscreenTitle>{title}</OffscreenTitle>}
      <HeroGrid aria-hidden='true'>
        <HeroCopy>
          <SkeletonBlock $tone={tone} $width='60%' />
          <SkeletonBlock $tone={tone} $width='80%' />
          <SkeletonBlock $tone={tone} $ratio='3 / 1' />
        </HeroCopy>
        <HeroMediaSlot><SkeletonBlock $tone={tone} $ratio='5 / 4' /></HeroMediaSlot>
      </HeroGrid>
    </HeroRoot>
  )
}

/** The "my store" hero while the brand's name loads: the title and the box under it. */
export const MyStoreHeroLoading = ({ tone }) => {
  const title = siteName(useTheme())
  return (
    <HeroRoot id={LANDING_HERO_ID} data-landing-section='hero' data-franchise-home='my_store' aria-busy='true' $tone={tone}>
      {title && <OffscreenTitle>{title}</OffscreenTitle>}
      <HeroGrid $solo aria-hidden='true'>
        <HeroCopy>
          <SkeletonBlock $tone={tone} $width='60%' />
          <SkeletonBlock $tone={tone} $width='40ch' />
          <SkeletonBlock $tone={tone} $width='20ch' />
        </HeroCopy>
      </HeroGrid>
    </HeroRoot>
  )
}
