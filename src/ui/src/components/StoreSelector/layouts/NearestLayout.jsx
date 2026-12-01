import React, { useState } from 'react'
import { useUtils } from '~components/contexts/UtilsContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Dot } from '~ui/src/design-system/components/Dot'
import { Icon } from '~ui/src/design-system/components/Icon'
import { ChangeStoreDialog } from '../ChangeStoreDialog'
import { Notices } from '../Notices'
import { AllLocations, PlaceControls, canOrderFrom, orderLabel, useStoreStatus } from '../parts'
import { telHref } from '../storeSelection'
import { Page, Panel } from '../styles'

const withValue = (text, token, value) => text.replace(token, value)

// "Open · until 9 pm" of a store, with a dot for open or closed
const Status = ({ store, now }) => {
  const status = useStoreStatus(store, now)
  return status ? <span className='status'><Dot color={status.open ? 'success' : 'muted'} />{status.text}</span> : null
}

const startLabel = (store, t) => (store.isOpen ? t('STORE_SELECTOR_START_ORDER', 'Start order') : orderLabel(store, { t }))

/**
 * `nearest`: one bar, the nearest location ("Your nearest {brand} · 1.2 mi": name, address, hours, "Start order" and
 * "Change store"). "Change store" opens the window with a search and the five nearest. A nearest location that takes
 * phone orders only says so, offers the nearest that takes them online and keeps "Call" at hand. A pickup without a point
 * to measure from (no location, no address) lists every location by city, with a search, and invites to give the address.
 */
export const NearestLayout = ({ ctx, brand }) => {
  const { t, plan, now } = ctx
  const [{ parseDistance }] = useUtils()
  const [changing, setChanging] = useState(false)
  const nearest = plan.nearest
  const name = brand || t('STORE_SELECTOR_LOCATION', 'location')
  const distance = nearest?.distance != null ? ` · ${parseDistance(nearest.distance)}` : ''
  const tel = nearest ? telHref(nearest) : null
  const hasPoint = !!ctx.point
  const orderable = nearest ? canOrderFrom(nearest, ctx.preorder) : false
  const body = (() => {
    if (plan.noDelivery || plan.needsAddress) return null
    if (!hasPoint) {
      return (
        <Panel data-doc-section='store-selector-nearest' data-all={ctx.delivery ? undefined : 'true'}>
          <h2>{ctx.delivery ? t('STORE_SELECTOR_WHERE', 'Where should we look?') : t('STORE_SELECTOR_ALL_LOCATIONS', 'All locations')}</h2>
          <p className='lead'>{t('STORE_SELECTOR_WHERE_BODY', 'Enter your address or use your location to find the nearest location.')}</p>
          {!ctx.delivery && <AllLocations ctx={ctx} />}
        </Panel>
      )
    }
    if (!nearest) return null
    return (
      <Panel data-doc-section='store-selector-nearest'>
        <p className='kicker'>
          {nearest.online
            ? withValue(plan.nearestOpenOnly ? t('STORE_SELECTOR_NEAREST_OPEN', 'Your nearest open _BRAND_') : t('STORE_SELECTOR_NEAREST', 'Your nearest _BRAND_'), '_BRAND_', name) + distance
            : withValue(t('STORE_SELECTOR_NEAREST_PHONE', 'Your nearest _BRAND_ takes phone orders only'), '_BRAND_', name) + distance}
        </p>
        <h2>{nearest.name}</h2>
        {nearest.address && <p className='lead'>{nearest.address}</p>}
        <div className='lead'><Status store={nearest} now={now} /></div>
        <div className='acts'>
          {orderable && (
            <Button size='lg' onClick={() => ctx.order(nearest)} data-doc-control='store-selector-start'>{startLabel(nearest, t)}</Button>
          )}
          {!nearest.online && plan.alternative && canOrderFrom(plan.alternative, ctx.preorder) && (
            <Button size='lg' onClick={() => ctx.order(plan.alternative)} data-doc-control='store-selector-start'>
              {withValue(t('STORE_SELECTOR_START_AT', 'Start order at _NAME_'), '_NAME_', plan.alternative.name)}
            </Button>
          )}
          {!orderable && tel && (
            <Button size='lg' appearance='outline' color='neutral' nativeButton={false} render={<a href={tel} />} data-doc-control='store-selector-call'>
              <Icon name='phone' aria-hidden='true' />
              {t('STORE_SELECTOR_CALL', 'Call')}
            </Button>
          )}
          <Button size='lg' appearance='outline' color='neutral' aria-haspopup='dialog' onClick={() => setChanging(true)} data-doc-control='store-selector-change-store'>
            {t('STORE_SELECTOR_CHANGE_STORE_TITLE', 'Change store')}
          </Button>
        </div>
      </Panel>
    )
  })()
  return (
    <Page data-doc-section='store-selector' data-layout='nearest'>
      <PlaceControls ctx={ctx} />
      <Notices ctx={ctx} brand={brand} listed={plan.primary} />
      {body}
      <ChangeStoreDialog ctx={ctx} open={changing} onClose={() => setChanging(false)} />
    </Page>
  )
}
