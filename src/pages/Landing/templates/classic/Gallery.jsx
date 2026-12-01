import React from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { galleryPhotos, useStoreLanding } from '../../useStoreLanding'
import { ClassicSection, ClassicSkeleton } from './Frame'
import { mosaicLayout } from './mosaic'
import { TILE_RATIO } from './theme'
import { Mosaic, Tile } from './galleryStyles'

// the page shows the first photos; the rest is for the menu's own information
const MAX_PHOTOS = 12

/**
 * The store's photos as a mosaic with no holes (mosaic.js): one large photo and the others when the count lets it,
 * whole rows otherwise. No photos: no section.
 */
export const ClassicGallery = ({ store }) => {
  const { business } = useStoreLanding(store, ['business'])
  const [, t] = useLanguage()
  if (business.loading) return <ClassicSkeleton name='gallery' items={6} ratio={TILE_RATIO} min='10ch' />
  const all = galleryPhotos(business.data).slice(0, MAX_PHOTOS)
  const { shown, cols, lead, lone, phoneCols, phoneLead } = mosaicLayout(all.length)
  if (!shown) return null
  const photos = all.slice(0, shown)

  const alt = (index) => t('BUSINESS_PHOTO_ALT', 'Photo _number_ of _business_')
    .replace('_number_', () => index + 1)
    .replace('_business_', () => business.data.name ?? '')

  return (
    <ClassicSection name='gallery' title={t('PHOTOS', 'Photos')}>
      <Mosaic $cols={cols} $phoneCols={phoneCols} $lone={lone}>
        {photos.map((photo, index) => (
          <Tile key={photo.id ?? photo.file} $lead={lead && index === 0} $first={index === 0} $phoneLead={phoneLead} $lone={lone}>
            <img src={photo.file} alt={alt(index)} loading='lazy' />
          </Tile>
        ))}
      </Mosaic>
    </ClassicSection>
  )
}
