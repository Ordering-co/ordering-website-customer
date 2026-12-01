import React, { useState } from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { ChevronIcon } from '~ui/src/styles/Chevron'
import { OrderProducts } from './styles'
import { ActionsSection } from './ActionsSection'
import { OrderCustomerCard, customerHasContent, orderForText } from './OrderCustomerCard'
import { EstimateText, FinishActions, OrderNotices, StepSegments } from './designParts'
import { DriverCard, statusTone } from './OrderReceiptDesign'
import {
  ActionRow,
  Caption,
  FoldName,
  FoldRow,
  FoldTotal,
  LiveMap,
  LivePage,
  MapBox,
  MapPlaceholder,
  NextLine,
  PickupCode,
  ReceiptBody,
  Sheet,
  SheetTime,
  StatusSub,
  StatusTitle,
  toneText
} from './designStyles'
import { useTheme } from 'styled-components'
import { ORDER_DETAILS } from '~/utils/orderTheme'
import { slotButtonOptions } from '~/utils/themeGroups'

/**
 * The order page as live tracking (`components.order_details.base.template` = `live`): the map on top (from the
 * wide cut, a column beside) and a sheet over it with the time, the status, the four steps, the driver (or, for
 * a pickup, the name and number to say at the counter), who ordered, and the order folded in a row. Without a
 * map (no key, the theme hides it, a pickup far from any route) the sheet is a card in a centered column and
 * says the same.
 */
export const OrderLiveDesign = ({ d }) => {
  const theme = useTheme()
  const [, t] = useLanguage()
  const { view, info, payment, show } = d
  const [open, setOpen] = useState(false)
  const tone = statusTone(view)
  const delivery = view.mode === 'delivery'
  const hasMap = !!d.mapNode && !view.terminal
  const showEstimate = (view.estimate && !show.hideEta) || (view.done && view.doneTime)
  const driver = delivery && !view.done && !view.terminal && d.displayDriver && show.driver
  const readyPickup = !delivery && view.step === 2 && !view.terminal
  const count = d.order?.products?.reduce((sum, product) => sum + (Number(product?.quantity) || 1), 0) ?? 0

  return (
    <LivePage $map={hasMap} data-doc-section='order-details-live'>
      {hasMap && (
        <LiveMap>
          <MapBox>
            <MapPlaceholder data-map-placeholder='' aria-hidden='true'><Icon name='geoAlt' /></MapPlaceholder>
            {d.mapNode}
          </MapBox>
        </LiveMap>
      )}
      <Sheet $map={hasMap} data-doc-section='order-status'>
        <div>
          <Caption>{[info.storeName, d.orderLabel].filter(Boolean).join(' · ')}</Caption>
          {showEstimate && (
            <SheetTime>
              <EstimateText view={view} tone={tone} hideDate={show.hideDate} />
              <Caption as='span'>{view.done ? '' : d.estimateLabel}</Caption>
            </SheetTime>
          )}
          <StatusTitle style={{ color: toneText(theme, tone) }}>{view.title}</StatusTitle>
          {view.subtitle && <StatusSub>{view.subtitle}</StatusSub>}
        </div>
        {info.name && <NextLine><strong>{orderForText(t, info.name)}</strong></NextLine>}
        {!show.hideProgress && <StepSegments view={view} labels={false} />}
        {!view.done && view.next && <NextLine>{view.next}</NextLine>}
        <OrderNotices d={d} />
        {d.pinNode}

        {driver && <DriverCard d={d} />}
        {readyPickup && (
          <PickupCode data-doc-section='order-pickup-code'>
            <Caption>{info.pickupName ? t('ORDER_VIEW_PICKUP_SAY_NAME', 'Say this name at the counter') : t('ORDER_VIEW_PICKUP_SAY_NUMBER', 'Say this number at the counter')}</Caption>
            <strong>{info.pickupName || d.orderLabel}</strong>
          </PickupCode>
        )}
        {!delivery && !view.done && !view.terminal && show.directions && info.pickupPoint && (
          <ActionRow>
            <div>
              <Button
                type='button'
                {...slotButtonOptions(theme, ORDER_DETAILS, 'directions', { color: 'primary', appearance: 'outline', size: 'md' })}
                onClick={d.onDirections}
              >
                <Icon name='signpost' aria-hidden='true' />
                {t('GET_DIRECTIONS', 'Get Directions')}
              </Button>
            </div>
          </ActionRow>
        )}

        <FinishActions theme={d.theme} {...d.finish} />

        {customerHasContent(info, payment, false) && <OrderCustomerCard info={info} payment={payment} mode={view.mode} showName={false} />}

        <div>
          <FoldRow>
            <Button type='button' appearance='plain' fullWidth aria-expanded={open} onClick={() => setOpen((value) => !value)} data-doc-control='order-fold'>
              <Icon name='bag' aria-hidden='true' />
              <FoldName>
                {t('YOUR_ORDER_TAB', 'Your order')}
                {count > 0 && ` · ${count === 1 ? t('ORDER_VIEW_ONE_ITEM', '1 item') : t('ORDER_VIEW_ITEMS', '_count_ items').replace('_count_', () => count)}`}
                {d.orderLabel && ` · ${d.orderLabel}`}
              </FoldName>
              <FoldTotal>{d.totalText}</FoldTotal>
              <ChevronIcon kind='disclose' open={open} />
            </Button>
          </FoldRow>
          {open && (
            <ReceiptBody data-doc-section='order-details-summary'>
              <OrderProducts orderCompleted>
                {d.productsNode}
                {d.billNode}
                {d.rewardsNode}
              </OrderProducts>
            </ReceiptBody>
          )}
        </div>

        <ActionRow data-doc-section='order-actions'>
          <ActionsSection {...d.actionsSectionProps} actionType='business' showPhone={show.businessPhone} showMessages={show.businessMessages} labeled bare />
          {show.help && (
            <div>
              <Button
                type='button'
                {...slotButtonOptions(theme, ORDER_DETAILS, 'help', { color: 'neutral', appearance: 'outline', size: 'md', layout: 'multiline' })}
                onClick={d.onHelp}
              >
                <Icon name='lifeBuoy' aria-hidden='true' />
                {t('HELP', 'Help')}
              </Button>
            </div>
          )}
        </ActionRow>

        {d.inviteNode}
      </Sheet>
    </LivePage>
  )
}
