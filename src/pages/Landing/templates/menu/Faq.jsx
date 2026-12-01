import React from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { FaqList } from '~ui/src/components/Faq'
import { useStoreFaqItems } from '../../sections/Faq/useFaqItems'
import { LandingSection } from '../../sections/shared/LandingSection'

/** The FAQ of the design "The menu first": a section of the page like the others. No questions: no section. */
export const MenuFaq = ({ store, franchise = false }) => {
  const [, t] = useLanguage()
  const items = useStoreFaqItems(store, { franchise })
  if (!items.length) return null
  return (
    <LandingSection name='faq' title={t('LANDING_FAQ_TITLE', 'Frequently asked questions')}>
      <FaqList items={items} />
    </LandingSection>
  )
}
