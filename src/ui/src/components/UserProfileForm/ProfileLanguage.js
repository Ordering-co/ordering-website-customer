import React from 'react'
import Skeleton from 'react-loading-skeleton'
import 'react-loading-skeleton/dist/skeleton.css'
import { useLanguage } from '~components/contexts/LanguageContext'
import { LanguageSelectorList } from '~ui/src/components/LanguageSelectorList'
import { useEnabledLanguages } from '~ui/src/hooks/useEnabledLanguages'
import { LanguageNote, LanguageSkeleton } from './recordStyles'

// The language the customer chooses . It always draws the choice: the list while the site has more than
// one language (picking one switches the store's language, as the header's selector does), a line saying so when it
// has one, a skeleton while it is not known. It never falls to the account's form, which is what the view did before.
export const ProfileLanguage = () => {
  const [, t] = useLanguage()
  const { loading, hasMultiple } = useEnabledLanguages()
  if (loading) {
    return (
      <LanguageSkeleton role='status' aria-label={t('LOADING', 'Loading...')}>
        <Skeleton count={4} />
      </LanguageSkeleton>
    )
  }
  if (!hasMultiple) {
    return <LanguageNote>{t('PROFILE_ONE_LANGUAGE', 'This store is available in one language only.')}</LanguageNote>
  }
  return <LanguageSelectorList />
}
