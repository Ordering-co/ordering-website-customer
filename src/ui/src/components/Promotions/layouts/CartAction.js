import React from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { getTraduction } from '~ui/utils'
import { offerCode } from '../offerFacts'
import { offerCartStatus, replacesApplied } from '../CartOffers'
import { Notice } from '../partsStyles'
import { ActionBox } from './couponStyles'

const sameId = (a, b) => a != null && b != null && String(a) === String(b)

// The server's own words for why it refused, in the customer's language (the way the rest of the site translates an API error)
const ServerReason = ({ text }) => <>{getTraduction(text) || text}</>

const ServerReasons = ({ reason }) => (
  <>
    {(Array.isArray(reason) ? reason : [reason]).filter((text) => typeof text === 'string' && text).map((text) => (
      <span key={text}><ServerReason text={text} /> </span>
    ))}
  </>
)

/**
 * What the customer can do with this offer in their cart, and what is true of it now: the cart's answer in a line, and
 * "Apply to your cart" / "Replace" / "Remove" for a code offer. Applied is only ever what the cart says (it follows the
 * response), never the click; a refusal shows the server's reason. Without a cart there is nothing here (the code is
 * copied from the offer itself).
 */
export const CartAction = ({ offer, cartApi, onRemoved }) => {
  const [, t] = useLanguage()
  const [{ parsePrice }] = useUtils()
  const status = offerCartStatus(offer, cartApi)
  if (!status) return null

  const code = offerCode(offer)
  const applying = sameId(cartApi.applyingId, offer.id)
  const removing = sameId(cartApi.removingId, offer.id)
  const busy = Boolean(cartApi.applyingId || cartApi.removingId)
  const feedback = cartApi.feedback && sameId(cartApi.feedback.offerId, offer.id) && !cartApi.feedback.ok ? cartApi.feedback : null
  // the cart's own copy of the offer says whether it stacks, as `apply` reads it (CartOffers)
  const replace = replacesApplied({ ...offer, ...cartApi.offers.get(String(offer.id)) }, cartApi.cart)

  const line = {
    ok: { tone: 'success', icon: 'check', text: t('PROMO_CART_QUALIFIES', 'Your cart meets its conditions.') },
    applied: { tone: 'success', icon: 'check', text: t('PROMO_APPLIED_TO_CART', 'Applied to your cart.') },
    short: { tone: 'muted', icon: 'infoCircle', text: t('PROMO_CART_SHORT', '_amount_ more to reach the minimum order.').replace('_amount_', parsePrice(status.missing)) },
    not_met: { tone: 'muted', icon: 'infoCircle', text: t('OFFER_REQUIREMENTS_NOT_MET', "This cart doesn't meet this offer's requirements yet.") },
    other_store: { tone: 'muted', icon: 'infoCircle', text: t('PROMO_CART_OTHER_STORE', 'Not available at _store_, the store of your cart.').replace('_store_', cartApi.cart.business?.name || '') },
    checking: { tone: 'muted', icon: 'infoCircle', text: t('PROMO_CART_CHECKING', 'Checking your cart…') },
    unknown: null
  }[status.kind]

  return (
    <ActionBox data-doc-section='promotion-cart-action'>
      {line && (
        <Notice $tone={line.tone}>
          <Icon name={line.icon} aria-hidden='true' />
          <span>{line.text}</span>
        </Notice>
      )}
      {code && status.kind === 'ok' && (
        <Button
          type='button'
          data-doc-control='promotion-apply'
          data-offer={offer.id}
          color='primary'
          appearance={replace ? 'outline' : 'solid'}
          size='md'
          busy={applying}
          disabled={busy && !applying}
          aria-label={replace
            ? t('PROMO_REPLACE_WITH', 'Replace the applied offer with _code_').replace('_code_', code)
            : t('PROMO_APPLY_TO_CART_NAMED', 'Apply _offer_ to your cart').replace('_offer_', offer.name)}
          onClick={() => cartApi.apply(offer)}
        >
          {applying ? t('APPLYING', 'Applying...') : replace ? t('REPLACE', 'Replace') : t('PROMO_APPLY_TO_CART', 'Apply to your cart')}
        </Button>
      )}
      {status.kind === 'applied' && (
        <Button
          type='button'
          data-doc-control='promotion-remove'
          appearance='outline'
          color='danger'
          size='md'
          busy={removing}
          disabled={busy && !removing}
          aria-label={t('PROMO_REMOVE_NAMED', 'Remove _offer_ from your cart').replace('_offer_', offer.name)}
          onClick={async () => { if (await cartApi.remove(offer)) onRemoved?.(offer) }}
        >
          {removing ? t('REMOVING', 'Removing...') : t('REMOVE', 'Remove')}
        </Button>
      )}
      {feedback && (
        <Notice $tone='danger' role='alert'>
          <Icon name='warning' aria-hidden='true' />
          <span>
            {feedback.reason
              ? <ServerReasons reason={feedback.reason} />
              : feedback.action === 'apply'
                ? t('PROMO_APPLY_FAILED', "We couldn't apply this offer. Try again.")
                : t('PROMO_REMOVE_FAILED', "We couldn't remove this offer. Try again.")}
          </span>
        </Notice>
      )}
    </ActionBox>
  )
}
