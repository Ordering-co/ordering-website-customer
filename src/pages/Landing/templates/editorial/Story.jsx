import React, { useState } from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { pickLeadDish } from '../../landingReads'
import { useMainStore } from '../../useFranchiseStores'
import { galleryPhotos, useStoreLanding } from '../../useStoreLanding'
import { Skeleton, useMainRead } from './Frame'
import { Stamp, Story, StoryPhoto, StoryText, StoryTitle } from './styles'
import { paragraphs, photoOf } from './text'
import { useStory } from './useStory'

/**
 * The picture of the story: a photo of the main store's gallery, else the lead dish of its menu (named on a stamp);
 * null when there is neither.
 */
export const useStoryPhoto = () => {
  const { store } = useMainStore()
  const { business } = useStoreLanding(store, ['business'])
  const { data: menu } = useMainRead('menu')
  const photo = galleryPhotos(business.data)[0]?.file
  if (photo) return { src: photo }
  const dishes = (menu || []).flatMap((category) => category.dishes)
  const dish = pickLeadDish(dishes.filter((item) => item.image))
  return dish ? { src: photoOf([dish]), stamp: dish.name } : null
}

/**
 * `about`, the brand's story (`useStory`: the site's `brand.story`, else the main store's `about`, else its short line), in paragraphs under a large
 * title, beside a photo (the gallery's, else a dish's). Without a text there is no section; while the brand loads it
 * is a bar of the same band.
 */
export const EditorialStory = () => {
  const [, t] = useLanguage()
  const { text: story, loading } = useStory()
  const picture = useStoryPhoto()
  // a photo that does not load closes its column up; another photo (the gallery changed) starts afresh
  const [failedSrc, setFailedSrc] = useState(null)

  if (loading) return <Skeleton name='about' ratio='5 / 1' />
  if (!story) return null
  const photo = picture && picture.src !== failedSrc ? picture : null
  return (
    <Story id='landing-about' data-landing-section='about' aria-labelledby='landing-about-title' $photo={!!photo}>
      <StoryText>
        <StoryTitle id='landing-about-title'>{t('LANDING_EDITORIAL_STORY_TITLE', 'Our story')}</StoryTitle>
        {paragraphs(story).map((paragraph, index) => <p key={index}>{paragraph}</p>)}
      </StoryText>
      {photo && (
        <StoryPhoto>
          <img src={photo.src} alt='' loading='lazy' decoding='async' onError={() => setFailedSrc(photo.src)} />
          {photo.stamp && <Stamp>{photo.stamp}</Stamp>}
        </StoryPhoto>
      )}
    </Story>
  )
}
