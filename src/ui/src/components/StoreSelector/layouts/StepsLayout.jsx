import React, { useEffect, useRef, useState } from 'react'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { ChangeStoreDialog } from '../ChangeStoreDialog'
import { Notices } from '../Notices'
import { AllLocations, LocationDenied, LocationsList, PlaceControls, canOrderFrom } from '../parts'
import { Page, Panel } from '../styles'
import { useDirectEntry } from '../useStoreSelector'

// The pickup result lists the nearest locations before "See all"
export const NEAREST_SHOWN = 3

const withValue = (text, token, value) => text.replace(token, value)

const Back = ({ onClick, t }) => (
  <Button className='back' appearance='ghost' color='neutral' onClick={onClick} data-doc-control='store-selector-back'>
    <Icon name='arrowLeft' aria-hidden='true' />
    {t('STORE_SELECTOR_BACK', 'Back')}
  </Button>
)

/**
 * `steps`: three steps in one panel. 1 "How do you want your order?" (Delivery or Pickup), 2 the address (or "Use my
 * location" for a pickup), 3 the result: a delivery that one location serves goes straight to its menu, several give
 * the nearest of them ("Change store" to pick another); a pickup lists the nearest three, "See all N locations" and
 * "Start order here". A visitor that arrives with a delivery address starts at the result. A pickup with no point (no
 * location, no address) continues to the full list of locations by city, with a search. Each step moves the focus to its heading.
 */
export const StepsLayout = ({ ctx, brand }) => {
  const { t, plan, delivery, hasAddress } = ctx
  const choices = [ctx.deliveryType != null && 'delivery', ctx.pickupType != null && 'pickup'].filter(Boolean)
  // the first step is decided once (a saved delivery address starts at the result) and kept in `ctx`: choosing Delivery
  // gives the order an address to ask about, the selector shows its skeleton and this design is drawn again
  const first = delivery && hasAddress ? 3 : choices.length > 1 ? 1 : 2
  const setStep = ctx.moveStep
  const panel = useRef(null)
  const step = ctx.step ?? first
  useEffect(() => { if (ctx.step == null) ctx.setStep(first) }, [])
  const [changing, setChanging] = useState(false)
  useEffect(() => {
    if (!ctx.stepMoved.current) return
    ctx.stepMoved.current = false
    ;(panel.current?.querySelector('[data-step-heading]') || panel.current)?.focus()
  }, [step])
  // Delivery's one store is entered when the result is reached, not before the visitor asked for it; a franchise's only store, always
  useDirectEntry(plan.direct, ctx.enter, step === 3 || ctx.stores.length === 1)

  const choose = (type) => ctx.setType(type)
  // a pickup needs no place: without one it lists every location
  const canContinue = delivery ? hasAddress : true
  const pickupPlace = ctx.address || (ctx.geo.status === 'granted' ? t('STORE_SELECTOR_YOUR_LOCATION', 'your location') : '')

  let content
  if (step === 1) {
    content = (
      <Panel ref={panel} tabIndex={-1} data-doc-section='store-selector-step' data-step='1'>
        <h2 tabIndex={-1} data-step-heading=''>{t('STORE_SELECTOR_STEP_TYPE', 'How do you want your order?')}</h2>
        <div className='choices' role='group' aria-label={t('STORE_SELECTOR_STEP_TYPE', 'How do you want your order?')}>
          {ctx.deliveryType != null && (
            <Button size='lg' fullWidth layout='multiline' appearance={delivery ? 'solid' : 'outline'} color={delivery ? 'primary' : 'neutral'} aria-pressed={delivery} onClick={() => choose(ctx.deliveryType)} data-doc-control='store-selector-type-delivery'>
              <span className='choice-text'>
                {t('STORE_SELECTOR_TYPE_DELIVERY', 'Delivery')}
                <span className='sub'>{t('STORE_SELECTOR_TYPE_DELIVERY_SUB', 'To your door')}</span>
              </span>
            </Button>
          )}
          {ctx.pickupType != null && (
            <Button size='lg' fullWidth layout='multiline' appearance={!delivery ? 'solid' : 'outline'} color={!delivery ? 'primary' : 'neutral'} aria-pressed={!delivery} onClick={() => choose(ctx.pickupType)} data-doc-control='store-selector-type-pickup'>
              <span className='choice-text'>
                {t('STORE_SELECTOR_TYPE_PICKUP', 'Pickup')}
                <span className='sub'>{t('STORE_SELECTOR_TYPE_PICKUP_SUB', 'Grab it at a location')}</span>
              </span>
            </Button>
          )}
        </div>
        <div className='acts'>
          <Button size='lg' onClick={() => setStep(2)} data-doc-control='store-selector-continue'>{t('STORE_SELECTOR_CONTINUE', 'Continue')}</Button>
        </div>
      </Panel>
    )
  } else if (step === 2) {
    content = (
      <Panel ref={panel} tabIndex={-1} data-doc-section='store-selector-step' data-step='2'>
        {choices.length > 1 && <Back onClick={() => setStep(1)} t={t} />}
        <h2 tabIndex={-1} data-step-heading=''>{delivery ? t('STORE_SELECTOR_STEP_ADDRESS', 'Delivery address') : t('STORE_SELECTOR_STEP_PLACE', 'Where are you?')}</h2>
        <PlaceControls ctx={ctx} type={false} />
        {ctx.geo.status === 'denied' && <LocationDenied ctx={ctx} />}
        <div className='acts'>
          <Button size='lg' disabled={!canContinue} onClick={() => setStep(3)} data-doc-control='store-selector-continue'>{t('STORE_SELECTOR_CONTINUE', 'Continue')}</Button>
        </div>
      </Panel>
    )
  } else if (!delivery && !ctx.point) {
    content = (
      <Panel ref={panel} tabIndex={-1} data-doc-section='store-selector-step' data-step='3' data-all='true'>
        <Back onClick={() => setStep(2)} t={t} />
        <Notices ctx={ctx} brand={brand} listed={plan.primary} />
        <h2 tabIndex={-1} data-step-heading=''>{t('STORE_SELECTOR_ALL_LOCATIONS', 'All locations')}</h2>
        <AllLocations ctx={ctx} />
      </Panel>
    )
  } else {
    const shown = plan.primary.slice(0, NEAREST_SHOWN)
    // a closed location with scheduling off cannot be started from here: the card says when it opens and has "Call"
    const start = plan.assigned && canOrderFrom(plan.assigned, ctx.preorder) ? plan.assigned : null
    content = (
      <Panel ref={panel} tabIndex={-1} data-doc-section='store-selector-step' data-step='3'>
        <Back onClick={() => setStep(2)} t={t} />
        <Notices ctx={ctx} brand={brand} listed={plan.primary} />
        {!plan.noDelivery && !plan.needsAddress && shown.length > 0 && (
          <>
            <h2 tabIndex={-1} data-step-heading=''>
              {delivery
                ? t('STORE_SELECTOR_RESULT_DELIVERY', 'Delivering to you')
                : pickupPlace ? withValue(t('STORE_SELECTOR_RESULT_CLOSEST_TO', 'Closest to _PLACE_'), '_PLACE_', pickupPlace) : t('STORE_SELECTOR_RESULT_CLOSEST', 'Closest to you')}
            </h2>
            <LocationsList stores={delivery && plan.assigned ? [plan.assigned] : shown} now={ctx.now} grid={false} rememberedId={ctx.rememberedId} withOrder={!start} onOrder={ctx.order} label={t('STORE_SELECTOR_LOCATIONS', 'Locations')} />
            <div className='acts'>
              {(!delivery || ctx.stores.length > 1) && (
                <Button size='lg' appearance='outline' color='neutral' aria-haspopup='dialog' onClick={() => setChanging(true)} data-doc-control='store-selector-see-all'>
                  {delivery
                    ? t('STORE_SELECTOR_CHANGE_STORE_TITLE', 'Change store')
                    : withValue(t('STORE_SELECTOR_SEE_ALL', 'See all _COUNT_ locations'), '_COUNT_', String(plan.primary.length))}
                </Button>
              )}
              {start && <Button size='lg' onClick={() => ctx.order(start)} data-doc-control='store-selector-start'>{t('STORE_SELECTOR_START_HERE', 'Start order here')}</Button>}
            </div>
          </>
        )}
      </Panel>
    )
  }
  return (
    <Page data-doc-section='store-selector' data-layout='steps'>
      {content}
      <ChangeStoreDialog ctx={ctx} open={changing} onClose={() => setChanging(false)} startAll={!delivery} />
    </Page>
  )
}
