import React, { useEffect, useRef, useState } from 'react'
import { useTheme } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { scrollBehavior } from '~/utils/themeMotion'
import { galleryPhotos, useStoreLanding } from '../../useStoreLanding'
import { LandingSection } from '../../sections/shared/LandingSection'
import { GalleryNav, Track } from './styles'

// the page shows the first photos; the rest is for the menu's own information
const MAX_PHOTOS = 12
// how far a press of an arrow moves the strip: most of what is in view
const STEP = 0.8

/**
 * The photo strip ("gallery" in the design "The menu first"): the store's photos in a row that scrolls sideways (scroll
 * with a keyboard from the strip, or with its arrows), each in a box of one shape so the page does not move as they load.
 * No photos: no section.
 */
export const MenuGallery = ({ store }) => {
  const theme = useTheme()
  const [, t] = useLanguage()
  const { business } = useStoreLanding(store, ['business'])
  const track = useRef(null)
  const [edges, setEdges] = useState({ start: true, end: false })
  const photos = galleryPhotos(business.data).slice(0, MAX_PHOTOS)
  const count = photos.length

  useEffect(() => {
    const element = track.current
    if (!element) return undefined
    const sync = () => setEdges({
      start: Math.abs(element.scrollLeft) <= 2,
      end: Math.abs(element.scrollLeft) + element.clientWidth >= element.scrollWidth - 2
    })
    sync()
    element.addEventListener('scroll', sync, { passive: true })
    window.addEventListener('resize', sync)
    return () => {
      element.removeEventListener('scroll', sync)
      window.removeEventListener('resize', sync)
    }
  }, [count])

  if (!count) return null
  // a strip that reads right to left scrolls to the right to go back
  const move = (direction) => track.current?.scrollBy({ left: direction * (theme.rtl ? -1 : 1) * track.current.clientWidth * STEP, behavior: scrollBehavior(theme) })
  const alt = (index) => t('BUSINESS_PHOTO_ALT', 'Photo _number_ of _business_')
    .replace('_number_', () => index + 1)
    .replace('_business_', () => business.data.name ?? '')

  return (
    <LandingSection
      name='gallery'
      title={t('PHOTOS', 'Photos')}
      action={(
        <GalleryNav>
          <Button type='button' appearance='outline' color='neutral' shape='icon' disabled={edges.start} aria-label={t('LANDING_PHOTOS_PREVIOUS', 'Previous photos')} onClick={() => move(-1)}>
            <Icon name={theme.rtl ? 'chevronRight' : 'chevronLeft'} size='md' />
          </Button>
          <Button type='button' appearance='outline' color='neutral' shape='icon' disabled={edges.end} aria-label={t('LANDING_PHOTOS_NEXT', 'Next photos')} onClick={() => move(1)}>
            <Icon name={theme.rtl ? 'chevronLeft' : 'chevronRight'} size='md' />
          </Button>
        </GalleryNav>
      )}
    >
      <Track ref={track} tabIndex={0} role='region' aria-label={t('LANDING_PHOTOS_STRIP', 'Photos of _business_, scroll sideways').replace('_business_', business.data.name ?? '')}>
        {photos.map((photo, index) => <img key={photo.id ?? photo.file} src={photo.file} alt={alt(index)} loading='lazy' decoding='async' />)}
      </Track>
    </LandingSection>
  )
}
