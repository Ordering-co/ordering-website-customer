import React, { useCallback } from 'react'
import { useUtils } from '~components/contexts/UtilsContext'
import { SearchField as SearchScreenField } from '~ui/src/components/SearchScreen'
import { markParts, suggestionsFor } from '../searchModel'
import { Mark } from '../searchStyles'

// A text with the part that matches the term marked
export const Marked = ({ text, term }) => markParts(text, term).map((part, index) => (part.match ? <Mark key={index}>{part.text}</Mark> : <React.Fragment key={index}>{part.text}</React.Fragment>))

// The suggestions only know the stores and dishes already loaded, so a number of them would not be the results' count:
// `null` keeps the screen from saying "Nothing matches" and from promising a figure; it offers «Search “term”»
const unknownCount = () => null

/**
 * The search field of the page: it opens the full-screen search (SearchScreen, implementation notes). The screen suggests, from
 * the first letter, the stores (one opens its page), dishes (one searches its name) and store types (one applies the
 * type) already loaded; empty, it brings the last searches (the original key of this browser) and the popular types.
 * Enter or «Search» applies the term to the page's results; the X of the field removes it.
 * `m` is the model of `useSearchModel`.
 */
export const SearchField = ({ m }) => {
  const [{ optimizeImage }] = useUtils()
  const { t, inputTerm, apply, clearSearch, pickType, onBusinessClick, businessesSearchList, types, popular, loading, failed, retry, recentsApi } = m
  const businesses = businessesSearchList?.businesses

  const suggest = useCallback((term) => {
    const thumb = (url) => (url ? (optimizeImage ? optimizeImage(url, 'h_100,c_limit') : url) : undefined)
    const found = suggestionsFor({ term, businesses, types })
    const stores = found.filter((item) => item.kind === 'store').map(({ business }) => ({ key: `store-${business.id}`, label: business.name, image: thumb(business.logo), imageDark: thumb(business.logo_dark), storeLogo: true, icon: 'store', term: business.name, onSelect: () => onBusinessClick?.(business) }))
    const dishes = found.filter((item) => item.kind === 'dish').map(({ business, dish }) => ({ key: `dish-${business.id}-${dish.id}`, label: dish.name, sub: business.name, image: thumb(dish.image), term: dish.name }))
    const kinds = found.filter((item) => item.kind === 'type').map(({ type }) => ({ key: `type-${type.id}`, label: type.name, icon: 'tag', onSelect: () => pickType(type) }))
    return [
      { title: t('SEARCH_PAGE_GROUP_STORES', 'Stores'), items: stores },
      { title: t('SEARCH_PAGE_GROUP_DISHES', 'Dishes'), items: dishes },
      { title: t('SEARCH_PAGE_GROUP_TYPES', 'Types'), items: kinds }
    ]
  }, [businesses, types, t, onBusinessClick, pickType, optimizeImage])

  // with no store loaded yet the suggestions are not there: say so (and offer to ask again) instead of "nothing matches"
  const status = businesses?.length ? 'ready' : loading ? 'loading' : failed ? 'error' : 'ready'

  return (
    <SearchScreenField
      dataDocControl='business-search-term'
      placeholder={t('SEARCH_PAGE_PLACEHOLDER', 'Search stores and dishes')}
      search={inputTerm}
      onSearch={(value) => (value ? apply(value) : clearSearch())}
      onOpenChange={(open) => { if (!open) recentsApi.reload() }}
      suggest={suggest}
      count={unknownCount}
      popular={popular.map((type) => type.name)}
      status={status}
      onRetry={retry}
    />
  )
}
