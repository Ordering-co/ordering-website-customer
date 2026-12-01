import React, { useState } from 'react'
import { Button } from '~ui/src/design-system/components/Button'
import { LazyDialog } from '~ui/src/components/Overlay/lazyOverlay'
import { LocationsList, PlaceControls, SearchBox } from './parts'
import { filterStores } from './storeSelection'
import { DialogBody } from './styles'

// The stores a visitor sees before "See all": the nearest ones
export const NEAREST_COUNT = 5

/**
 * "Change store": the window (a bottom sheet on a phone) of the `nearest` and `steps` designs. A search over the
 * stores and the nearest five; "See all N locations" lists every one that matches (with five or fewer there is no such
 * button). `ctx` is `useStoreSelector`'s; `startAll` opens it with every store listed.
 */
export const ChangeStoreDialog = ({ ctx, open, onClose, startAll = false }) => {
  const { t, plan } = ctx
  const [query, setQuery] = useState('')
  const [all, setAll] = useState(startAll)
  // what the visitor can choose from: who delivers first, then the rest; with no delivery, every store
  const pool = plan.noDelivery ? plan.ordered : [...plan.primary, ...plan.secondary]
  const matches = filterStores(pool, { query })
  const everything = all || startAll
  const shown = everything ? matches : matches.slice(0, NEAREST_COUNT)
  const onlyPickup = new Set(plan.secondary.map((store) => store.id))
  return (
    <LazyDialog open={open} onClose={onClose} title={t('STORE_SELECTOR_CHANGE_STORE_TITLE', 'Change store')} size='md' phone='sheet'>
      <DialogBody data-doc-section='store-selector-change-store'>
        <PlaceControls ctx={ctx} />
        <SearchBox value={query} onChange={setQuery} stores={pool} label={t('STORE_SELECTOR_SEARCH', 'City, address or ZIP')} />
        {shown.length > 0
          ? (
            <LocationsList
              stores={shown}
              now={ctx.now}
              grid={false}
              rememberedId={ctx.rememberedId}
              pickupOnlyIds={onlyPickup}
              onOrder={(store, options) => { onClose(); ctx.order(store, options) }}
              label={t('STORE_SELECTOR_LOCATIONS', 'Locations')}
            />
            )
          : <p>{t('STORE_SELECTOR_NO_MATCH', 'No location matches your search.')}</p>}
        {!everything && matches.length > NEAREST_COUNT && (
          <Button appearance='outline' color='neutral' className='more' onClick={() => setAll(true)} data-doc-control='store-selector-see-all'>
            {t('STORE_SELECTOR_SEE_ALL', 'See all _COUNT_ locations').replace('_COUNT_', String(matches.length))}
          </Button>
        )}
      </DialogBody>
    </LazyDialog>
  )
}
