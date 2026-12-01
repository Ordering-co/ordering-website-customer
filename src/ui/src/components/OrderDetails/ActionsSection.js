import React from 'react'
import { ActionsBlock, OrderActionCell } from './styles'

import { Icon } from '~ui/src/design-system/components/Icon'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'

export const ActionsSection = (props) => {
  const {
    actionType,
    order,
    handleBusinessRedirect,
    businessData,
    unreadAlert,
    setOpenMessages,
    readMessages,
    setUnreadAlert,
    showPhone,
    showMessages,
    labeled,
    bare
  } = props

  const [, t] = useLanguage()

  const phoneEntity = order?.[actionType] || (actionType === 'driver' ? order?.external_driver : null)
  const phoneNumber = phoneEntity?.phone || phoneEntity?.cellphone
  const showPhoneButton = !!(showPhone && phoneEntity && phoneNumber)

  const handleOpenMessages = (data) => {
    setOpenMessages(data)
    readMessages()
    if (order?.unread_count > 0) {
      data.business
        ? setUnreadAlert({ ...unreadAlert, business: false })
        : setUnreadAlert({ ...unreadAlert, driver: false })
    }
    window.scrollTo(0, 0)
  }

  const openStore = () => handleBusinessRedirect(businessData?.slug)
  const openMessages = () => handleOpenMessages({ driver: actionType === 'driver', business: actionType === 'business' })
  const callPhone = () => window.open(`tel:${phoneNumber}`)

  // The icon-only actions (store, messages, phone) are icon buttons of the
  // theme (neutral outline, md), labelled for assistive tech. `labeled`: the
  // same actions with their name beside the icon (the order page's designs); in a row of equal columns a name that
  // does not fit goes to a second line (`multiline`), never over the next button
  const actionProps = labeled
    ? { type: 'button', color: 'neutral', appearance: 'outline', size: 'md', layout: 'multiline' }
    : { type: 'button', shape: 'icon', color: 'neutral', appearance: 'outline', size: 'md' }
  const names = {
    store: t('GO_TO_STORE', 'Go to store'),
    messages: actionType === 'driver' ? t('ORDER_VIEW_MESSAGE_DRIVER', 'Message the driver') : t('ORDER_VIEW_MESSAGE_STORE', 'Message the store'),
    phone: actionType === 'driver' ? t('CALL_DRIVER', 'Call driver') : t('ORDER_VIEW_CALL', 'Call')
  }
  const content = (icon, name) => labeled
    ? <><Icon name={icon} aria-hidden='true' />{name}</>
    : <Icon name={icon} aria-hidden='true' />
  // `bare`: the actions are cells of the caller's row, not a block of their own
  const Wrapper = bare ? React.Fragment : ActionsBlock
  const label = (name) => labeled ? {} : { 'aria-label': name }
  return (
    <Wrapper {...(bare ? {} : { actionType })}>
      {actionType === 'business' && (
        <OrderActionCell>
          <Button
            {...actionProps}
            {...label(names.store)}
            onClick={openStore}
          >
            {content('store', names.store)}
          </Button>
        </OrderActionCell>
      )}
      {showMessages && (
        <OrderActionCell>
          <Button
            {...actionProps}
            data-doc-control={`order-message-${actionType}`}
            {...label(labeled ? names.messages : t('MESSAGES', 'Messages'))}
            onClick={openMessages}
          >
            {content('message', names.messages)}
          </Button>
        </OrderActionCell>
      )}
      {showPhoneButton && (
        <OrderActionCell>
          <Button
            {...actionProps}
            {...label(actionType === 'driver' ? t('CALL_DRIVER', 'Call driver') : t('PHONE', 'Phone'))}
            onClick={callPhone}
          >
            {content('phone', names.phone)}
          </Button>
        </OrderActionCell>
      )}
    </Wrapper>
  )
}
