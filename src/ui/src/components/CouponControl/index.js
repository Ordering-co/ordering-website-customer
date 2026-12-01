import React, { useEffect, useRef, useState } from 'react'
import { useTheme } from 'styled-components'

import {
  AppliedOfferIcon,
  AppliedCoupon,
  CouponContainer,
  CouponEntryContent,
  CouponForm,
  CouponModalContent,
  CouponSection,
  CouponSectionHeader,
  OfferLoadingState,
  OfferCard,
  OfferAction,
  OfferCardContent,
  OfferCode,
  OfferList,
  OfferRate,
  OfferSpinner,
  OfferState,
  OfferTabCount,
  OfferTabDescription
} from './styles'

import { CouponControl as CouponController } from '~components/components/CouponControl'
import { useApi } from '~components/contexts/ApiContext'
import { useConfig } from '~components/contexts/ConfigContext'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useOrder } from '~components/contexts/OrderContext'
import { Input } from '~ui/src/design-system/components/Input'
import { Button } from '~ui/src/design-system/components/Button'
import { useSession } from '~components/contexts/SessionContext'
import { isReferralProgramActive, useReferralProgram } from '../ReferralDiscovery/useReferralProgram'
import {
  appliedReferralDiscount,
  availableReferralDiscounts,
  availableStoreReferralCoupons,
  referralBenefitInUse,
  referralCouponCodes,
  referralDiscountKey
} from '~ui/src/utils/checkoutCouponEnabled'
import { Confirm } from '~ui/src/components/Confirm'
import { DialogOverlay } from '~ui/src/components/Overlay/overlays'
import { Icon } from '~ui/src/design-system/components/Icon'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~ui/src/design-system/components/Tabs'
import { Badge } from '~ui/src/styles/Badge'
import { ChevronIcon } from '~ui/src/styles/Chevron'
import { themeColor } from '~/utils/themeColors'

// The closed row says how many offers are waiting. A reload (opening the list)
// clears the controller's offers while it fetches, so the last settled count
// stays until the next answer for the same cart.
const settledAvailableCount = (offersState, referralCount) => {
  if (offersState.loading || offersState.error) return null
  return (offersState.offers?.length || 0) + referralCount
}

const offerEntryHint = (appliedCount, availableCount, t) => {
  if (appliedCount > 0 && availableCount > 0) {
    return t('OFFERS_APPLIED_AND_AVAILABLE', '_applied_ applied · _available_ available')
      .replace('_applied_', String(appliedCount))
      .replace('_available_', String(availableCount))
  }
  if (appliedCount > 0) return `${appliedCount} ${t('APPLIED', 'applied')}`
  if (availableCount === 1) return t('OFFERS_AVAILABLE_ONE', '1 offer available')
  if (availableCount > 1) {
    return t('OFFERS_AVAILABLE_MANY', '_count_ offers available').replace('_count_', String(availableCount))
  }
  return t('ADD_A_COUPON_OR_OFFER', 'Add a coupon or offer')
}

const CouponOfferCard = (props) => {
  const {
    offer,
    cartHasOffers,
    applyingOfferId,
    onApply,
    applyBlocked,
    t
  } = props

  const isApplying = applyingOfferId === offer.id
  const isUnavailable = offer.applicable === false
  const shouldReplace = !offer.stackable && cartHasOffers
  const rate = offer.rate_type === 1 && offer.rate
    ? `${offer.rate}%`
    : null

  return (
    <OfferCard $unavailable={isUnavailable}>
      {rate && <OfferRate>{rate}</OfferRate>}
      <OfferCardContent>
        <h4>{offer.name}</h4>
        {(offer.coupon || offer.code) && <OfferCode>{offer.coupon || offer.code}</OfferCode>}
        {offer.description && <p>{offer.description}</p>}
        {isUnavailable && (
          <small>
            {t('OFFER_REQUIREMENTS_NOT_MET', "This cart doesn't meet this offer's requirements yet.")}
          </small>
        )}
      </OfferCardContent>
      <OfferAction>
        <Button
          color='primary'
          disabled={isUnavailable || Boolean(applyingOfferId) || applyBlocked}
          onClick={() => { if (!applyBlocked) onApply(offer) }}
        >
          {isApplying
            ? t('APPLYING', 'Applying...')
            : shouldReplace
              ? t('REPLACE', 'Replace')
              : t('APPLY', 'Apply')}
        </Button>
      </OfferAction>
    </OfferCard>
  )
}

const CurrentOfferCard = (props) => {
  const {
    isCoupon,
    offer,
    onRemove,
    removingOfferId,
    t
  } = props

  const rate = offer.rate_type === 1 && offer.rate
    ? `${offer.rate}%`
    : null
  const isRemoving = removingOfferId === offer.id
  const canRemove = isCoupon || Boolean(offer.id)
  // removing an offer is the danger outline button of the theme

  return (
    <OfferCard>
      {rate
        ? <OfferRate>{rate}</OfferRate>
        : (
          <AppliedOfferIcon>
            <Icon name='tag' />
          </AppliedOfferIcon>
          )}
      <OfferCardContent>
        <h4>{offer.name || t('APPLIED_OFFER', 'Applied offer')}</h4>
        {(offer.coupon || offer.code) && <OfferCode>{offer.coupon || offer.code}</OfferCode>}
        {offer.description && <p>{offer.description}</p>}
      </OfferCardContent>
      {canRemove && (
        <OfferAction>
          <Button
            type='button'
            appearance='outline'
            color='danger'
            disabled={Boolean(removingOfferId)}
            onClick={() => onRemove(offer, isCoupon)}
            aria-label={`${t('REMOVE', 'Remove')} ${offer.name || offer.coupon || t('OFFER', 'Offer')}`}
          >
            <Icon name='closeCircle' size='sm' aria-hidden='true' />
            <span>{isRemoving ? t('REMOVING', 'Removing...') : t('REMOVE', 'Remove')}</span>
          </Button>
        </OfferAction>
      )}
    </OfferCard>
  )
}

const CouponControlUI = (props) => {
  const theme = useTheme()
  const {
    applyingOfferId,
    canLoadOffers,
    cart,
    couponDefault,
    couponInput,
    handleButtonApplyClick,
    handleLoadOffers,
    handleOfferApplyClick,
    handleOfferRemoveClick,
    handleRemoveCouponClick,
    onChangeInputCoupon,
    offersState,
    removingOfferId,
    confirm,
    setConfirm
  } = props

  const [, t] = useLanguage()
  const [orderState, { applyCoupon, applyOffer }] = useOrder()
  const [ordering] = useApi()
  const [{ token }] = useSession()
  const [{ configs }] = useConfig()
  const [referralBenefits, setReferralBenefits] = useState([])
  const { conditions: referralConditions } = useReferralProgram()
  const couponMode = referralConditions?.coupon_mode || 'combinable'
  const [applyingReferralCode, setApplyingReferralCode] = useState('')
  const [open, setOpen] = useState(false)
  const [activeTab, setActiveTab] = useState('available')
  const [pendingRemoval, setPendingRemoval] = useState(null)
  const couponLabel = typeof couponDefault === 'object'
    ? couponDefault?.coupon || couponDefault?.code || ''
    : couponDefault
  const appliedOffers = Array.isArray(cart?.offers) ? cart.offers : []
  const normalizedCouponLabel = String(couponLabel || '').trim().toLowerCase()
  const couponIsListedAsOffer = appliedOffers.some(offer => (
    normalizedCouponLabel &&
    String(offer?.coupon || offer?.code || '').trim().toLowerCase() === normalizedCouponLabel
  ))
  const currentOffers = [
    ...appliedOffers,
    ...(couponDefault && !couponIsListedAsOffer
      ? [{
          id: `coupon:${couponLabel}`,
          coupon: couponLabel,
          name: t('APPLIED_COUPON', 'Applied coupon'),
          isCoupon: true
        }]
      : [])
  ]
  const appliedOffersCount = currentOffers.length
  const businessName = cart?.business?.name || props.businessName
  const referralCoupons = availableStoreReferralCoupons(referralBenefits, businessName)
  const referralDiscounts = availableReferralDiscounts(referralBenefits)
  const listedCodes = new Set((offersState.offers || []).map(offer => String(offer?.coupon || offer?.code || '').trim().toLowerCase()).filter(Boolean))
  const extraReferralCoupons = referralCoupons.filter(reward => !listedCodes.has(String(reward.coupon_code).trim().toLowerCase()))
  const appliedCodes = new Set(
    [couponLabel, ...appliedOffers.flatMap(offer => [offer?.coupon, offer?.code])]
      .map(code => String(code || '').trim().toLowerCase())
      .filter(Boolean)
  )
  const referralQuote = cart?.referral
  const appliedReferral = appliedReferralDiscount(referralDiscounts, {
    rewardId: referralQuote?.reward_id
  })
  const openCoupons = extraReferralCoupons.filter(reward => !appliedCodes.has(String(reward.coupon_code).trim().toLowerCase()))
  const referralFlagWithoutDiscount = Boolean(props.useReferralDiscount) && !appliedReferral
  const openDiscounts = referralDiscounts.filter(reward => reward !== appliedReferral)
  const referralCodes = referralCouponCodes(referralCoupons)
  const referralBenefitOn = referralBenefitInUse(appliedReferral, appliedCodes, referralCodes)
  const codeIsReferral = (code) => referralCodes.has(String(code || '').trim().toLowerCase())
  const publicOfferCount = offersState.loading ? 0 : offersState.offers.length
  const referralOfferCount = openDiscounts.length + openCoupons.length
  const availableCountRef = useRef({ uuid: cart?.uuid, count: 0 })
  const availableNow = settledAvailableCount(offersState, referralOfferCount)
  if (availableCountRef.current.uuid !== cart?.uuid) {
    availableCountRef.current = { uuid: cart?.uuid, count: availableNow ?? 0 }
  } else if (availableNow != null) {
    availableCountRef.current.count = availableNow
  }
  const availableOfferCount = canLoadOffers ? availableCountRef.current.count : 0

  useEffect(() => {
    // ask before the row is opened, so the customer can see offers are waiting
    if (canLoadOffers) handleLoadOffers()
  }, [canLoadOffers, cart?.uuid])

  useEffect(() => {
    // no program, nothing to ask for: the conditions come from the page's shared answer
    if (!token || !ordering?.root || !businessName || !isReferralProgramActive(referralConditions)) return undefined
    let cancelled = false
    const load = async () => {
      try {
        const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }
        const mineResponse = await fetch(`${ordering.root}/referral_program/mine`, { headers }).then(response => response.json())
        if (cancelled) return
        setReferralBenefits(mineResponse?.error ? [] : [...(mineResponse?.result?.benefits?.pending || []), ...(mineResponse?.result?.benefits?.obtained || [])])
      } catch {
        if (!cancelled) setReferralBenefits([])
      }
    }
    load()
    return () => { cancelled = true }
  }, [businessName, ordering?.root, token, referralConditions])

  const applyReferralCoupon = async (code) => {
    if (referralBenefitOn || !props.businessId || !code) return
    setApplyingReferralCode(code)
    try {
      const advanced = ['1', 1, true].includes(configs?.advanced_offers_module?.value)
      const payload = { business_id: props.businessId, coupon: code }
      const applied = advanced
        ? await applyOffer({ ...payload, force: true })
        : await applyCoupon(payload)
      if (applied) setOpen(false)
    } finally {
      setApplyingReferralCode('')
    }
  }

  const handleOpen = () => {
    setOpen(true)
    if (canLoadOffers) handleLoadOffers()
  }

  const handleManualApply = async (event) => {
    event.preventDefault()
    if (referralBenefitOn && codeIsReferral(couponInput)) return
    const applied = await handleButtonApplyClick()
    if (applied === true) setOpen(false)
  }

  const handleOfferApply = async (offer) => {
    if (referralBenefitOn && codeIsReferral(offer?.coupon || offer?.code)) return
    const applied = await handleOfferApplyClick(offer)
    if (applied) setOpen(false)
  }

  const onRemoveCoupon = () => {
    setPendingRemoval({ type: 'coupon' })
    setConfirm({
      open: true,
      content: t('QUESTION_DELETE_COUPON', 'Are you sure that you want to delete the coupon?')
    })
  }

  const onRemoveOffer = (offer, isCoupon) => {
    if (isCoupon) {
      onRemoveCoupon()
      return
    }
    setPendingRemoval({ type: 'offer', id: offer.id })
    setConfirm({
      open: true,
      content: t('QUESTION_DELETE_OFFER', 'Are you sure that you want to delete the offer?')
    })
  }

  const handleOnAccept = async () => {
    if (!confirm.error) {
      if (pendingRemoval?.type === 'offer') {
        await handleOfferRemoveClick?.(pendingRemoval.id)
      } else {
        await handleRemoveCouponClick?.()
        onChangeInputCoupon('')
      }
    }
    setConfirm({ ...confirm, open: false, error: false })
    setPendingRemoval(null)
  }

  const handleClose = () => {
    setConfirm({ ...confirm, open: false, error: false })
    setPendingRemoval(null)
  }

  return (
    <CouponContainer>
      {/* the ghost button of the theme (its card is the box); its two lines grow it */}
      {/* the card clips: the row's keyboard ring is drawn inside its edge */}
      <Button type='button' appearance='ghost' color='neutral' fullWidth focusInset align='start' layout='multiline' onClick={handleOpen}>
        {/* the tag icon alone, no box, in the rating color */}
        <Icon name='tag' style={{ color: themeColor(theme, 'rating') }} />
        <CouponEntryContent $available={availableOfferCount > 0}>
          <strong>{t('OFFERS_AND_COUPONS', 'Offers and coupons')}</strong>
          <span>{offerEntryHint(appliedOffersCount, availableOfferCount, t)}</span>
        </CouponEntryContent>
        {availableOfferCount > 0 && (
          <Badge $variant='primary' $size='sm' $count aria-hidden='true'>{availableOfferCount}</Badge>
        )}
        <ChevronIcon kind='navigate' size={false} />
      </Button>

      {open && (
        <DialogOverlay
          open
          title={t('OFFERS_AND_COUPONS', 'Offers and coupons')}
          onClose={() => setOpen(false)}
          data-doc-section='coupon-selector-dialog'
        >
          <CouponModalContent>
            <CouponSection>
              <CouponSectionHeader>
                <h4>{t('ENTER_A_COUPON_CODE', 'Enter a coupon code')}</h4>
                <p>{t('ENTER_COUPON_HELP', 'Enter your code below to apply it to this cart.')}</p>
              </CouponSectionHeader>
              {couponDefault
                ? (
                  <AppliedCoupon>
                    <div>
                      <Icon name='tag' />
                      <span>
                        <small>{t('APPLIED_COUPON', 'Applied coupon')}</small>
                        <strong title={couponLabel}>{couponLabel}</strong>
                      </span>
                    </div>
                    <Button
                      appearance='outline'
                      color={canLoadOffers ? 'primary' : 'danger'}
                      onClick={canLoadOffers ? () => setActiveTab('current') : onRemoveCoupon}
                    >
                      {canLoadOffers ? t('MANAGE', 'Manage') : t('REMOVE', 'Remove')}
                    </Button>
                  </AppliedCoupon>
                  )
                : (
                  <CouponForm onSubmit={handleManualApply}>
                    <Input
                      value={couponInput ?? ''}
                      aria-label={t('DISCOUNT_COUPON', 'Discount coupon')}
                      placeholder={t('DISCOUNT_COUPON', 'Discount coupon')}
                      onChange={(event) => onChangeInputCoupon(event.target.value)}
                      autoComplete='off'
                    />
                    <Button
                      type='submit'
                      cta={false}
                      color='primary'
                      disabled={!couponInput || orderState.loading || Boolean(applyingOfferId) || Boolean(removingOfferId) || (referralBenefitOn && codeIsReferral(couponInput))}
                    >
                      {t('APPLY', 'Apply')}
                    </Button>
                  </CouponForm>
                  )}
            </CouponSection>

            {canLoadOffers && (
              <CouponSection>
                <Tabs layout='fill' value={activeTab} onValueChange={setActiveTab}>
                  <TabsList aria-label={t('OFFERS_AND_COUPONS', 'Offers and coupons')} activateOnFocus>
                    <TabsTrigger value='available'>
                      <span>{t('AVAILABLE_OFFERS', 'Available offers')}</span>
                      {!offersState.loading && (publicOfferCount + openDiscounts.length + openCoupons.length) > 0 && (
                        <OfferTabCount>{publicOfferCount + openDiscounts.length + openCoupons.length}</OfferTabCount>
                      )}
                    </TabsTrigger>
                    <TabsTrigger value='current'>
                      <span>{t('CURRENT_OFFERS', 'Current offers')}</span>
                      <OfferTabCount>{appliedOffersCount + (appliedReferral ? 1 : 0)}</OfferTabCount>
                    </TabsTrigger>
                  </TabsList>
                  <TabsContent value='available'>
                    <OfferTabDescription>
                      {t('AVAILABLE_OFFERS_HELP', 'Choose an offer and apply it instantly.')}
                    </OfferTabDescription>
                    <OfferList aria-busy={offersState.loading}>
                      {offersState.loading && (
                        <OfferLoadingState role='status' aria-live='polite'>
                          <OfferSpinner aria-hidden='true' />
                          <span>{t('LOADING', 'Loading...')}</span>
                        </OfferLoadingState>
                      )}

                      {!offersState.loading && offersState.error && (
                        <OfferState role='alert'>
                          <Icon name='closeOctagon' />
                          <strong>{t('OFFERS_COULD_NOT_LOAD', "We couldn't load your offers")}</strong>
                          <span>{t('OFFERS_LOAD_RETRY_HELP', 'Check your connection and try again.')}</span>
                          <Button appearance='outline' color='primary' onClick={handleLoadOffers}>
                            {t('RETRY', 'Retry')}
                          </Button>
                        </OfferState>
                      )}

                      {!offersState.loading && !offersState.error && offersState.offers.length === 0 && openDiscounts.length === 0 && openCoupons.length === 0 && (
                        <OfferState>
                          <Icon name='giftOutline' />
                          <strong>{t('NO_OFFERS_AVAILABLE', 'No offers available right now')}</strong>
                          <span>{t('NO_OFFERS_AVAILABLE_HELP', 'You can still enter a coupon code above.')}</span>
                        </OfferState>
                      )}

                      {!offersState.loading && openDiscounts.map((reward, index) => {
                        const value = reward.value_kind === 'percentage' ? `${reward.value}%` : `$${Number(reward.value).toFixed(2)}`
                        const expires = reward.expires_at ? new Date(reward.expires_at).toLocaleDateString() : ''
                        return (
                          <OfferCard key={referralDiscountKey(reward, index)}>
                            <OfferCardContent>
                              <h4>
                                {t('REFERRAL_VALUE_OFF', '_value_ off').replace('_value_', value)}
                              </h4>
                              <OfferCode>
                                {t('REFERRAL_ORDER_DISCOUNT_META', 'Order discount · Valid at any store')}
                                {expires ? ` · ${t('REFERRAL_EXPIRES', 'Expires _date_').replace('_date_', expires)}` : ''}
                              </OfferCode>
                            </OfferCardContent>
                            <Button
                              color='primary'
                              disabled={referralBenefitOn || !props.onUseReferralDiscountChange || props.updatingReferralDiscount}
                              onClick={() => { if (!referralBenefitOn) props.onUseReferralDiscountChange?.(true) }}
                            >
                              {t('APPLY', 'Apply')}
                            </Button>
                          </OfferCard>
                        )
                      })}

                      {!offersState.loading && openCoupons.map(reward => {
                        const value = reward.value_kind === 'percentage' ? `${reward.value}%` : reward.value
                        const expires = reward.expires_at ? new Date(reward.expires_at).toLocaleDateString() : ''
                        return (
                          <OfferCard key={reward.coupon_code}>
                            <OfferCardContent>
                              <h4>
                                {t('REFERRAL_VALUE_OFF', '_value_ off').replace('_value_', String(value ?? ''))}
                              </h4>
                              <OfferCode>
                                {t('REFERRAL_PROMO_CODE_LINE', 'Promo code: _code_').replace('_code_', reward.coupon_code)}
                                {reward.business_name ? ` · ${t('REFERRAL_VALID_EXCLUSIVE', 'Valid exclusively at _store_').replace('_store_', reward.business_name)}` : ''}
                                {expires ? ` · ${t('REFERRAL_EXPIRES', 'Expires _date_').replace('_date_', expires)}` : ''}
                              </OfferCode>
                            </OfferCardContent>
                            <Button
                              color='primary'
                              disabled={referralBenefitOn || Boolean(applyingReferralCode)}
                              onClick={() => { if (!referralBenefitOn) applyReferralCoupon(reward.coupon_code) }}
                            >
                              {applyingReferralCode === reward.coupon_code
                                ? t('APPLYING', 'Applying...')
                                : t('APPLY', 'Apply')}
                            </Button>
                          </OfferCard>
                        )
                      })}

                      {!offersState.loading && !offersState.error && offersState.offers.map(offer => (
                        <CouponOfferCard
                          key={offer.id}
                          offer={offer}
                          cartHasOffers={Boolean(cart?.offers?.length)}
                          applyingOfferId={applyingOfferId}
                          applyBlocked={referralBenefitOn && codeIsReferral(offer.coupon || offer.code)}
                          onApply={handleOfferApply}
                          t={t}
                        />
                      ))}
                      {referralDiscounts.length > 0 && referralCoupons.length > 0 && (
                        <OfferTabDescription $spaced>
                          {couponMode === 'exclusive'
                            ? t('REFERRAL_EXCLUSIVE_MODAL', 'This program applies one reward at a time.')
                            : t('REFERRAL_COMBINABLE_MODAL', 'You can apply both! The store coupon discounts first, and your referral discount applies to the remaining subtotal.')}
                        </OfferTabDescription>
                      )}
                    </OfferList>
                  </TabsContent>

                  <TabsContent value='current'>
                    <OfferTabDescription>
                      {t('CURRENT_OFFERS_HELP', 'Review or remove discounts applied to this cart.')}
                    </OfferTabDescription>
                    <OfferList>
                      {currentOffers.length === 0 && !appliedReferral && !referralFlagWithoutDiscount && (
                        <OfferState>
                          <Icon name='tag' />
                          <strong>{t('NO_CURRENT_OFFERS', 'No offers applied yet')}</strong>
                          <span>{t('NO_CURRENT_OFFERS_HELP', 'Choose an available offer or enter a coupon code above.')}</span>
                        </OfferState>
                      )}

                      {currentOffers.map(offer => (
                        <CurrentOfferCard
                          key={offer.id || offer.coupon || offer.code || offer.name}
                          offer={offer}
                          isCoupon={Boolean(offer.isCoupon)}
                          removingOfferId={removingOfferId}
                          onRemove={onRemoveOffer}
                          t={t}
                        />
                      ))}
                      {appliedReferral && (
                        <OfferCard key={referralDiscountKey(appliedReferral, 'applied')}>
                          <OfferCardContent>
                            <h4>{t('REFERRAL_DISCOUNT_APPLIED_LINE', 'Referral discount applied')}</h4>
                          </OfferCardContent>
                          <Button appearance='outline' color='primary' onClick={() => props.onUseReferralDiscountChange?.(false)}>
                            {t('REMOVE', 'Remove')}
                          </Button>
                        </OfferCard>
                      )}
                      {referralFlagWithoutDiscount && (
                        <OfferCard>
                          <OfferCardContent>
                            <h4>{t('REFERRAL_DISCOUNT', 'Referral discount')}</h4>
                          </OfferCardContent>
                          <Button appearance='outline' color='primary' onClick={() => props.onUseReferralDiscountChange?.(false)}>
                            {t('REMOVE', 'Remove')}
                          </Button>
                        </OfferCard>
                      )}
                    </OfferList>
                  </TabsContent>
                </Tabs>
              </CouponSection>
            )}
          </CouponModalContent>
        </DialogOverlay>
      )}
      <Confirm
        title={pendingRemoval?.type === 'offer' ? t('OFFER', 'Offer') : t('COUPON', 'Coupon')}
        content={confirm?.content}
        acceptText={t('ACCEPT', 'Accept')}
        open={confirm?.open}
        onClose={handleClose}
        onCancel={!confirm?.error ? handleClose : null}
        onAccept={handleOnAccept}
        closeOnBackdrop={false}
      />
    </CouponContainer>
  )
}

export const CouponControl = (props) => {
  const couponProp = {
    ...props,
    UIComponent: CouponControlUI
  }
  return (
    <CouponController {...couponProp} />
  )
}
