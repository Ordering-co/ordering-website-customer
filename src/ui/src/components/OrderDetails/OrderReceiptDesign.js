import React from 'react'
import { useTheme } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Avatar } from '~ui/src/design-system/components/Avatar'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { ORDER_DETAILS } from '~/utils/orderTheme'
import { slotButtonOptions } from '~/utils/themeGroups'
import { ActionsSection } from './ActionsSection'
import { OrderCustomerCard, customerHasContent, orderForText } from './OrderCustomerCard'
import { EstimateText, FinishActions, OrderNotices, StepTimeline } from './designParts'
import { getDriverPlate, getDriverVehicle } from './layouts/Tracking/trackingUtils'
import { OrderProducts } from './styles'
import {
  ActionRow,
  Caption,
  Columns,
  DesignCard,
  DesignPage,
  DriverRow,
  DriverWho,
  NextBox,
  SectionTitle,
  Stack,
  StatusBand,
  StatusMark,
  StatusSub,
  StatusText,
  StatusTitle,
  TimeCard,
  TimeMeaning,
  ReceiptBody
} from './designStyles'

// The color of the status: the primary while the order goes on, the success when it is ready or done, the
// danger when it did not go through
export const statusTone = (view) => (view.terminal ? 'danger' : view.done || (view.mode === 'pickup' && view.step === 2) ? 'success' : 'primary')

/**
 * The driver of the order as a row: the photo, the name and the vehicle, and what can be done (call, message).
 * What the theme hides (`confirmation.driver.*`) is not there.
 */
export const DriverCard = ({ d }) => {
  const [, t] = useLanguage()
  const { displayDriver, show } = d
  if (!displayDriver || !show.driver) return null
  const vehicle = getDriverVehicle(displayDriver)
  const plate = show.driverPlate ? getDriverPlate(displayDriver) : null
  const meta = [vehicle, plate && `${t('PLATE', 'Plate')} ${plate}`].filter(Boolean).join(' · ')
  return (
    <DriverRow data-doc-section='order-driver'>
      <DriverWho>
        {show.driverPhoto && <Avatar variant='photo' src={displayDriver.photo} size={d.driverAvatarSize} />}
        <div>
          {show.driverName && <strong>{[displayDriver.name, displayDriver.lastname].filter(Boolean).join(' ')}</strong>}
          <span>{t('YOUR_DRIVER', 'Your driver')}{meta ? ` · ${meta}` : ''}</span>
        </div>
      </DriverWho>
      <ActionRow>
        <ActionsSection {...d.actionsSectionProps} actionType='driver' showPhone={show.driverPhone} showMessages={!d.isExternalDriver} labeled bare />
      </ActionRow>
    </DriverRow>
  )
}

/** Help, and the store's actions (go to store, message, call), each with its name. */
export const ContactActions = ({ d, grid }) => {
  const theme = useTheme()
  const [, t] = useLanguage()
  const { show } = d
  return (
    <ActionRow $grid={grid} data-doc-section='order-actions'>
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
  )
}

/** The receipt: the products with their photos, the bill and, after it, what the order earned. */
export const ReceiptCard = ({ d }) => {
  const [, t] = useLanguage()
  const count = d.order?.products?.reduce((sum, product) => sum + (Number(product?.quantity) || 1), 0) ?? 0
  return (
    <DesignCard data-doc-section='order-details-summary'>
      <SectionTitle>
        {t('YOUR_ORDER_TAB', 'Your order')}
        {count > 0 && <Caption as='span'> · {count === 1 ? t('ORDER_VIEW_ONE_ITEM', '1 item') : t('ORDER_VIEW_ITEMS', '_count_ items').replace('_count_', () => count)}</Caption>}
      </SectionTitle>
      <ReceiptBody>
        <OrderProducts orderCompleted>
          {d.productsNode}
          {d.billNode}
          {d.rewardsNode}
        </OrderProducts>
      </ReceiptBody>
    </DesignCard>
  )
}

/**
 * The order page as a status and a receipt (`components.order_details.base.template` = `receipt`): a band with
 * the status in plain words and the estimated time; then the steps with the time of each, where the order is
 * (the map and the driver, or where to pick it up), the actions with a name; and beside them the details of who
 * ordered, the receipt with photos and the invitation to create an account. It needs no map and no driver.
 */
export const OrderReceiptDesign = ({ d }) => {
  const [, t] = useLanguage()
  const { view, info, payment, show } = d
  const tone = statusTone(view)
  const delivery = view.mode === 'delivery'
  const showEstimate = (view.estimate && !show.hideEta) || (view.done && view.doneTime)
  const showSteps = !view.terminal && !show.hideProgress
  const whereTitle = delivery ? t('DELIVERY_TAB', 'Delivery') : t('PICKUP_ADDRESS', 'Pickup Address')
  const driver = delivery && !view.done && !view.terminal && d.displayDriver && show.driver
  const showMap = d.mapNode && !view.done && !view.terminal
  // where it is picked up is said here (with the directions); the delivery address is the customer's details'
  const addressLines = (delivery ? [] : [info.storeName, info.pickupPoint]).filter(Boolean)
  const showDirections = !delivery && show.directions && info.pickupPoint
  const showWhere = !view.terminal && (showMap || driver || addressLines.length > 0)

  return (
    <DesignPage data-doc-section='order-details-receipt'>
      <StatusBand $tone={tone} data-doc-section='order-status'>
        <StatusText>
          <StatusMark $tone={tone} aria-hidden='true'><Icon name={view.terminal ? 'close' : 'check'} /></StatusMark>
          <Caption>{[info.storeName, d.orderLabel].filter(Boolean).join(' · ')}</Caption>
          <StatusTitle>{view.title}</StatusTitle>
          {view.subtitle && <StatusSub>{view.subtitle}</StatusSub>}
          {info.name && <StatusSub><strong>{orderForText(t, info.name)}</strong></StatusSub>}
        </StatusText>
        {showEstimate && (
          <TimeCard>
            <EstimateText view={view} tone={tone} hideDate={show.hideDate} />
            <TimeMeaning>
              <strong>{view.done ? (delivery ? t('ORDER_VIEW_STEP_DELIVERED', 'Delivered') : t('ORDER_VIEW_STEP_PICKED_UP', 'Picked up')) : d.estimateLabel}</strong>
              {!show.hideDeliveryType && d.orderTypeText}
            </TimeMeaning>
          </TimeCard>
        )}
      </StatusBand>

      <Columns>
        <Stack>
          <OrderNotices d={d} />
          {d.pinNode}
          {(d.finish.showReview || d.finish.showReorder) && (
            <DesignCard>
              <FinishActions theme={d.theme} {...d.finish} />
            </DesignCard>
          )}
          {showSteps && (
            <DesignCard data-doc-section='order-steps'>
              <SectionTitle>{view.done ? t('ORDER_VIEW_HOW_IT_WENT', 'How it went') : t('ORDER_VIEW_WHATS_NEXT', 'What comes next')}</SectionTitle>
              <StepTimeline view={view} />
              {!view.done && view.next && <NextBox>{view.next}</NextBox>}
            </DesignCard>
          )}
          {showWhere && (
            <DesignCard data-doc-section='order-where'>
              <SectionTitle>{whereTitle}</SectionTitle>
              <Stack>
                {showMap && d.mapNode}
                {driver && <DriverCard d={d} />}
                {addressLines.length > 0 && (
                  <Caption as='p'>{addressLines.map((line) => <span key={line} style={{ display: 'block' }}>{line}</span>)}</Caption>
                )}
                {showDirections && (
                  <ActionRow>
                    <div>
                      <Button
                        type='button'
                        {...slotButtonOptions(d.theme, ORDER_DETAILS, 'directions', { color: 'primary', appearance: 'outline', size: 'md' })}
                        onClick={d.onDirections}
                      >
                        <Icon name='signpost' aria-hidden='true' />
                        {t('GET_DIRECTIONS', 'Get Directions')}
                      </Button>
                    </div>
                  </ActionRow>
                )}
              </Stack>
            </DesignCard>
          )}
          {!view.done && <ContactActions d={d} grid />}
        </Stack>

        <Stack>
          {customerHasContent(info, payment, false) && (
            <DesignCard>
              <OrderCustomerCard info={info} payment={payment} mode={view.mode} showName={false} showPlace={delivery || !addressLines.length} />
            </DesignCard>
          )}
          <ReceiptCard d={d} />
          {d.inviteNode}
          {view.done && <ContactActions d={d} grid />}
        </Stack>
      </Columns>
    </DesignPage>
  )
}
