import React from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { FaqList } from '~ui/src/components/Faq'
import { MarketplaceSection } from '../MarketplaceSection'
import { useMarketplaceFaqItems } from './useFaqItems'

/** The FAQ of the marketplace's page. No questions: no section. */
export const MarketplaceFaq = () => {
  const [, t] = useLanguage()
  const items = useMarketplaceFaqItems()
  if (!items.length) return null
  return (
    <MarketplaceSection id='landing-faq' title={t('LANDING_FAQ_TITLE', 'Frequently asked questions')}>
      <FaqList items={items} />
    </MarketplaceSection>
  )
}
