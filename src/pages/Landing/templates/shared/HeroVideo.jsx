import React, { useRef, useState } from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { HeroMediaControls, HeroMediaOverlay, HeroVideoFrame } from './heroMediaStyles'
import { useHeroPlayback } from './useHeroPlayback'

export default function HeroVideo (props) {
  const allowed = useHeroPlayback({ video: true })
  return allowed ? <PlayingHeroVideo {...props} /> : null
}

function PlayingHeroVideo ({ src, poster }) {
  const [, t] = useLanguage()
  const element = useRef(null)
  const [failed, setFailed] = useState(false)
  const [shown, setShown] = useState(false)
  const [paused, setPaused] = useState(false)
  if (failed) return null

  return (
    <>
      <HeroMediaOverlay $visible={shown} $video>
        <HeroVideoFrame
          ref={element} src={src} poster={poster} autoPlay={!paused} muted loop playsInline
          aria-hidden='true'
          onPlaying={() => setShown(true)} onError={() => setFailed(true)}
        />
      </HeroMediaOverlay>
      {shown && (
        <HeroMediaControls role='group' aria-label={t('LANDING_HERO_VIDEO_CONTROLS', 'Hero video')}>
          <Button type='button' color='neutral' onClick={() => {
            if (paused) {
              element.current.play().then(() => setPaused(false)).catch(() => {})
            } else {
              element.current.pause()
              setPaused(true)
            }
          }}>
            {paused ? t('LANDING_HERO_PLAY', 'Play') : t('LANDING_HERO_PAUSE', 'Pause')}
          </Button>
        </HeroMediaControls>
      )}
    </>
  )
}
