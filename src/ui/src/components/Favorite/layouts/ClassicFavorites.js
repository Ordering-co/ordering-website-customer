import React from 'react'
import { useHistory, useLocation } from 'react-router-dom'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~ui/src/design-system/components/Tabs'
import { kindCount, TAB_ORDER } from '../favoritesModel'
import { KindList, kindLabel } from '../FavoriteLists'
import { Count, Panel, Section, SectionHead } from '../favoritesStyles'

/**
 * Favorites with tabs (`classic`): the tabs of the page, made real. A tablist (the arrow keys, Home and End move between
 * them) with the number of favorites of each kind; a kind with nothing saved has no tab and, with only one kind, there are no
 * tabs, only its heading. The chosen tab is in the address (`?tab=`), so going back returns to it. Without the page's `tabs`
 * section (`pages.favorites`) the page shows the first kind.
 */
export const ClassicFavorites = ({ data, kinds, removed, actions, hasLocation, showTabs }) => {
  const [, t] = useLanguage()
  const location = useLocation()
  const history = useHistory()
  const present = TAB_ORDER.filter((kind) => kinds.includes(kind) && data[kind]?.items.length > 0)
  const asked = new URLSearchParams(location.search).get('tab')
  const current = present.includes(asked) ? asked : present[0]
  const select = (kind) => {
    const params = new URLSearchParams(location.search)
    params.set('tab', kind)
    history.replace({ ...location, search: `?${params.toString()}` })
  }
  const list = (kind) => <KindList kind={kind} data={data[kind]} removed={removed} actions={actions} hasLocation={hasLocation} />
  const count = (kind) => kindCount(data[kind], removed)

  if (present.length === 0) return null
  if (present.length === 1 || !showTabs) {
    return (
      <Section data-doc-section='favorites-list' data-doc-kind={current} data-doc-state='results'>
        <SectionHead><h2>{kindLabel(t, current)}</h2><Count>{count(current)}</Count></SectionHead>
        {list(current)}
      </Section>
    )
  }
  return (
    <Tabs value={current} onValueChange={select}>
      <TabsList activateOnFocus aria-label={t('FAVORITES_TABS_LABEL', 'Kinds of favorites')}>
        {present.map((kind) => (
          <TabsTrigger key={kind} value={kind} data-doc-control='favorites-tab' data-doc-tab={kind}>
            <span>{kindLabel(t, kind)}</span>
            <Count>{count(kind)}</Count>
          </TabsTrigger>
        ))}
      </TabsList>
      {present.map((kind) => (
        <TabsContent key={kind} value={kind} data-doc-section='favorites-list' data-doc-kind={kind} data-doc-state='results'>
          <Panel>{list(kind)}</Panel>
        </TabsContent>
      ))}
    </Tabs>
  )
}

export default ClassicFavorites
