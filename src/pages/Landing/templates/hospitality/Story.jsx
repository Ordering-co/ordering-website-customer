import React from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Skeleton } from '../editorial/Frame'
import { paragraphs } from '../editorial/text'
import { useStory } from '../editorial/useStory'
import { Section } from './Frame'
import { StoryIn, Title } from './styles'

/**
 * `about`, the brand's story (`useStory`: the site's `brand.story`, else the main store's `about`, else its short line) as one
 * centered paragraph under its title. No text: no section; while the brand loads, a bar of the same band.
 */
export const HospitalityStory = () => {
  const [, t] = useLanguage()
  const { text, loading } = useStory()
  if (loading) return <Skeleton name='about' ratio='5 / 1' />
  if (!text) return null
  return (
    <Section name='about'>
      <StoryIn>
        <Title id='landing-about-title'>{t('LANDING_EDITORIAL_STORY_TITLE', 'Our story')}</Title>
        {paragraphs(text).map((paragraph, index) => <p key={index}>{paragraph}</p>)}
      </StoryIn>
    </Section>
  )
}
