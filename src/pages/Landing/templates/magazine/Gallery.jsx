import React from 'react'
import { usePageSections } from '~ui/hooks/usePageSections'
import { galleryPhotos, useStoreLanding } from '../../useStoreLanding'
import { splitGallery } from './facts'
import { useText } from './parts'
import { Band, GalleryGrid, GalleryHead, GalleryItem, Headline, Wrap } from './styles'

// the page shows the first photos
const MAX_PHOTOS = 12

// A grid that fills without holes whatever the number of photos: a lead photo that spans the rows, `cols` columns for
// the rest, and the last photo taking what a short row leaves (wide) or the width of the row of two (narrow)
const gridOf = (count) => {
  const rest = count - 1
  const cols = rest >= 5 ? 3 : rest >= 2 ? 2 : 1
  return { cols, rows: Math.max(1, Math.ceil(rest / cols)), shortWide: rest % cols, shortNarrow: rest % 2 }
}

/** `gallery` of the magazine: a lead photo and a grid that closes without holes. No photos: no section. */
export const MagazineGallery = ({ store }) => {
  const t = useText()
  const { business } = useStoreLanding(store, ['business'])
  const { isVisible } = usePageSections('landing')
  const data = business.data
  const { gallery } = splitGallery(galleryPhotos(data).map((photo) => photo.file), { logo: data?.logo, aboutShown: isVisible('about') })
  const photos = gallery.slice(0, MAX_PHOTOS)
  if (!data || !photos.length) return null

  const { cols, rows, shortWide, shortNarrow } = gridOf(photos.length)
  const alt = (index) => t('BUSINESS_PHOTO_ALT', 'Photo _number_ of _business_', { number: index + 1, business: data.name ?? '' })
  return (
    <Band id='landing-gallery' data-landing-section='gallery' aria-labelledby='landing-gallery-title'>
      <Wrap><GalleryHead><Headline id='landing-gallery-title'>{t('LANDING_FROM_THE_KITCHEN', 'From the kitchen')}</Headline></GalleryHead></Wrap>
      <GalleryGrid data-count={photos.length} style={{ '--cols': cols, '--rows': rows }}>
        {photos.map((photo, index) => {
          const last = index === photos.length - 1 && index > 0
          const style = {
            ...(last && shortWide ? { '--span-wide': cols - shortWide + 1 } : {}),
            ...(last && shortNarrow ? { '--span-narrow': 2 } : {})
          }
          return (
            <GalleryItem key={photo} data-lead={index === 0} data-wide-last={last && !!shortNarrow} style={style}>
              <img src={photo} alt={alt(index)} loading='lazy' decoding='async' />
            </GalleryItem>
          )
        })}
      </GalleryGrid>
    </Band>
  )
}
