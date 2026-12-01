import React from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useStoreLanding } from '../../useStoreLanding'
import { Band, Inner, Title } from './frameStyles'
import { ClassicSkeleton } from './Frame'
import { StoryGrid, StoryText } from './dishStyles'

/**
 * The store's story (its `about` text, in paragraphs). Without it, no section: the description is the hero's line.
 * `story` replaces the store's `about` (the brand home tells the brand's story, FranchiseHome/useBrand).
 */
export const ClassicAbout = ({ store, story }) => {
  const { business } = useStoreLanding(store, ['business'])
  const [, t] = useLanguage()
  if (business.loading) return <ClassicSkeleton name='about' items={2} min='40ch' />
  const text = String(story ?? business.data?.about ?? '').trim()
  if (!text) return null

  return (
    <Band id='landing-about' data-landing-section='about' data-classic-band aria-labelledby='landing-about-title'>
      <Inner>
        <StoryGrid>
          <Title id='landing-about-title'>{t('LANDING_OUR_STORY', 'Our story')}</Title>
          <StoryText>{text.split(/\n+/).map((paragraph, index) => <p key={index}>{paragraph}</p>)}</StoryText>
        </StoryGrid>
      </Inner>
    </Band>
  )
}
