import React, { useEffect, useState } from 'react'
import { ReferralGlyph0, ReferralGlyph22 } from '~ui/src/components/Icon/referralGlyphs'
import styled from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useUtils } from '~components/contexts/UtilsContext'

import { Button as PieceButton } from '~ui/src/design-system/components/Button'
import { Input as PieceInput } from '~ui/src/design-system/components/Input'
import { ChevronIcon } from '~ui/src/styles/Chevron'
import { themeColor } from '~/utils/themeColors'
import { themeBorderStyle, themeBorderWidth, themeControlHeight, themeIconSize, themePart, themeRadius, themeSize, themeSpace, themeText } from '~/utils/themeTokens'
import { rewardName } from '../SignUpForm/referralSignupCopy'
import { isReferralProgramActive, useReferralProgram } from '../ReferralDiscovery/useReferralProgram'

const asButton = (Face) => {
  const Control = ({ children, ...props }) => {
    const face = {}
    const button = {}
    Object.entries(props).forEach(([key, value]) => {
      if (key.startsWith('$')) face[key] = value
      else button[key] = value
    })
    return (
      <PieceButton appearance='plain' cta={false} {...button}>
        <Face {...face}>{children}</Face>
      </PieceButton>
    )
  }
  return Control
}

const REASONS = {
  'referral_attribution.code_unknown': ['REFERRAL_CODE_UNKNOWN', 'That referral code was not found.'],
  'referral_attribution.same_account': ['REFERRAL_SAME_ACCOUNT', 'You cannot use your own referral code.'],
  'referral_attribution.same_phone': ['REFERRAL_SAME_PHONE', 'This phone already belongs to the person who invited you.'],
  'referral_attribution.same_email': ['REFERRAL_SAME_EMAIL', 'This email already belongs to the person who invited you.'],
  'referral_attribution.already_attributed': ['REFERRAL_ALREADY_ATTRIBUTED', 'This account already has a referral.'],
  'referral_attribution.not_new_account': ['REFERRAL_NOT_NEW_ACCOUNT', 'This referral code is only for a new account.'],
  'referral_attribution.prior_valid_order': ['REFERRAL_PRIOR_ORDER', 'This referral code is only for accounts that have not completed an order.'],
  'referral_attribution.unavailable': ['REFERRAL_UNAVAILABLE', 'The referral code could not be checked. You can continue.'],
  'referral_quote.below_minimum': ['REFERRAL_BELOW_MINIMUM', 'The referral discount needs a higher subtotal.'],
  'referral_quote.replaces_coupon': ['REFERRAL_REPLACES_COUPON', 'The referral discount replaced the store coupon.'],
  'referral_quote.already_reserved': ['REFERRAL_ALREADY_RESERVED', 'This referral discount is already on another order.']
}

export const referralMessage = (code, t) => {
  const pair = REASONS[code]
  return pair ? t(pair[0], pair[1]) : null
}

// `completed_orders_count` is the account's orders in statuses 1, 11 and 15.
// A canceled order is not in that count, so the code card can stay.
export const hasCompletedOrder = (mine) => Number(mine?.completed_orders_count) > 0

const REFERRAL_CODE_LENGTH = 8

const referralCodeInput = (value) => String(value || '').toUpperCase().replace(/[^0-9A-F]/g, '').slice(0, REFERRAL_CODE_LENGTH)

const Card = styled.div`
  width: 100%;
  align-self: stretch;
  box-sizing: border-box;
  ${props => themePart(props.theme, 'card', { background: 'base.background', 'border-radius': 'base.radius', 'box-shadow': 'base.shadow' })}
  border-width: ${props => themeBorderWidth(props.theme, 'thin', { fixed: true })};
  border-style: ${props => themeBorderStyle(props.theme)};
  border-color: ${props => themeColor(props.theme, 'border')};
`

const IconBox = styled.span`
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: ${props => themeSize(props.theme, 'sm')};
  height: ${props => themeSize(props.theme, 'sm')};
  border-radius: ${props => themeRadius(props.theme, 'full')};
  background: ${props => themeColor(props.theme, 'primary_subtle')};
  color: ${props => themeColor(props.theme, 'primary')};

  svg {
    width: ${props => themeIconSize(props.theme, 'sm')};
    height: ${props => themeIconSize(props.theme, 'sm')};
  }
`

const Lead = styled.span`
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  gap: ${props => themeSpace(props.theme, 'sm')};
  min-width: 0;
`

const ToggleFace = styled.span`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${props => themeSpace(props.theme, 'md')};
  box-sizing: border-box;
  width: 100%;
  padding: ${props => themeSpace(props.theme, 'md')};
  border: 0;
  background: transparent;
  color: ${props => themeColor(props.theme, 'text')};
  text-align: start;
  cursor: pointer;
`
const Toggle = asButton(ToggleFace)

const Copy = styled.span`
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: ${props => themeSpace(props.theme, 'xxs')};
  min-width: 0;
  white-space: normal;

  strong, span {
    overflow-wrap: anywhere;
  }

  strong {
    ${props => themeText(props.theme, 'body', { props: ['size', 'line', 'weight'] })}
  }

  span {
    color: ${props => themeColor(props.theme, 'text_muted')};
    ${props => themeText(props.theme, 'caption', { props: ['size', 'line'] })}
  }
`

const HeaderEnd = styled.span`
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: ${props => themeSpace(props.theme, 'md')};
`

const CodePill = styled.span`
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: ${props => themeSpace(props.theme, 'xxs')};
  padding: ${props => themeSpace(props.theme, 'xxs')} ${props => themeSpace(props.theme, 'sm')};
  border-radius: ${props => themeRadius(props.theme, 'full')};
  background: ${props => themeColor(props.theme, 'success_subtle')};
  color: ${props => themeColor(props.theme, 'success_text')};
  ${props => themeText(props.theme, 'caption', { weight: 700, props: ['size', 'line', 'weight'] })}
`

const LockedCode = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${props => themeSpace(props.theme, 'sm')};
  box-sizing: border-box;
  min-height: ${props => themeControlHeight(props.theme, 'input', 'lg')};
  padding: ${props => themeSpace(props.theme, 'sm')} ${props => themeSpace(props.theme, 'md')};
  border-radius: ${props => themeRadius(props.theme, 'lg')};
  border-width: ${props => themeBorderWidth(props.theme, 'thin', { fixed: true })};
  border-style: ${props => themeBorderStyle(props.theme)};
  border-color: ${props => themeColor(props.theme, 'success')};
  background: ${props => themeColor(props.theme, 'success_subtle')};
`

const LockedLead = styled.span`
  display: inline-flex;
  align-items: center;
  gap: ${props => themeSpace(props.theme, 'sm')};
  flex: 1 1 auto;
  min-width: 0;
`

const GiftBox = styled(IconBox)`
  background: ${props => themeColor(props.theme, 'success_subtle')};
  color: ${props => themeColor(props.theme, 'success')};
`

const GiftCopy = styled(Copy)`
  strong {
    color: ${props => themeColor(props.theme, 'success_text')};
  }
`

// What the invitee gets: the discount already in this cart, or the reward the program pays when the order is completed.
const welcomeGiftTitle = ({ referral, invitee, t, parsePrice }) => {
  const discount = Number(referral?.amount)
  if (referral?.applied === true && referral?.role === 'invitee' && discount > 0) {
    return t('REFERRAL_WELCOME_GIFT_APPLIED', 'Your _reward_ welcome gift is applied').replace('_reward_', parsePrice(discount))
  }
  if (['cash', 'credit_point', 'coupon'].includes(invitee?.reward_type)) {
    return t('REFERRAL_WELCOME_GIFT_LATER', "You'll get _reward_ when this order is completed").replace('_reward_', rewardName(invitee, t, parsePrice))
  }
  return t('REFERRAL_CODE_ACCEPTED', 'Referral code applied.')
}

const Fields = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${props => themeSpace(props.theme, 'sm')};
  padding: 0 ${props => themeSpace(props.theme, 'md')} ${props => themeSpace(props.theme, 'md')};
`

const Row = styled.div`
  display: flex;
  align-items: center;
  gap: ${props => themeSpace(props.theme, 'sm')};
`

const Field = styled.div`
  position: relative;
  flex: 1;
  min-width: 0;
`

const Input = (props) => {
  const field = {}
  Object.entries(props).forEach(([key, value]) => { if (!key.startsWith('$')) field[key] = value })
  return <PieceInput {...field} />
}

const Help = styled.p`
  margin: 0;
  color: ${props => themeColor(props.theme, 'text_muted')};
  ${props => themeText(props.theme, 'caption', { props: ['size', 'line'] })}
`

const Status = styled.p`
  margin: 0;
  color: ${props => themeColor(props.theme, props.$alert ? 'danger_text' : 'success_text')};
  ${props => themeText(props.theme, 'caption', { props: ['size', 'line'] })}
`

export const ReferralOffer = ({ handleApplyReferralCode, savedCode, quoteNotice, referral }) => {
  const [, t] = useLanguage()
  const [{ parsePrice }] = useUtils()
  const { loading, conditions, mine } = useReferralProgram()
  const registered = referralCodeInput(savedCode)
  const [code, setCode] = useState(registered)
  const [codeOpen, setCodeOpen] = useState(Boolean(registered))
  const [busy, setBusy] = useState(false)
  const [manualResult, setManualResult] = useState(null)
  const notice = referralMessage(manualResult?.error_code, t)
  const quoteText = referralMessage(quoteNotice, t)
  const accepted = manualResult?.accepted === true
  const locked = Boolean(registered) || accepted

  useEffect(() => {
    if (!registered) return
    setCode(registered)
    setCodeOpen(true)
  }, [registered])

  const apply = async () => {
    if (!handleApplyReferralCode || locked) return
    setBusy(true)
    try {
      const content = await handleApplyReferralCode(code)
      setManualResult(content?.referral_attribution || null)
      setCodeOpen(true)
    } finally {
      setBusy(false)
    }
  }

  const shownCode = locked ? (registered || code) : code

  if (loading || !isReferralProgramActive(conditions) || hasCompletedOrder(mine)) return null

  return (
    <Card aria-label={t('REFERRAL_FRIEND_CODE_LABEL', "Friend's invite code")}>
      <Toggle type='button' appearance='ghost' color='neutral' fullWidth focusInset align='start' layout='multiline' aria-expanded={codeOpen} onClick={() => setCodeOpen(open => !open)}>
        <Lead>
          <IconBox aria-hidden='true'>
            <ReferralGlyph0 />
          </IconBox>
          <Copy>
            <strong>
              {locked
                ? t('REFERRAL_CODE_ON_ORDER', 'Referral code for this order')
                : t('REFERRAL_HAVE_FRIEND_CODE', "Have a friend's invite code?")}
            </strong>
            <span>
              {locked
                ? t('REFERRAL_CODE_ON_ORDER_SUB', '_code_ will be used on this order.').replace('_code_', shownCode)
                : t('REFERRAL_FRIEND_CODE_SUB', 'Enter an invitation code shared by a friend')}
            </span>
          </Copy>
        </Lead>
        <HeaderEnd>
          <ChevronIcon kind='disclose' open={codeOpen} />
        </HeaderEnd>
      </Toggle>
      {codeOpen && (
        <Fields>
          {locked
            ? (
              <LockedCode>
                <LockedLead>
                  <GiftBox aria-hidden='true'>
                    <ReferralGlyph22 />
                  </GiftBox>
                  <GiftCopy>
                    <strong>{welcomeGiftTitle({ referral, invitee: conditions?.participants?.invitee, t, parsePrice })}</strong>
                    <span>{t('REFERRAL_INVITED_BY_FRIEND_CODE', 'Invited by a friend · Code _code_').replace('_code_', shownCode)}</span>
                  </GiftCopy>
                </LockedLead>
                <CodePill>{t('APPLIED', 'Applied')}</CodePill>
              </LockedCode>
              )
            : (
              <Row>
                <Field>
                  <Input
                    id='referral-code'
                    name='referral_code'
                    value={code}
                    autoComplete='off'
                    inputMode='text'
                    maxLength={REFERRAL_CODE_LENGTH}
                    spellCheck={false}
                    placeholder={t('REFERRAL_FRIEND_CODE_PLACEHOLDER', "Enter friend's code (e.g. 460930C7)")}
                    aria-label={t('REFERRAL_FRIEND_CODE_LABEL', "Friend's invite code")}
                    onChange={event => {
                      setManualResult(null)
                      setCode(referralCodeInput(event.target.value))
                    }}
                  />
                </Field>
                <PieceButton cta={false} type='button' color='primary' size='md' disabled={busy || code.length !== REFERRAL_CODE_LENGTH} onClick={apply}>
                  {t('APPLY', 'Apply')}
                </PieceButton>
              </Row>
              )}
          {locked && quoteText && <Status role='status'>{quoteText}</Status>}
          {!locked && notice && <Status $alert role='alert'>{notice}</Status>}
          {!locked && <Help>{t('REFERRAL_FRIEND_CODE_HELP', 'For friend invite codes only. Use Offers and coupons above for store promos.')}</Help>}
        </Fields>
      )}
    </Card>
  )
}
