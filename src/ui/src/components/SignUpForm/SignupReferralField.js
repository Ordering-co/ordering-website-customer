import React, { useEffect, useRef, useState } from 'react'
import { ReferralGlyph24, ReferralGlyph25 } from '~ui/src/components/Icon/referralGlyphs'
import styled from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { useReferral } from '~components/contexts/ReferralContext'

import { Button as PieceButton } from '~ui/src/design-system/components/Button'
import { Input as PieceInput } from '~ui/src/design-system/components/Input'
import { ChevronIcon } from '~ui/src/styles/Chevron'
import { focusRingCss } from '~ui/src/styles/Focus'
import { themeColor } from '~/utils/themeColors'
import { getThemeCss } from '~/utils/themeCss'
import { themeBorderStyle, themeBorderWidth, themeIconSize, themeRadius, themeSize, themeSpace, themeText } from '~/utils/themeTokens'
import { referralMessage } from '../Checkout/ReferralOffer'
import { consumeSignupReferralInput } from '../ReferralDiscovery/referralSignals'
import { isReferralProgramActive, useReferralProgram } from '../ReferralDiscovery/useReferralProgram'
import { inviteeFirstOrderLine } from './referralSignupCopy'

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

const GiftIcon = () => (
  <ReferralGlyph24 />
)

const CheckIcon = () => (
  <ReferralGlyph25 />
)

const REFERRAL_CODE_LENGTH = 8
const cleanCode = (value) => String(value || '').toUpperCase().replace(/[^0-9A-F]/g, '').slice(0, REFERRAL_CODE_LENGTH)

const hairline = (props) => `
  border-width: ${themeBorderWidth(props.theme, 'thin', { fixed: true })};
  border-style: ${themeBorderStyle(props.theme)};
`

const Field = styled.div`
  display: flex;
  flex: 1 0 100%;
  flex-direction: column;
  gap: ${props => themeSpace(props.theme, 'sm')};
  box-sizing: border-box;
  width: 100%;
  min-width: 100%;
`

const Card = styled.div`
  ${hairline}
  border-color: ${props => themeColor(props.theme, 'border')};
  border-radius: ${props => themeRadius(props.theme, 'lg')};
  background: ${props => themeColor(props.theme, 'surface')};
`

const IconBox = styled.span`
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: ${props => themeSize(props.theme, props.$ready ? 'md' : 'sm')};
  height: ${props => themeSize(props.theme, props.$ready ? 'md' : 'sm')};
  border-radius: ${props => themeRadius(props.theme, 'full')};
  background: ${props => themeColor(props.theme, props.$ready ? 'success_subtle' : 'primary_subtle')};
  color: ${props => themeColor(props.theme, props.$ready ? 'success' : 'primary')};

  svg {
    width: ${props => themeIconSize(props.theme, props.$ready ? 'md' : 'sm')};
    height: ${props => themeIconSize(props.theme, props.$ready ? 'md' : 'sm')};
  }
`

const Lead = styled.span`
  display: flex;
  flex: 1;
  align-items: center;
  gap: ${props => themeSpace(props.theme, 'sm')};
  min-width: 0;
`

const ToggleFace = styled.span`
  &&& {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: ${props => themeSpace(props.theme, 'sm')};
    width: 100%;
    margin: 0;
    padding: ${props => themeSpace(props.theme, 'md')};
    border: 0;
    background: transparent;
    color: ${props => themeColor(props.theme, 'text')};
    text-align: start;
    cursor: pointer;
  }

  &:focus-visible {
    ${props => focusRingCss(props.theme)}
  }
`
const Toggle = asButton(ToggleFace)

const Copy = styled.span`
  display: flex;
  flex-direction: column;
  gap: ${props => themeSpace(props.theme, 'xxs')};
  min-width: 0;

  strong {
    ${props => themeText(props.theme, 'label', { props: ['size', 'line', 'weight'], weight: 600 })}
  }

  span {
    color: ${props => themeColor(props.theme, 'text_muted')};
    ${props => themeText(props.theme, 'caption', { props: ['size', 'line'] })}
  }
`

const AddCode = styled.span`
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: ${props => themeSpace(props.theme, 'xxs')};
  color: ${props => themeColor(props.theme, 'primary')};
  ${props => themeText(props.theme, 'label', { props: ['size', 'line', 'weight'], weight: 600 })}
`

const Shell = styled.div`
  display: flex;
  align-items: center;
  gap: ${props => themeSpace(props.theme, 'sm')};
  box-sizing: border-box;
  width: 100%;
  height: ${props => getThemeCss(props.theme, 'button').sizes.md.height};
  min-height: ${props => getThemeCss(props.theme, 'button').sizes.md.height};
  padding: 0 ${props => themeSpace(props.theme, 'md')};
  ${hairline}
  border-color: ${props => themeColor(props.theme, props.$filled ? 'primary' : 'border_strong')};
  border-radius: ${props => themeRadius(props.theme, 'full')};
  background: ${props => themeColor(props.theme, 'surface')};
  color: ${props => themeColor(props.theme, 'primary')};

  &:focus-within {
    border-color: ${props => themeColor(props.theme, 'primary')};
    outline: none;
  }

  svg {
    flex: none;
    width: ${props => themeIconSize(props.theme, 'sm')};
    height: ${props => themeIconSize(props.theme, 'sm')};
  }
`

const CodeInput = (props) => {
  const field = {}
  Object.entries(props).forEach(([key, value]) => { if (!key.startsWith('$')) field[key] = value })
  return <PieceInput {...field} />
}

const TextActionFace = styled.span`
  &&& {
    width: auto;
    margin: 0;
    padding: 0;
    border: 0;
    background: transparent;
    color: ${props => themeColor(props.theme, 'text_muted')};
    cursor: pointer;
    ${props => themeText(props.theme, 'caption', { props: ['size', 'line', 'weight'], weight: 600 })}
  }
`
const TextAction = asButton(TextActionFace)

const Clear = styled(TextAction)`
  &&& {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: ${props => themeIconSize(props.theme, 'md')};
    height: ${props => themeIconSize(props.theme, 'md')};
    border-radius: ${props => themeRadius(props.theme, 'full')};
    background: ${props => themeColor(props.theme, 'surface_alt')};
  }
`

const Divider = styled.span`
  flex: none;
  width: ${props => themeBorderWidth(props.theme, 'thin', { fixed: true })};
  height: ${props => themeIconSize(props.theme, 'sm')};
  background: ${props => themeColor(props.theme, 'border')};
`

const Confirm = styled.p`
  display: flex;
  align-items: center;
  gap: ${props => themeSpace(props.theme, 'xs')};
  margin: 0;
  padding: 0 ${props => themeSpace(props.theme, 'sm')};
  color: ${props => themeColor(props.theme, 'success_text')};
  ${props => themeText(props.theme, 'caption', { props: ['size', 'line', 'weight'], weight: 600 })}

  svg {
    flex: none;
    width: ${props => themeIconSize(props.theme, 'sm')};
    height: ${props => themeIconSize(props.theme, 'sm')};
  }
`

const Notice = styled.p`
  margin: 0;
  color: ${props => themeColor(props.theme, props.$alert ? 'danger_text' : 'success_text')};
  ${props => themeText(props.theme, 'caption', { props: ['size', 'line'] })}
`

const Ready = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${props => themeSpace(props.theme, 'sm')};
  padding: ${props => themeSpace(props.theme, 'md')};
  ${hairline}
  border-color: ${props => themeColor(props.theme, 'success')};
  border-radius: ${props => themeRadius(props.theme, 'lg')};
  background: ${props => themeColor(props.theme, 'success_subtle')};
`

const Change = ({ children, ...props }) => (
  <PieceButton cta={false} appearance='outline' color='neutral' {...props}>{children}</PieceButton>
)

export const SignupReferralField = ({ formState }) => {
  const [, t] = useLanguage()
  const [{ parsePrice }] = useUtils()
  const { conditions } = useReferralProgram()
  const [{ referralCode }, { captureReferralUrl, consumeReferralCode }] = useReferral()
  const typed = useRef(false)
  const inputRef = useRef(null)
  const [code, setCode] = useState(cleanCode(referralCode))
  const [open, setOpen] = useState(false)
  const [summary, setSummary] = useState(Boolean(cleanCode(referralCode)))
  const invitee = conditions?.participants?.invitee
  const rewardLine = inviteeFirstOrderLine(invitee, t, parsePrice)
  const notice = referralMessage(formState?.result?.referral_attribution?.error_code, t)
  const accepted = formState?.result?.referral_attribution?.accepted === true

  useEffect(() => {
    if (!consumeSignupReferralInput()) return
    typed.current = true
    setSummary(false)
    setOpen(true)
    const timer = setTimeout(() => inputRef.current?.focus(), 0)
    return () => clearTimeout(timer)
  }, [])

  useEffect(() => {
    const stored = cleanCode(referralCode)
    if (!stored || typed.current) return
    setCode(stored)
    setSummary(true)
  }, [referralCode])

  const remember = async (next) => {
    const cleaned = cleanCode(next)
    setCode(cleaned)
    if (!cleaned) {
      await consumeReferralCode?.()
      return
    }
    const origin = typeof window === 'undefined' ? '' : window.location.origin
    await captureReferralUrl?.(`${origin}/?referral_code=${encodeURIComponent(cleaned)}`)
  }

  if (!isReferralProgramActive(conditions)) return null

  const hook = rewardLine || t('REFERRAL_FRIEND_CODE_SUB', 'Enter an invitation code shared by a friend')
  const showInput = open && !summary

  if (summary && code) {
    return (
      <Field>
        <Ready>
          <Lead>
            <IconBox $ready><CheckIcon /></IconBox>
            <Copy>
              <strong>
                {t('REFERRAL_INVITE_CODE_LABEL', 'Invite code')} {code} {t('REFERRAL_CODE_READY_WORD', 'ready!')}
              </strong>
              <span>
                {rewardLine || t('REFERRAL_CODE_READY', 'Complete sign up to claim it.')}
              </span>
            </Copy>
          </Lead>
          <Change type='button' appearance='outline' size='sm' onClick={() => { typed.current = true; setSummary(false); setOpen(true) }}>
            {t('CHANGE', 'Change')}
          </Change>
        </Ready>
        {accepted && <Notice role='status'>{t('REFERRAL_CODE_ACCEPTED', 'Referral code applied.')}</Notice>}
        {notice && <Notice $alert role='alert'>{notice}</Notice>}
      </Field>
    )
  }

  return (
    <Field>
      {!showInput && (
        <Card>
          <Toggle type='button' aria-expanded={showInput} onClick={() => { typed.current = true; setOpen(true) }}>
            <Lead>
              <IconBox><GiftIcon /></IconBox>
              <Copy>
                <strong>{t('REFERRAL_HAVE_FRIEND_CODE', "Have a friend's invite code?")}</strong>
                <span>{hook}</span>
              </Copy>
            </Lead>
            <AddCode>
              {t('REFERRAL_ADD_CODE', 'Add code')}
              <ChevronIcon kind='disclose' />
            </AddCode>
          </Toggle>
        </Card>
      )}
      {showInput && (
        <>
          <Shell $filled={code.length > 0}>
            <GiftIcon />
            <CodeInput
              ref={inputRef}
              id='signup-referral-code'
              name='referral_code'
              value={code}
              $filled={code.length > 0}
              maxLength={REFERRAL_CODE_LENGTH}
              autoComplete='off'
              spellCheck={false}
              placeholder={t('REFERRAL_SIGNUP_CODE_PLACEHOLDER', "Friend's invite code (e.g. 460930C7)")}
              aria-label={t('REFERRAL_FRIEND_CODE_LABEL', "Friend's invite code")}
              onChange={(event) => {
                typed.current = true
                setCode(cleanCode(event.target.value))
              }}
              onBlur={(event) => remember(event.target.value)}
            />
            {code && (
              <Clear
                type='button'
                aria-label={t('REFERRAL_CLEAR_CODE', 'Clear code')}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  setCode('')
                  consumeReferralCode?.()
                  inputRef.current?.focus()
                }}
              >
                ×
              </Clear>
            )}
            {code && <Divider aria-hidden='true' />}
            <TextAction
              type='button'
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                setCode('')
                setOpen(false)
                consumeReferralCode?.()
              }}
            >
              {t('CANCEL', 'Cancel')}
            </TextAction>
          </Shell>
          {code && (
            <Confirm>
              <CheckIcon />
              <span>
                {rewardLine
                  ? <>{t('REFERRAL_CODE_WORD', 'Code')} {code}. {rewardLine}</>
                  : <>{t('REFERRAL_CODE_WORD', 'Code')} {code} {t('REFERRAL_WILL_APPLY', 'will be applied when you complete sign up.')}</>}
              </span>
            </Confirm>
          )}
        </>
      )}
      {accepted && <Notice role='status'>{t('REFERRAL_CODE_ACCEPTED', 'Referral code applied.')}</Notice>}
      {notice && <Notice $alert role='alert'>{notice}</Notice>}
    </Field>
  )
}
