import React, { useState } from 'react'
import { useTheme } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Dot } from '~ui/src/design-system/components/Dot'
import { siteName } from '~/utils/siteSettings'
import { useStoreLanding } from '../../useStoreLanding'
import { ErrorBox } from '../../sections/shared/styles'
import { OrderLink } from '../../sections/shared/OrderLink'
import { LandingHeroMedia } from '../shared/LandingHeroMedia'
import { landingHeroMedia } from '../shared/heroMedia'
import { LANDING_HERO_ID } from '../shared/PhoneOrderBar'
import { useStoreHours } from './hours'
import { HERO_RATIO } from './theme'
import { HeroActions, OffscreenTitle, HeroBody, HeroContent, HeroMediaSlot, HeroPlain, HeroRoot, HeroSub, HeroTitle, SkeletonActions, SkeletonLine, SkeletonTitle, StatusDetail, StatusPill, StatusText } from './heroStyles'

/** The state of a store ("Open now · until 01:45"): its dot, its text and what follows. Nothing without a schedule. */
export const StoreStatus = ({ status, ...rest }) => {
  if (!status) return null
  return (
    <StatusPill {...rest}>
      <Dot color={status.open ? 'success' : 'danger'} />
      <StatusText>{status.text}</StatusText>
      {status.detail && <StatusDetail>{`· ${status.detail}`}</StatusDetail>}
    </StatusPill>
  )
}

/**
 * The hero of the classic design: the store's state, its name (the page's only h1), its description and the way to
 * the menu in a column, and the header photo in a block of its own beside it (above the text on a phone): never
 * text over the photo. While it loads or after it fails the site's name is the h1, so the page always has one, and
 * the failure shows its message with a retry. A site that has to find its store first (a franchise's main store)
 * passes `loading` or `error` with `retry` while `store` is still null.
 */
export const ClassicHero = ({ store, loading = false, error = null, retry }) => {
  const own = useStoreLanding(store, ['business']).business
  // a photo that does not load leaves no column: the text takes the width
  const [failedPhoto, setFailedPhoto] = useState(null)
  const [, t] = useLanguage()
  const theme = useTheme()
  const title = siteName(theme)
  const business = store ? own : { data: null, loading: !error && loading, error, retry }
  const { today } = useStoreHours(business.data)
  if (!store && !loading && !error) return null

  if (business.loading) {
    return (
      <HeroPlain id={LANDING_HERO_ID} data-landing-section='hero' aria-busy='true'>
        <HeroContent>
          {title && <OffscreenTitle>{title}</OffscreenTitle>}
          <SkeletonTitle aria-hidden='true' $tone='alt' $width='60%' />
          <SkeletonLine aria-hidden='true' $tone='alt' $width='80%' />
          <SkeletonActions aria-hidden='true'>
            <SkeletonLine $tone='alt' />
            <SkeletonLine $tone='alt' />
          </SkeletonActions>
        </HeroContent>
      </HeroPlain>
    )
  }
  if (business.error || !business.data) {
    return (
      <HeroPlain id={LANDING_HERO_ID} data-landing-section='hero'>
        <HeroContent>
          {title && <HeroTitle>{title}</HeroTitle>}
          <ErrorBox role='alert'>
            {title ? <HeroSub>{t('LANDING_LOAD_ERROR', 'We could not load this restaurant.')}</HeroSub> : <HeroTitle>{t('LANDING_LOAD_ERROR', 'We could not load this restaurant.')}</HeroTitle>}
            <Button type='button' onClick={business.retry}>{t('RETRY', 'Retry')}</Button>
          </ErrorBox>
        </HeroContent>
      </HeroPlain>
    )
  }

  const { name, description } = business.data
  const header = business.data.header
  const { style, photo, slides, video } = landingHeroMedia(theme, header)
  const hasMedia = !!video || (!!photo && photo !== failedPhoto)
  return (
    <HeroRoot id={LANDING_HERO_ID} data-landing-section='hero' aria-labelledby='landing-hero-title'>
      <HeroBody $photo={hasMedia}>
        <StoreStatus status={today?.status} />
        <HeroTitle id='landing-hero-title'>{name}</HeroTitle>
        {description && <HeroSub>{description}</HeroSub>}
        <HeroActions>
          <OrderLink size='lg'>{t('ORDER_NOW', 'Order now')}</OrderLink>
          <OrderLink size='lg' appearance='outline' color='neutral'>{t('LANDING_SEE_THE_MENU', 'See the menu')}</OrderLink>
        </HeroActions>
      </HeroBody>
      {hasMedia && (
        <HeroMediaSlot>
          <LandingHeroMedia
            photo={photo} mediaStyle={style} slides={slides} video={video}
            fallbackPhoto={style !== 'image' ? header : undefined}
            ratio={HERO_RATIO} eager onFail={() => setFailedPhoto(photo)}
          />
        </HeroMediaSlot>
      )}
    </HeroRoot>
  )
}
