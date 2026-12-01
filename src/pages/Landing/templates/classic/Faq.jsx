import React from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { FaqList } from '~ui/src/components/Faq'
import { useStoreFaqItems } from '../../sections/Faq/useFaqItems'
import { Band, Inner, Split, Title } from './frameStyles'

/** The FAQ of the classic design: the title on the side, the questions beside it. No questions: no section. */
export const ClassicFaq = ({ store, franchise = false }) => {
  const [, t] = useLanguage()
  const items = useStoreFaqItems(store, { franchise })
  if (!items.length) return null
  return (
    <Band id='landing-faq' data-landing-section='faq' data-classic-band aria-labelledby='landing-faq-title'>
      <Inner>
        <Split $baseline>
          <Title id='landing-faq-title'>{t('LANDING_FAQ_TITLE', 'Frequently asked questions')}</Title>
          <FaqList items={items} />
        </Split>
      </Inner>
    </Band>
  )
}
