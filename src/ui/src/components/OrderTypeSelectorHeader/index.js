import React, { useRef } from 'react'
import { OrderTypeControl } from '~components/components/OrderTypeControl'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useConfig } from '~components/contexts/ConfigContext'
import { useOrder } from '~components/contexts/OrderContext'
import { getMaxPreorderDays } from '~components/utils/configHelpers'
import { Select } from '~ui/src/design-system/components/Select'

import { Option, SelectedOption, ContentOption, HeaderItem } from './styles'

import { OrderIcon } from '~ui/src/components/AddressOrderType/OrderIcon'
import { ORDER_TYPE_ICONS } from '~ui/src/components/AddressOrderType'
import { filterAllowedOrderTypes, narrowToStoreTypes, orderTypeDefinitions, orderTypeName, orderTypesAllowedFromConfigs } from '~/utils/orderTypes'
import { useStoreOrderTypes } from '~ui/src/hooks/useStoreOrderTypes'

const OrderTypeSelectorHeaderUI = (props) => {
  const {
    handleChangeOrderType,
    typeSelected,
    defaultValue,
    configTypes,
    orderTypes,
    customView,
    isFullClick
  } = props

  const [{ configs }] = useConfig()
  const [orderStatus] = useOrder()
  const [, t] = useLanguage()
  const maxPreorderDays = getMaxPreorderDays(configs, orderStatus?.options?.type)
  const isPreorderDisabled = maxPreorderDays === -1 || maxPreorderDays === 0
  const referenceElement = useRef()
  const defaultType = configTypes?.includes(typeSelected) ? null : configTypes?.[0]

  return (
    <>
      {customView
        ? <Select
              narrowCap
              aria-label={t('SERVICE_TYPE', 'Service type')}
              options={filterAllowedOrderTypes(orderTypes, configTypes)}
              defaultValue={defaultType || typeSelected || defaultValue}
              onChange={(orderType) => handleChangeOrderType(orderType)}
            />
        : <div
            className='order-type'
            style={{
              ...props.containerStyle,
              ...(isFullClick && { width: '100%', padding: 0 })
            }}
            onClick={isFullClick && props.onClick}
          >
            <HeaderItem
              ref={referenceElement}
              $clickable={!!props.onClick && !isPreorderDisabled && !isFullClick}
              onClick={isPreorderDisabled || isFullClick
                ? null
                : props.onClick}
            >
              {orderTypeName(t, orderStatus?.options?.type) || t('DELIVERY', 'Delivery')}
            </HeaderItem>
          </div>}
    </>
  )
}

// The pilot's glyphs (AddressOrderType ORDER_TYPE_ICONS); Reservation keeps its Store (not the pilot's calendar)
const SELECT_ICONS = { ...ORDER_TYPE_ICONS, 9: 'shop' }

export const OrderTypeSelectorHeader = (props) => {
  const [, t] = useLanguage()
  const [{ configs }] = useConfig()
  const storeTypes = useStoreOrderTypes()
  const icon = (name) => <OrderIcon name={name} />

  // The allowed types are the site's `order_types_allowed` unless the caller
  // gives a list. No list (undefined, or null while the caller's own config is
  // loading) is the site's: empty while the configs load, so no type that may
  // not be allowed is offered (`defaultValue` still serves meanwhile); with a
  // store chosen, narrowed to its menus' types
  const orderTypeProps = {
    ...props,
    configTypes: props.configTypes ?? narrowToStoreTypes(orderTypesAllowedFromConfigs(configs), storeTypes),
    UIComponent: OrderTypeSelectorHeaderUI,
    orderTypes: props.orderTypes || orderTypeDefinitions(t).map(({ value, text }) => ({
      value,
      content: <Option>{icon(SELECT_ICONS[value])}<ContentOption>{text}</ContentOption></Option>,
      showOnSelected: <Option>{icon(SELECT_ICONS[value])}<SelectedOption>{text}</SelectedOption></Option>
    }))
  }

  return <OrderTypeControl {...orderTypeProps} />
}
