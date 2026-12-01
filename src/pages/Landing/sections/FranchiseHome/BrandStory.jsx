import React from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { LandingSection, LandingSkeleton } from '../shared/LandingSection'
import { StoryText } from './styles'
import { useBrand } from './useBrand'

/**
 * The brand's story as a section of its own ("Our story"): the site's `brand.story`, else the main store's `about`, in
 * paragraphs. It is what the design `menu` paints for `about` on the brand home (that design has no story of its own);
 * without a text there is no section, and while the brand loads it is a bar of the same band.
 */
export const BrandStory = () => {
  const [, t] = useLanguage()
  const { story, loading } = useBrand()
  if (loading) return <LandingSkeleton name='about' items={1} min='40ch' ratio='5 / 1' />
  if (!story) return null
  return (
    <LandingSection name='about' title={t('LANDING_OUR_STORY', 'Our story')}>
      <StoryText>{story.split(/\n+/).map((paragraph, index) => <p key={index}>{paragraph}</p>)}</StoryText>
    </LandingSection>
  )
}
