import React, { useCallback } from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { SearchField } from '~ui/src/components/SearchScreen'
import { matchesTerm } from '~ui/src/components/SearchScreen/match'

const MATCH_MAX = 3

/**
 * The search field of the store lists : it opens the full-screen search. The suggestions are the stores
 * already loaded whose name has the term (three at most; one applies its name as the search); «See results (n)» counts
 * them only when the list is complete, since the search also finds stores by their dishes and more pages may exist.
 * Enter or the button applies the term to the list through `onSearch`; the X of the field removes it.
 */
export const StoreSearchField = ({ businesses, hasMore, scope = 'stores', ...props }) => {
  const [, t] = useLanguage()
  const matching = useCallback((term) => (businesses || []).filter((business) => business?.name && matchesTerm(business.name, term)), [businesses])
  const suggest = useCallback((term) => [{
    title: t('SEARCH_PAGE_GROUP_STORES', 'Stores'),
    items: matching(term).slice(0, MATCH_MAX).map((business) => ({ key: `store-${business.id}`, label: business.name, image: business.logo, imageDark: business.logo_dark, storeLogo: true, icon: 'store' }))
  }], [matching, t])
  const count = useCallback((term) => (hasMore ? null : matching(term).length || null), [matching, hasMore])
  return <SearchField scope={scope} suggest={suggest} count={count} {...props} />
}
