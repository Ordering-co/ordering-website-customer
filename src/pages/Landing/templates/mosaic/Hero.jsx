import React, { useMemo, useState } from 'react'
import { useTheme } from 'styled-components'
import { siteName } from '~/utils/siteSettings'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { jumpTo } from '../../chrome/navigate'
import { useBrand } from '../../sections/FranchiseHome'
import { fill } from '../../sections/FranchiseHome/text'
import { OffscreenTitle } from '../../sections/Hero/styles'
import { LANDING_HERO_ID } from '../shared/PhoneOrderBar'
import { ReadError, useMainRead } from '../editorial/Frame'
import { useStartOrder } from '../editorial/Hero'
import { useStory } from '../editorial/useStory'
import { heroSlides } from '../hospitality/text'
import { Hero, HeroIn, Panel, PanelActions, PanelLine, PanelLink, PanelTitle, Pip, Pips, Slide } from './styles'
import { useAnchors } from './useAnchors'

/**
 * `hero` of the Mosaic home: the brand's photo across the page and, over it, a mustard panel with the headline (the page's only h1),
 * its line, "Start order" (the locator when the page paints one, else the store selector) and "Find a location". The photos are the
 * brand's cover and then the lead dishes of the menu with a photo (`heroSlides`); the indicator, one bar for each photo, is there
 * only when there is a second real photo, and its buttons show a photo by hand (nothing rotates by itself). A photo that does not
 * load leaves the others; with none the panel stands on the page's alternate surface. Loading is the hero's box; with nothing to say
 * and the read failed, the message with a retry.
 */
export const MosaicHero = () => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const brand = useBrand()
  const start = useStartOrder()
  const story = useStory()
  const menu = useMainRead('menu')
  const anchors = useAnchors()
  const [chosen, setChosen] = useState(0)
  // a photo that does not load leaves the others, and the indicator without it
  const [failed, setFailed] = useState([])
  // a store that tells its story in its short line has it in the story's section: the hero is the headline and the buttons
  const line = story.inStory ? '' : brand.tagline
  const photos = useMemo(
    () => heroSlides({ cover: brand.cover, headline: brand.headline, tagline: line }, menu.data).filter(({ image }) => image && !failed.includes(image)),
    [brand.cover, brand.headline, line, menu.data, failed]
  )

  if (brand.loading) {
    return (
      <Hero id={LANDING_HERO_ID} data-landing-section='hero' data-franchise-home='mosaic' aria-busy='true'>
        <OffscreenTitle>{siteName(theme)}</OffscreenTitle>
      </Hero>
    )
  }
  if (!brand.headline && brand.error) {
    return (
      <Hero id={LANDING_HERO_ID} data-landing-section='hero' data-franchise-home='mosaic'>
        <HeroIn><Panel><ReadError retry={brand.retry} /></Panel></HeroIn>
      </Hero>
    )
  }

  const current = Math.min(chosen, photos.length - 1)
  const find = anchors.find(({ key }) => key === 'locations')
  return (
    <Hero id={LANDING_HERO_ID} data-landing-section='hero' data-franchise-home='mosaic' aria-labelledby='landing-hero-title'>
      {photos.map(({ image, title }, index) => (
        <Slide
          key={image}
          src={image}
          alt={index === 0 ? '' : title}
          $on={index === current}
          aria-hidden={index === current ? undefined : 'true'}
          {...(index === 0 ? { fetchpriority: 'high' } : { loading: 'lazy' })}
          decoding='async'
          onError={() => setFailed((now) => [...now, image])}
        />
      ))}
      <HeroIn>
        <Panel>
          <PanelTitle id='landing-hero-title'>{brand.headline}</PanelTitle>
          {line && <PanelLine>{line}</PanelLine>}
          <PanelActions>
            <Button color='neutral' size='lg' nativeButton={false} render={<a href={start.href} />} onClick={start.onClick}>{t('LANDING_START_ORDER_SHORT', 'Start order')}</Button>
            {find && <PanelLink href={`#${find.id}`} onClick={jumpTo(find.id)}>{t('LANDING_HOSPITALITY_FIND_TITLE', 'Find a location')}</PanelLink>}
          </PanelActions>
          {/* the brand's words are there but the main store's read failed (its line and photo): say it, the button stays */}
          {brand.storeError && <ReadError retry={brand.retry} />}
        </Panel>
      </HeroIn>
      {photos.length > 1 && (
        <Pips role='group' aria-label={t('LANDING_HOSPITALITY_SLIDES', 'Choose a slide')}>
          {photos.map(({ image }, index) => (
            <Button
              key={image}
              type='button'
              appearance='plain'
              shape='icon'
              aria-label={fill(t('LANDING_HOSPITALITY_SLIDE', 'Slide _n_'), { n: index + 1 })}
              aria-current={index === current}
              onClick={() => setChosen(index)}
            >
              <Pip $on={index === current} aria-hidden='true' />
            </Button>
          ))}
        </Pips>
      )}
    </Hero>
  )
}
