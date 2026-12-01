import React, { useEffect, useRef, useState } from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { SectionInner, SectionRoot, SectionTitle } from '~/pages/Landing/sections/shared/styles'
import { TitleGap } from './styles'
import { sectionText } from './text'
import { sectionVideoPoster, sectionVideoSource } from './videoSource.js'
import { VideoAction, VideoBox, VideoEmbed, VideoFile, VideoPoster } from './videoStyles'

const EmbeddedVideo = ({ src, poster, title }) => {
  const [, t] = useLanguage()
  const box = useRef(null)
  const frame = useRef(null)
  const [activated, setActivated] = useState(false)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    if (activated || !box.current || typeof window.IntersectionObserver !== 'function') return
    const observer = new window.IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting) && !box.current?.contains(document.activeElement)) setActivated(true)
    })
    observer.observe(box.current)
    return () => observer.disconnect()
  }, [activated])

  useEffect(() => {
    if (loaded && document.activeElement === box.current) frame.current?.focus()
  }, [loaded])

  const activate = () => {
    box.current?.focus({ preventScroll: true })
    setActivated(true)
  }

  return (
    <VideoBox ref={box} tabIndex={-1} data-page-video-frame=''>
      {poster && !loaded && <VideoPoster src={poster} alt='' loading='lazy' />}
      {activated
        ? (
          <VideoEmbed
            ref={frame}
            src={src}
            title={title}
            loading='lazy'
            allow='encrypted-media; picture-in-picture; fullscreen'
            allowFullScreen
            referrerPolicy='strict-origin-when-cross-origin'
            $loaded={loaded}
            aria-hidden={loaded ? undefined : true}
            tabIndex={loaded ? undefined : -1}
            onLoad={() => setLoaded(true)}
          />
          )
        : (
          <VideoAction onClick={activate}>
            <Button type='button' color='neutral'>{t('CUSTOM_PAGE_LOAD_VIDEO', 'Load video')}</Button>
          </VideoAction>
          )}
    </VideoBox>
  )
}

export const Video = ({ section }) => {
  const [, t] = useLanguage()
  const media = sectionVideoSource(section.settings?.url)
  if (!media) return null
  const { title } = sectionText(section)
  const id = `page-section-${section.id}`
  const titleId = `${id}-title`
  const name = title || t('CUSTOM_PAGE_VIDEO', 'Video')
  const poster = sectionVideoPoster(section.settings?.poster)

  return (
    <SectionRoot id={id} data-page-section='video' aria-labelledby={title ? titleId : undefined}>
      <SectionInner>
        {title && <TitleGap><SectionTitle id={titleId}>{title}</SectionTitle></TitleGap>}
        {media.kind === 'embed'
          ? <EmbeddedVideo key={media.src} src={media.src} poster={poster} title={name} />
          : (
            <VideoBox data-page-video-frame=''>
              <VideoFile src={media.src} poster={poster} controls playsInline preload='none' aria-label={name} />
            </VideoBox>
            )}
      </SectionInner>
    </SectionRoot>
  )
}
