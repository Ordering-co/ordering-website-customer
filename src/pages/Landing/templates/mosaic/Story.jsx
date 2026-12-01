import React, { useState } from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useBrand } from '../../sections/FranchiseHome'
import { brandWord, fill } from '../../sections/FranchiseHome/text'
import { useFranchiseStores } from '../../useFranchiseStores'
import { Skeleton, useMainRead } from '../editorial/Frame'
import { useStoryPhoto } from '../editorial/Story'
import { menuTotal, paragraphs } from '../editorial/text'
import { useStory } from '../editorial/useStory'
import { Title } from '../hospitality/styles'
import { Section } from './Frame'
import { Facts, Stamp, StoryGrid, StoryPhoto } from './styles'

/**
 * `about`, the brand's story (`useStory`: the site's `brand.story`, else the main store's `about`, else its short line) under
 * "Made fresh by <brand>", beside a photo (the main store's gallery, else a dish, named on a pill: `useStoryPhoto`) and the real
 * numbers of the franchise (its stores and the items of its menu, each only when it is more than one). No year is told: the
 * project has no founding date to read. Without a text there is no section; while the brand loads, a bar of the same band.
 */
export const MosaicStory = () => {
  const [, t] = useLanguage()
  const brand = useBrand()
  const { text, loading } = useStory()
  const picture = useStoryPhoto()
  const stores = useFranchiseStores().data?.length || 0
  const items = menuTotal(useMainRead('menu').data)
  // a photo that does not load closes its column up; another photo (the gallery changed) starts afresh
  const [failedSrc, setFailedSrc] = useState(null)

  if (loading) return <Skeleton name='about' tone='ink' ratio='5 / 1' />
  if (!text) return null
  const photo = picture && picture.src !== failedSrc ? picture : null
  const facts = [
    stores > 1 && { count: stores, label: t('LANDING_MOSAIC_FACT_STORES', 'stores') },
    items > 1 && { count: items, label: t('LANDING_MOSAIC_FACT_ITEMS', 'menu items') }
  ].filter(Boolean)
  return (
    <Section name='about' tone='ink'>
      <StoryGrid $media={!!photo}>
        <div>
          <Title id='landing-about-title'>{fill(t('LANDING_MOSAIC_STORY_TITLE', 'Made fresh by _brand_'), { brand: brandWord(t, brand.name) })}</Title>
          {paragraphs(text).map((paragraph, index) => <p key={index}>{paragraph}</p>)}
          {facts.length > 0 && (
            <Facts>
              {facts.map(({ count, label }) => <div key={label}><dt>{label}</dt><dd>{count}</dd></div>)}
            </Facts>
          )}
        </div>
        {photo && (
          <StoryPhoto>
            <img src={photo.src} alt='' loading='lazy' decoding='async' onError={() => setFailedSrc(photo.src)} />
            {photo.stamp && <Stamp>{photo.stamp}</Stamp>}
          </StoryPhoto>
        )}
      </StoryGrid>
    </Section>
  )
}
