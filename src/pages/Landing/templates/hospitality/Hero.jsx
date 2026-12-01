import React, { useEffect, useMemo, useState } from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import settings from '~/config'
import { menuPath, siteName } from '~/utils/siteSettings'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { goTo } from '../../chrome/navigate'
import { useBrand } from '../../sections/FranchiseHome'
import { fill } from '../../sections/FranchiseHome/text'
import { OffscreenTitle } from '../../sections/Hero/styles'
import { LANDING_HERO_ID } from '../shared/PhoneOrderBar'
import { useHeroPlayback } from '../shared/useHeroPlayback'
import { useOrderActions } from '../shared/useOrderActions'
import { ReadError, useCatering } from '../editorial/Frame'
import { useStory } from '../editorial/useStory'
import { Actions, Controls, Dot, Dots, Hero, Panel, PanelLine, PanelTitle, Slide, Stage } from './styles'
import { cateringPathOf, heroSlides } from './text'

// how long a slide stays before the next one (not a design value)
const ROTATION_MS = 6500

/**
 * `hero` of the Hospitality home: the brand's photo across the page, a white panel with a short headline and three equal buttons
 * (Order pickup, Order delivery, Order catering; each one only when it exists: the types the project takes, and catering when the
 * menu has trays). The slides are the brand's cover with its headline and then the menu's lead dishes with a photo (`heroSlides`).
 * They rotate only when the visitor allows motion (no `prefers-reduced-motion`, motion on in the theme), stop while the pointer is
 * over the hero or the keyboard is inside it, and have a Pause button and one button per slide. Pickup and delivery take the visitor to
 * the store selector with their type marked (`useOrderActions`; a franchise of one store is entered directly); catering is the
 * Catering page. Nothing is added to the cart.
 */
export const HospitalityHero = () => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const history = useHistory()
  const brand = useBrand()
  const { entry, pickup, delivery } = useOrderActions()
  const { menu, trays } = useCatering()
  const motion = useHeroPlayback()
  const [chosen, setChosen] = useState(0)
  const [paused, setPaused] = useState(false)
  const [hovered, setHovered] = useState(false)
  // a photo that does not load leaves its slide with the words alone
  const [failed, setFailed] = useState([])
  const story = useStory()
  // a store that tells its story in its short line has it in the story's section: the hero is the headline and the buttons
  const line = story.inStory ? '' : brand.tagline
  const slides = useMemo(() => heroSlides({ cover: brand.cover, headline: brand.headline, tagline: line }, menu.data), [brand.cover, brand.headline, line, menu.data])
  const count = slides.length
  const current = Math.min(chosen, count - 1)
  const rotating = motion && !paused && !hovered && count > 1

  useEffect(() => {
    if (!rotating) return undefined
    const timer = setTimeout(() => setChosen((now) => (Math.min(now, count - 1) + 1) % count), ROTATION_MS)
    return () => clearTimeout(timer)
  }, [rotating, current, count])

  if (brand.loading) {
    return (
      <Hero id={LANDING_HERO_ID} data-landing-section='hero' data-franchise-home='hospitality' aria-busy='true'>
        <OffscreenTitle>{siteName(theme)}</OffscreenTitle>
        <Stage />
      </Hero>
    )
  }
  if (!brand.headline && brand.error) {
    return (
      <Hero id={LANDING_HERO_ID} data-landing-section='hero' data-franchise-home='hospitality'>
        <Stage />
        <Panel><ReadError retry={brand.retry} /></Panel>
      </Hero>
    )
  }

  const slide = slides[current]
  const path = menuPath(theme)
  // catering is the site's Catering page (a franchise's Full Website has it), else the menu's order flow
  const cateringPath = cateringPathOf(theme, settings)
  const buttons = [
    pickup && { key: 'pickup', label: t('LANDING_HOSPITALITY_ORDER_PICKUP', 'Order pickup'), ...pickup },
    delivery && { key: 'delivery', label: t('LANDING_HOSPITALITY_ORDER_DELIVERY', 'Order delivery'), ...delivery },
    trays.length > 0 && { key: 'catering', label: t('LANDING_HOSPITALITY_ORDER_CATERING', 'Order catering'), href: cateringPath, onClick: goTo(history, cateringPath) }
  ].filter(Boolean)
  // a project with no order type the page knows still has the way to order
  if (!buttons.length) buttons.push({ key: 'order', label: t('ORDER_NOW', 'Order now'), href: path, onClick: goTo(history, path) })

  return (
    <Hero
      id={LANDING_HERO_ID}
      data-landing-section='hero'
      data-franchise-home='hospitality'
      aria-labelledby='landing-hero-title'
      aria-roledescription={count > 1 ? t('LANDING_HOSPITALITY_CAROUSEL', 'carousel') : undefined}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={(event) => { if (event.target.matches?.(':focus-visible')) setPaused(true) }}
    >
      <Stage>
        {slides.map(({ image }, index) => image && !failed.includes(image) && (
          <Slide
            key={image}
            src={image}
            alt=''
            $on={index === current}
            aria-hidden={index === current ? undefined : 'true'}
            {...(index === 0 ? { fetchpriority: 'high' } : { loading: 'lazy' })}
            decoding='async'
            onError={() => setFailed((now) => [...now, image])}
          />
        ))}
      </Stage>
      <Panel>
        <div aria-live={rotating ? 'off' : 'polite'}>
          <PanelTitle id='landing-hero-title'>{slide.title}</PanelTitle>
          {slide.line && <PanelLine>{slide.line}</PanelLine>}
        </div>
        <Actions $count={buttons.length}>
          {/* three ways in, one first: pickup is the button, delivery its outline, catering a link (three equal red buttons said nothing) */}
          {buttons.map(({ key, label, href, onClick }) => (
            <Button
              key={key}
              size='lg'
              appearance={key === 'catering' ? 'link' : key === 'pickup' || buttons.length === 1 ? 'solid' : 'outline'}
              color={key === 'pickup' || buttons.length === 1 ? 'primary' : 'neutral'}
              nativeButton={false}
              render={<a href={href} />}
              onClick={onClick}
            >
              {label}
            </Button>
          ))}
        </Actions>
        {count > 1 && (
          <Controls>
            <Dots role='group' aria-label={t('LANDING_HOSPITALITY_SLIDES', 'Choose a slide')}>
              {slides.map(({ title }, index) => (
                <Button
                  key={title + index}
                  type='button'
                  appearance='plain'
                  shape='icon'
                  aria-label={fill(t('LANDING_HOSPITALITY_SLIDE', 'Slide _n_'), { n: index + 1 })}
                  aria-current={index === current}
                  onClick={() => { setChosen(index); setPaused(true) }}
                >
                  <Dot $on={index === current} aria-hidden='true' />
                </Button>
              ))}
            </Dots>
            {motion && (
              <Button type='button' appearance='link' color='neutral' size='sm' onClick={() => setPaused((now) => !now)}>
                {paused ? t('LANDING_HERO_PLAY', 'Play') : t('LANDING_HERO_PAUSE', 'Pause')}
              </Button>
            )}
          </Controls>
        )}
        {entry.dialog}
      </Panel>
    </Hero>
  )
}
