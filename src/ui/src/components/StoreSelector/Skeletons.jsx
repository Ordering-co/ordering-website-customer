import React from 'react'
import Skeleton from 'react-loading-skeleton'
import 'react-loading-skeleton/dist/skeleton.css'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Chip } from '~ui/src/design-system/components/Chip'
import { PlaceControls, SearchBox } from './parts'
import { Card, Cards, Empty, Filters, Head, Page, Panel, SrOnly } from './styles'

/* The loading state of each design of the selector (components.store_selector.base.layout): the same page, heading,
   controls and cards as the content, with a placeholder where the stores will be. The order type and the address do not
   wait for the stores, so the real controls are drawn (the visitor can already set them). */

const ROWS = { cards: 6, nearest: 0, steps: 0, list_map: 4 }

// A card of a location: its lines, and the two buttons of the real card
const SkeletonCard = () => (
  <Card data-store-card='' aria-hidden='true'>
    <div className='top'><div className='name'><Skeleton inline width='60%' /></div></div>
    <p className='addr'><Skeleton inline width='80%' /></p>
    <div className='meta'><Skeleton inline width='9em' /></div>
    <div className='actions'>
      <Button tabIndex={-1} appearance='outline' color='neutral'><Skeleton width='5em' /></Button>
      <Button tabIndex={-1} appearance='outline' color='neutral'><Skeleton width='3em' /></Button>
    </div>
  </Card>
)

export const Cols = ({ count, grid }) => (
  <Cards role='presentation' $grid={grid}>
    {[...Array(count)].map((_, index) => <li key={index}><SkeletonCard /></li>)}
  </Cards>
)

/**
 * `layout`: the design (`cards`, `nearest`, `steps`, `list_map`); `ctx`: `useStoreSelector`'s and `brand`: the site's name. The
 * headings and the controls are real: they do not wait for the stores, only the cards and the nearest store do.
 */
export const StoreSelectorSkeleton = ({ layout, ctx, brand }) => {
  const [, t] = useLanguage()
  const status = <SrOnly role='status'>{t('STORE_SELECTOR_LOADING', 'Loading locations')}</SrOnly>
  const props = { 'aria-busy': 'true', 'data-doc-section': 'store-selector', 'data-layout': layout }
  if (layout === 'steps') {
    return (
      <Page {...props}>
        {status}
        <Panel aria-hidden='true' data-doc-section='store-selector-step' data-step='1'>
          <h2><Skeleton inline width='70%' /></h2>
          <div className='choices'>
            <Button size='lg' fullWidth appearance='outline' color='neutral' tabIndex={-1}><Skeleton width='6em' /></Button>
            <Button size='lg' fullWidth appearance='outline' color='neutral' tabIndex={-1}><Skeleton width='6em' /></Button>
          </div>
          <div className='acts'><Button size='lg' appearance='outline' color='neutral' tabIndex={-1}><Skeleton width='5em' /></Button></div>
        </Panel>
      </Page>
    )
  }
  if (layout === 'nearest') {
    return (
      <Page {...props}>
        {status}
        <PlaceControls ctx={ctx} />
        <Panel aria-hidden='true' data-doc-section='store-selector-nearest'>
          <p className='kicker'><Skeleton inline width='14em' /></p>
          <h2><Skeleton inline width='60%' /></h2>
          <p className='lead'><Skeleton inline width='70%' /></p>
          <div className='acts'>
            <Button size='lg' appearance='outline' color='neutral' tabIndex={-1}><Skeleton width='6em' /></Button>
            <Button size='lg' appearance='outline' color='neutral' tabIndex={-1}><Skeleton width='6em' /></Button>
          </div>
        </Panel>
      </Page>
    )
  }
  if (layout === 'list_map') {
    return (
      <Page {...props}>
        {status}
        <Head><h1>{t('STORE_SELECTOR_LOCATIONS_TITLE', 'Our locations')}</h1></Head>
        <Filters>
          <div className='search'><SearchBox value='' onChange={() => {}} disabled label={t('STORE_SELECTOR_SEARCH', 'City, address or ZIP')} /></div>
          <div className='chips'><Chip disabled>{t('STORE_SELECTOR_OPEN_NOW', 'Open now')}</Chip></div>
        </Filters>
        <PlaceControls ctx={ctx} />
        <Empty aria-hidden='true'><Skeleton inline width='14em' /></Empty>
        <Cols count={ROWS.list_map} grid />
      </Page>
    )
  }
  return (
    <Page {...props}>
      {status}
      <Head>
        <h1>{brand ? t('STORE_SELECTOR_TITLE', 'Choose your _BRAND_').replace('_BRAND_', brand) : t('STORE_SELECTOR_TITLE_NO_BRAND', 'Choose your location')}</h1>
        <p>{t('STORE_SELECTOR_SUBTITLE', 'Menu and prices are specific to each location.')}</p>
      </Head>
      <PlaceControls ctx={ctx} />
      <div aria-hidden='true'><Cols count={ROWS.cards} grid /></div>
    </Page>
  )
}
