import React from 'react'
import { FaqList } from '~ui/src/components/Faq'
import { useStoreFaqItems } from '../../sections/Faq/useFaqItems'
import { useText } from './parts'
import { Band, FaqBody, Headline, Wrap } from './styles'

/** The FAQ of the magazine: its headline and the questions in the heading font, across the measure. No questions: no section. */
export const MagazineFaq = ({ store, franchise = false }) => {
  const t = useText()
  const items = useStoreFaqItems(store, { franchise })
  if (!items.length) return null
  return (
    <Band id='landing-faq' data-landing-section='faq' aria-labelledby='landing-faq-title'>
      <Wrap>
        <Headline id='landing-faq-title'>{t('LANDING_FAQ_TITLE', 'Frequently asked questions')}</Headline>
        <FaqBody>
          <FaqList items={items} variant='editorial' />
        </FaqBody>
      </Wrap>
    </Band>
  )
}
