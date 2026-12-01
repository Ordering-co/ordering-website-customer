import React, { lazy, Suspense, useState } from 'react'
import { HeroMediaBox, HeroMediaImage } from './heroMediaStyles'

// A missing enhancement chunk leaves the first frame and the order links usable.
const HeroCarousel = import.meta.env.SSR ? null : lazy(() => import('./HeroCarousel.jsx').catch(() => ({ default: () => null })))
const HeroVideo = import.meta.env.SSR ? null : lazy(() => import('./HeroVideo.jsx').catch(() => ({ default: () => null })))

/**
 * The store's media in a block of its own, beside or above the text.
 * SSR and the app's first render share the photo. Motion and its controls
 * mount inside the reserved box, after the first image has loaded.
 */
export const LandingHeroMedia = ({
  photo, ratio = '4 / 3', eager = false, onFail, mediaStyle = 'image', slides, video, fallbackPhoto, ...rest
}) => {
  const [loaded, setLoaded] = useState(null)
  const [failed, setFailed] = useState([])
  const available = slides?.filter((url) => !failed.includes(url))
  const configured = slides ? available[0] : photo
  const first = [configured, fallbackPhoto].find((url) => url && !failed.includes(url))
  if (!first && !video) return null

  const interactive = !import.meta.env.SSR && (!first || loaded === first)
  const enhanced = mediaStyle !== 'image'
  return (
    <HeroMediaBox {...rest} $ratio={ratio} $enhanced={enhanced} data-hero-style={mediaStyle}>
      {first && (
        <HeroMediaImage
          key={first}
          src={first}
          alt=''
          loading={eager ? 'eager' : 'lazy'}
          fetchpriority={eager ? 'high' : undefined}
          decoding='async'
          onLoad={enhanced ? () => setLoaded(first) : undefined}
          onError={() => {
            setFailed([...failed, first])
            if (!video && ![...(available || []), fallbackPhoto].some((url) => url && url !== first && !failed.includes(url))) onFail?.()
          }}
        />
      )}
      {interactive && (
        <Suspense fallback={null}>
          {available?.length > 1 && <HeroCarousel key={first} slides={available} />}
          {video && <HeroVideo key={video} src={video} poster={first} />}
        </Suspense>
      )}
    </HeroMediaBox>
  )
}
