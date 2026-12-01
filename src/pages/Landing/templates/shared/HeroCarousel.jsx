import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { HeroMediaControls, HeroMediaCounter, HeroMediaImage, HeroMediaOverlay } from './heroMediaStyles'
import { useHeroPlayback } from './useHeroPlayback'

const ROTATION_INTERVAL = 5000

export default function HeroCarousel ({ slides }) {
  const [languageState, t] = useLanguage()
  const rtl = !!languageState?.language?.rtl
  const [first] = slides
  const [shown, setShown] = useState(first)
  const [requested, setRequested] = useState(first)
  const [failed, setFailed] = useState([])
  const [paused, setPaused] = useState(false)
  const [hovered, setHovered] = useState(false)
  const allowsMotion = useHeroPlayback()
  const available = useMemo(() => slides.filter((url) => !failed.includes(url)), [slides, failed])
  const count = available.length
  const index = available.indexOf(shown)
  const rotating = allowsMotion && !paused && !hovered && count > 1

  const select = useCallback((url) => {
    setRequested(url)
    // The first frame is already loaded and remains under the carousel.
    if (url === first) setShown(first)
  }, [first])

  useEffect(() => {
    if (!rotating || requested !== shown) return
    const timer = window.setTimeout(() => select(available[(index + 1) % count]), ROTATION_INTERVAL)
    return () => window.clearTimeout(timer)
  }, [rotating, requested, shown, available, index, count, select])

  if (count < 2) return null

  const move = (delta) => {
    setPaused(true)
    select(available[(index + delta + count) % count])
  }

  return (
    <>
      {[...new Set([shown, requested])].filter((url) => url !== first).map((url) => (
        <HeroMediaOverlay key={url} $visible={shown === url}>
          <HeroMediaImage
            src={url}
            alt=''
            decoding='async'
            onLoad={() => setShown(url)}
            onError={() => {
              setFailed((urls) => [...urls, url])
              setRequested(shown)
            }}
          />
        </HeroMediaOverlay>
      ))}
      <HeroMediaControls
        role='group'
        aria-label={t('LANDING_HERO_PHOTOS', 'Hero photos')}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={(event) => {
          if (event.target.matches(':focus-visible')) setPaused(true)
        }}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
          event.preventDefault()
          move((event.key === 'ArrowRight') !== rtl ? 1 : -1)
        }}
      >
        {allowsMotion && (
          <Button type='button' color='neutral' onClick={() => setPaused((value) => !value)}>
            {paused ? t('LANDING_HERO_PLAY', 'Play') : t('LANDING_HERO_PAUSE', 'Pause')}
          </Button>
        )}
        <Button
          type='button' shape='icon' color='neutral'
          aria-label={t('LANDING_HERO_PREVIOUS', 'Previous photo')}
          onClick={() => move(-1)}
        >
          <Icon name={rtl ? 'chevronRight' : 'chevronLeft'} />
        </Button>
        <HeroMediaCounter aria-live={rotating ? 'off' : 'polite'} dir='ltr'>{index + 1} / {count}</HeroMediaCounter>
        <Button
          type='button' shape='icon' color='neutral'
          aria-label={t('LANDING_HERO_NEXT', 'Next photo')}
          onClick={() => move(1)}
        >
          <Icon name={rtl ? 'chevronLeft' : 'chevronRight'} />
        </Button>
      </HeroMediaControls>
    </>
  )
}
