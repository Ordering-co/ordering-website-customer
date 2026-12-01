import React, { useState } from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useFranchiseStores } from '../../useFranchiseStores'
import { Skeleton } from '../editorial/Frame'
import { useStoryPhoto } from '../editorial/Story'
import { paragraphs } from '../editorial/text'
import { useStory } from '../editorial/useStory'
import { Band, Facts, StoryGrid, StoryPhoto, StoryText, StoryTitle, Wrap } from './styles'
import { groupsOf, splitHeadline } from './text'

/**
 * `about`, the brand's story (`useStory`: the site's `brand.story`, else the main store's `about`, else its short line) in
 * paragraphs under a large title with its last word in the accent, beside a rounded photo (the gallery's, else a dish's), and the
 * real figures of the franchise under it: how many shops and, when the addresses tell counties, how many. Without a text there is no
 * section; while the brand loads it is a bar of the same band.
 */
export const PartyStory = () => {
  const [, t] = useLanguage()
  const { text, loading } = useStory()
  const picture = useStoryPhoto()
  const stores = useFranchiseStores()
  // a photo that does not load closes its column up; another photo (the gallery changed) starts afresh
  const [failedSrc, setFailedSrc] = useState(null)

  if (loading) return <Skeleton name='about' ratio='5 / 1' />
  if (!text) return null
  const photo = picture && picture.src !== failedSrc ? picture : null
  const [start, last] = splitHeadline(t('LANDING_EDITORIAL_STORY_TITLE', 'Our story'))
  const shops = stores.data?.length || 0
  const counties = groupsOf(stores.data).filter(({ key }) => key !== 'all' && key !== 'elsewhere').length

  return (
    <Band id='landing-about' data-landing-section='about' aria-labelledby='landing-about-title' $tone='paper'>
      <Wrap>
      <StoryGrid $photo={!!photo}>
        {photo && <StoryPhoto src={photo.src} alt='' loading='lazy' decoding='async' onError={() => setFailedSrc(photo.src)} />}
        <StoryText>
          <StoryTitle id='landing-about-title'>{start}{last && <span>{last}</span>}</StoryTitle>
          {paragraphs(text).map((paragraph, index) => <p key={index}>{paragraph}</p>)}
          {shops > 0 && (
            <Facts>
              <div><dt>{t('LANDING_PARTY_PROOF_SHOPS', 'shops')}</dt><dd>{shops}</dd></div>
              {counties > 0 && <div><dt>{t('LANDING_PARTY_COUNTIES', 'counties')}</dt><dd>{counties}</dd></div>}
            </Facts>
          )}
        </StoryText>
      </StoryGrid>
      </Wrap>
    </Band>
  )
}
