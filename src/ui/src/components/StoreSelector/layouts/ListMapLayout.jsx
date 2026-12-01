import React, { useState } from 'react'
import { Chip } from '~ui/src/design-system/components/Chip'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~ui/src/design-system/components/Tabs'
import { useWindowSize } from '~ui/hooks/useWindowSize'
import { Notices } from '../Notices'
import { LocationsList, LocationsMap, PlaceControls, SearchBox, countLabel } from '../parts'
import { filterStores } from '../storeSelection'
import { Empty, Filters, Head, ListTitle, Page, Split, WIDE_MIN } from '../styles'

/**
 * `list_map`: "Our locations" with a search, "Open now" and the order type; the count and its order; the list on the
 * left and the map on the right from 1024 px, a List / Map switch under it. A delivery that does not reach some
 * locations lists them after the ones that do, as pickup only.
 * `page` (`/locations`, implementation notes): every location, with no order type or place to ask and no notices; `linkOf(store)` links each name to its own page.
 * The map exists only there: a still map costs a request per visit, so the selector anywhere else (the site's home,
 * the "choose a store" dialog) is the same list without it, in the columns of `cards`, with no List / Map switch.
 */
export const ListMapLayout = ({ ctx, brand, page = false, linkOf }) => {
  const { t, plan } = ctx
  const { width } = useWindowSize()
  const [query, setQuery] = useState('')
  const [openNow, setOpenNow] = useState(false)
  const split = !(typeof width === 'number' && width < WIDE_MIN)
  const withMap = page
  const filter = { query, openNow }
  const primary = filterStores(plan.primary, filter)
  const secondary = filterStores(plan.secondary, filter)
  const pins = [...primary, ...secondary]
  const count = countLabel(t, pins.length, ctx.language)

  const list = (
    <>
      {primary.length > 0 && (
        <LocationsList stores={primary} now={ctx.now} grid={!withMap} rememberedId={ctx.rememberedId} highlightId={plan.highlightId} onOrder={ctx.order} linkOf={linkOf} label={t('STORE_SELECTOR_LOCATIONS', 'Locations')} />
      )}
      {secondary.length > 0 && (
        <>
          <ListTitle>{t('STORE_SELECTOR_PICKUP_ONLY_TITLE', 'Pickup only')}</ListTitle>
          <LocationsList stores={secondary} now={ctx.now} grid={!withMap} rememberedId={ctx.rememberedId} pickupOnlyIds={new Set(secondary.map((store) => store.id))} onOrder={ctx.order} linkOf={linkOf} label={t('STORE_SELECTOR_PICKUP_ONLY_LIST', 'Pickup only')} />
        </>
      )}
      {!pins.length && !plan.noDelivery && !plan.needsAddress && <Empty>{t('STORE_SELECTOR_NO_MATCH', 'No location matches your search.')}</Empty>}
    </>
  )

  return (
    <Page data-doc-section={page ? 'locations-page' : 'store-selector'} data-layout='list_map'>
      <Head>
        <h1>{t('STORE_SELECTOR_LOCATIONS_TITLE', 'Our locations')}</h1>
      </Head>
      <Filters>
        <div className='search'>
          <SearchBox value={query} onChange={setQuery} stores={[...filterStores(plan.primary, { openNow }), ...filterStores(plan.secondary, { openNow })]} label={t('STORE_SELECTOR_SEARCH', 'City, address or ZIP')} />
        </div>
        <div className='chips'>
          <Chip selected={openNow} onClick={() => setOpenNow((value) => !value)}>{t('STORE_SELECTOR_OPEN_NOW', 'Open now')}</Chip>
        </div>
      </Filters>
      {!page && <PlaceControls ctx={ctx} />}
      {!page && <Notices ctx={ctx} brand={brand} listed={plan.primary} />}
      <Empty role='status'>
        {ctx.point && !plan.needsAddress ? t('STORE_SELECTOR_COUNT_SORTED', '_COUNT_ · sorted by distance').replace('_COUNT_', count) : count}
      </Empty>
      {!withMap && list}
      {withMap && split && <Split><div>{list}</div><div><LocationsMap stores={pins} /></div></Split>}
      {withMap && !split && (
        <Tabs defaultValue='list'>
          <TabsList aria-label={t('STORE_SELECTOR_VIEW', 'View')}>
            <TabsTrigger value='list'>{t('STORE_SELECTOR_TAB_LIST', 'List')}</TabsTrigger>
            <TabsTrigger value='map'>{t('STORE_SELECTOR_TAB_MAP', 'Map')}</TabsTrigger>
          </TabsList>
          <TabsContent value='list'>{list}</TabsContent>
          <TabsContent value='map'><LocationsMap stores={pins} /></TabsContent>
        </Tabs>
      )}
    </Page>
  )
}
