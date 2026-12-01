import React, { useMemo } from 'react'
import { useTheme } from 'styled-components'
import { loadStripe } from '@stripe/stripe-js/pure'
import { Elements } from '@stripe/react-stripe-js'

import { ErrorMessage } from './styles'

import { StripeElementsForm as StripeElementsFormController } from '~components/components/StripeElementsForm'
import { useLanguage } from '~components/contexts/LanguageContext'
import { CardForm } from '~ui/src/components/CardForm'
import { StripeMethodForm } from '~ui/src/components/StripeMethodForm'
import { stripeAppearance } from '~ui/src/design-system/lib/sdkStyle'
import { themeFonts } from '~/utils/appTheme'

/**
 * Elements gets the active theme and the body font used by Stripe's iframes.
 * Individual card elements get their Style options in CardForm.
 */
export const stripeElementsOptions = (theme) => {
  if (!theme?.css) return undefined
  const options = { appearance: stripeAppearance(theme) }
  const href = themeFonts(theme).body?.href
  if (typeof href === 'string' && href.startsWith('https://')) options.fonts = [{ cssSrc: href }]
  return options
}

const StripeElementsFormUI = (props) => {
  const {
    publicKey,
    handleSource,
    businessId,
    requirements,
    onNewCard,
    toSave,
    onCancel,
    paymethod,
    cart,
    handlePlaceOrder,
    methodsPay,
    cartGroup
  } = props
  const [, t] = useLanguage()
  const theme = useTheme()
  const stripe = useMemo(() => publicKey ? loadStripe(publicKey) : null, [publicKey])
  const elementsOptions = useMemo(() => stripeElementsOptions(theme), [theme])
  return (
    <>
      {publicKey
        ? (
        <Elements stripe={stripe} options={elementsOptions}>
          {methodsPay?.includes(paymethod)
            ? (
            <StripeMethodForm
              cart={cart}
              cartGroup={cartGroup}
              handleSource={handleSource}
              onNewCard={onNewCard}
              toSave={toSave}
              requirements={requirements}
              businessId={businessId}
              handleCancel={onCancel}
              paymethod={paymethod}
              handlePlaceOrder={handlePlaceOrder}
            />
              )
            : (
            <CardForm
              handleSource={handleSource}
              onNewCard={onNewCard}
              toSave={toSave}
              isSplitForm
              requirements={requirements}
              businessId={businessId}
              cardsGateway={props.cardsGateway}
              handleCancel={onCancel}
              businessIds={props.businessIds}
            />
              )}
        </Elements>
          )
        : (
        <ErrorMessage>{t('SOMETHING_WRONG', 'Something is wrong!')}</ErrorMessage>
          )}
    </>
  )
}

export const StripeElementsForm = (props) => {
  const stripeElementsFormProps = {
    ...props,
    UIComponent: StripeElementsFormUI
  }
  return <StripeElementsFormController {...stripeElementsFormProps} />
}
