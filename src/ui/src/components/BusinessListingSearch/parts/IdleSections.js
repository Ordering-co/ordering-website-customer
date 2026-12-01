import React from 'react'
import { useSession } from '~components/contexts/SessionContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Chip } from '~ui/src/design-system/components/Chip'
import { Icon } from '~ui/src/design-system/components/Icon'
import { HighestRated } from '~ui/src/components/HighestRated'
import { MyOrders } from '~ui/src/components/MyOrders'
import { PageBanner } from '~ui/src/components/PageBanner'
import { HightestRatedWrapper } from '../styles'
import { RecentList, Section, SectionHead, TypeGrid } from '../searchStyles'
import { typeLabel } from './Results'
import { withValue } from '../searchModel'

/**
 * What the page offers before anything is typed or filtered, in the order the theme gives its sections
 * (`pages.business_search`): the promotion banners, the highest rated and the sponsored stores, and the stores the
 * customer ordered from before. Once there is a term or a filter they are gone, so the results start at the top.
 */
export const IdleSections = ({ m }) => {
  const { t, sections, setTopVisible, franchiseId, propsToFetch, businessUrlTemplate, onBusinessClick, businessesSearchList, onRedirectPage, onProductRedirect } = m
  const [{ auth }] = useSession()
  if (!m.idle || m.anyFilter || m.isShowMap) return null
  return (
    <>
      {sections.render({
        promo_banners: () => <PageBanner position='web_business_listing' isHorizontal />,
        highest_rated: () => !franchiseId && (
          <HightestRatedWrapper>
            <HighestRated
              propsToFetch={propsToFetch}
              initialOrderByValue='rating'
              onBusinessClick={onBusinessClick}
              disabledCities
              businessUrlTemplate={businessUrlTemplate}
            />
          </HightestRatedWrapper>
        ),
        featured: () => !franchiseId && (
          <HightestRatedWrapper>
            <HighestRated
              scrollId='featured'
              title={t('TOP_BUSINESSES', 'Top Businesses')}
              titleAs='h1'
              onVisibleChange={setTopVisible}
              description={t('TOP_BUSINESSES_DESCRIPTION', 'Sponsored')}
              propsToFetch={propsToFetch}
              isFeatured
              onBusinessClick={onBusinessClick}
              disabledCities
              businessUrlTemplate={businessUrlTemplate}
            />
          </HightestRatedWrapper>
        ),
        previous_orders: () => auth && (
          <MyOrders
            isFromBusinessListingSearch
            hideOrders
            businessesSearchList={businessesSearchList}
            onRedirectPage={onRedirectPage}
            onProductRedirect={onProductRedirect}
            onBusinessClick={onBusinessClick}
            businessUrlTemplate={businessUrlTemplate}
          />
        )
      })}
    </>
  )
}

/** The last searches as a list (design `dishes`, before typing): each one repeats it, its ✕ forgets it, "Clear" forgets all. */
export const RecentBlock = ({ m }) => {
  const { t, recents, recentsApi, submit } = m
  return (
    <Section aria-labelledby='search-recents-title' data-doc-section='business-search-recents'>
      <SectionHead>
        <h2 id='search-recents-title'>{t('SEARCH_PAGE_RECENT', 'Recent searches')}</h2>
        {recents.length > 0 && <Button appearance='link' size='sm' onClick={recentsApi.clear}>{t('CLEAR', 'Clear')}</Button>}
      </SectionHead>
      {recents.length === 0
        ? <p>{t('SEARCH_PAGE_RECENT_NONE', 'Your last searches will show up here.')}</p>
        : (
          <RecentList>
            {recents.map((query) => (
              <li key={query}>
                <Button appearance='ghost' color='neutral' align='start' onClick={() => submit(query)}>
                  <Icon name='clockHistory' aria-hidden='true' />
                  {query}
                </Button>
                <Button shape='icon' size='sm' appearance='ghost' color='neutral' aria-label={withValue(t('SEARCH_PAGE_REMOVE_RECENT', 'Remove _term_ from recent searches'), 'term', query)} onClick={() => recentsApi.remove(query)}>
                  <Icon name='closeX' aria-hidden='true' />
                </Button>
              </li>
            ))}
          </RecentList>
          )}
    </Section>
  )
}

/** The store types of the project as chips: one press shows the stores of that type */
export const TypesBlock = ({ m }) => {
  const { t, types, pickType, filters } = m
  const list = types.filter((type) => type?.id != null && type.enabled !== false)
  if (list.length === 0) return null
  return (
    <Section aria-labelledby='search-types-title' data-doc-section='business-search-types'>
      <SectionHead><h2 id='search-types-title'>{t('SEARCH_PAGE_BY_TYPE', 'By type')}</h2></SectionHead>
      <TypeGrid>
        {list.map((type) => (
          <Chip key={type.id} selected={filters?.business_types?.includes(type.id)} onClick={() => pickType(type)}>{typeLabel(t, type)}</Chip>
        ))}
      </TypeGrid>
    </Section>
  )
}
