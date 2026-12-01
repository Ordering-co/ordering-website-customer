import React, { useEffect, useState } from 'react'
import { ReferralGlyph23 } from '~ui/src/components/Icon/referralGlyphs'
import styled from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { useSession } from '~components/contexts/SessionContext'
import { useEvent } from '~components/contexts/EventContext'
import { Dialog, DialogContent } from '~ui/src/design-system/components/Dialog'

import { Button as PieceButton } from '~ui/src/design-system/components/Button'
import { themeColor } from '~/utils/themeColors'
import { themeBorderStyle, themeBorderWidth, themePart, themeRadius, themeSize, themeSpace, themeText } from '~/utils/themeTokens'
import { rewardOff } from './referralSignals'
import { useReferralProgram } from './useReferralProgram'

const Stack = styled.div`
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: ${props => themeSpace(props.theme, 'md')};
`

const Eyebrow = styled.span`
  padding: ${props => themeSpace(props.theme, 'xxs')} ${props => themeSpace(props.theme, 'sm')};
  border-radius: ${props => themeRadius(props.theme, 'full')};
  background: ${props => themeColor(props.theme, 'primary_subtle')};
  color: ${props => themeColor(props.theme, 'primary_text')};
  ${props => themeText(props.theme, 'caption', { props: ['size', 'line', 'weight'], weight: 700 })}
  text-transform: uppercase;
`

const Title = styled.h2`
  margin: 0;
  padding-right: calc(${props => themeSize(props.theme, 'md')} + ${props => themeSpace(props.theme, 'sm')});
  color: ${props => themeColor(props.theme, 'text')};
  ${props => themePart(props.theme, 'modal', { text: 'base.title' })}
`

const Subtitle = styled.p`
  margin: 0;
  color: ${props => themeColor(props.theme, 'text')};
  ${props => themeText(props.theme, 'body', { props: ['size', 'line'] })}
`

const Mark = styled.strong`
  color: ${props => themeColor(props.theme, 'primary_text')};
`

const Callout = styled.p`
  margin: 0;
  padding: ${props => themeSpace(props.theme, 'md')};
  border-width: ${props => themeBorderWidth(props.theme, 'thin', { fixed: true })};
  border-style: ${props => themeBorderStyle(props.theme)};
  border-color: ${props => themeColor(props.theme, 'border')};
  border-radius: ${props => themeRadius(props.theme, 'lg')};
  background: ${props => themeColor(props.theme, 'surface_alt')};
  color: ${props => themeColor(props.theme, 'text_muted')};
  ${props => themeText(props.theme, 'caption', { props: ['size', 'line'] })}
`

const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${props => themeSpace(props.theme, 'sm')};
`

const EarnButton = ({ children, ...props }) => (
  <PieceButton cta={false} color='primary' {...props}>{children}</PieceButton>
)

const CodeBox = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${props => themeSpace(props.theme, 'sm')};
  width: 100%;
  box-sizing: border-box;
  padding: ${props => themeSpace(props.theme, 'md')};
  border-width: ${props => themeBorderWidth(props.theme, 'thin', { fixed: true })};
  border-style: ${props => themeBorderStyle(props.theme)};
  border-color: ${props => themeColor(props.theme, 'border')};
  border-radius: ${props => themeRadius(props.theme, 'lg')};
  background: ${props => themeColor(props.theme, 'surface_alt')};
`

const Track = styled.div`
  width: 100%;
  height: ${props => themeSpace(props.theme, 'sm')};
  border-radius: ${props => themeRadius(props.theme, 'full')};
  background: ${props => themeColor(props.theme, 'border')};
  overflow: hidden;
`

const Fill = styled.div`
  width: ${props => props.$percent}%;
  height: 100%;
  background: ${props => themeColor(props.theme, 'primary')};
`

const LoginRow = styled.div`
  position: relative;
  align-self: stretch;
`

const LoginLineWrap = styled.span`
  display: inline-block;
  max-width: calc(100% - ${props => themeSize(props.theme, 'xl')} - ${props => themeSpace(props.theme, 'xl')});
`

const LoginLine = ({ children, ...props }) => (
  <LoginLineWrap>
    <PieceButton appearance='link' linkVariant='muted' size='sm' cta={false} type='button' {...props}>
      {children}
    </PieceButton>
  </LoginLineWrap>
)

const GiftArt = styled.span`
  position: absolute;
  right: 0;
  /* the viewBox ends at the box, so this edge is the box bottom, on the login line */
  bottom: 0;
  z-index: 1;
  color: ${props => themeColor(props.theme, 'primary')};
  pointer-events: none;
  --gift-ribbon: ${props => themeColor(props.theme, 'surface')};
  --gift-shade: ${props => themeColor(props.theme, 'primary_subtle')};

  svg {
    display: block;
    width: calc(${props => themeSize(props.theme, 'xl')} + ${props => themeSpace(props.theme, 'xl')});
    height: auto;
  }
`

const GiftSvg = () => (
  <ReferralGlyph23 />
)

export const ReferralProgramModal = ({ open, onClose, onSignup, onSignupWithCode, onLogin }) => {
  const program = useReferralProgram()
  const [, t] = useLanguage()
  const [{ parsePrice }] = useUtils()
  const [{ auth }] = useSession()
  const [events] = useEvent()
  const [copied, setCopied] = useState(false)
  const friend = rewardOff(program?.conditions?.participants?.invitee, t('REFERRAL_FRIEND_FALLBACK', '$2.00 off'), parsePrice)
  const yours = rewardOff(program?.conditions?.participants?.inviter, t('REFERRAL_YOURS_FALLBACK', '2% off'), parsePrice)
  const mine = program?.mine
  const remaining = Number(mine?.remaining_rewarded_invites) || 0
  const completed = Number(mine?.completed_orders_count) || 0
  const next = mine?.next_unlock
  const required = Number(next?.orders_required) || 0
  const percent = required > 0 ? Math.min(100, Math.round((completed / required) * 100)) : 0

  useEffect(() => {
    if (!copied) return undefined
    const timer = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(timer)
  }, [copied])

  const copy = async () => {
    if (!mine?.code || !navigator.clipboard?.writeText) return
    try {
      await navigator.clipboard.writeText(mine.code)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  const goInvite = () => {
    onClose()
    events.emit('go_to_page', { page: 'invite' })
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onClose() }}>
      <DialogContent size='sm'>
      <Stack>
        <Eyebrow>{t('REFERRAL_PROGRAM', 'Referral program')}</Eyebrow>
        <Title id='referral-modal-title'>{t('REFERRAL_INVITE_FRIENDS', 'Invite friends, earn rewards')}</Title>
        <Subtitle>
          {t('REFERRAL_GIVE_FRIENDS', 'Give friends')} <Mark>{friend}</Mark> {t('REFERRAL_THEIR_FIRST', 'their first qualifying order, and get')} <Mark>{yours}</Mark> {t('REFERRAL_YOURS_AFTER', 'yours once their order is completed.')}
        </Subtitle>
        {!auth && (
          <>
            <Callout>
              {t('REFERRAL_GUEST_CALLOUT', "Create an account to share your personal invite link, or apply a friend's invite code at sign up to claim your welcome discount.")}
            </Callout>
            <Actions>
              <EarnButton type='button' color='primary' onClick={onSignup}>{t('REFERRAL_SIGNUP_EARN', 'Sign up & start earning')}</EarnButton>
              <PieceButton cta={false} type='button' appearance='outline' onClick={onSignupWithCode}>{t('REFERRAL_HAVE_FRIEND', "Have a friend's code?")}</PieceButton>
            </Actions>
            <LoginRow>
              <LoginLine size='sm' onClick={onLogin}>
                {t('REFERRAL_ALREADY_ACCOUNT', 'Already have an account? Log in')}
              </LoginLine>
              <GiftArt><GiftSvg /></GiftArt>
            </LoginRow>
          </>
        )}
        {auth && remaining > 0 && (
          <>
            <CodeBox>
              <span>
                <strong>{mine?.code}</strong>
                {' '}
                <Eyebrow>
                  {remaining === 1 ? t('REFERRAL_ONE_LEFT', '1 left') : t('REFERRAL_N_LEFT', '_count_ left').replace('_count_', String(remaining))}
                </Eyebrow>
              </span>
              <PieceButton
                cta={false}
                type='button'
                color='primary'
                size='sm'
                onClick={copy}
                aria-label={copied ? t('REFERRAL_COPIED', 'Copied') : t('REFERRAL_COPY_CODE_NAMED', 'Copy code (_code_)').replace('_code_', mine?.code || '')}
              >
                {copied ? t('REFERRAL_COPIED', 'Copied') : t('COPY_CODE', 'Copy code')}
              </PieceButton>
            </CodeBox>
            <EarnButton type='button' color='primary' onClick={goInvite}>{t('REFERRAL_GO_INVITE', 'Go to Invite & Earn')}</EarnButton>
          </>
        )}
        {auth && remaining === 0 && (
          <>
            <Subtitle>
              {required > 0
                ? t('REFERRAL_ORDERS_OF', '_done_/_required_ orders completed').replace('_done_', String(completed)).replace('_required_', String(required))
                : t('REFERRAL_NO_INVITES', 'No invites left right now.')}
            </Subtitle>
            {required > 0 && (
              <>
                <Track aria-hidden='true'><Fill $percent={percent} /></Track>
                <Subtitle>
                  {t('REFERRAL_COMPLETE_MORE', 'Complete _count_ more orders to unlock +_granted_ invite')
                    .replace('_count_', String(next?.orders_remaining ?? 0))
                    .replace('_granted_', String(next?.invites_granted ?? 0))}
                </Subtitle>
              </>
            )}
            <EarnButton type='button' color='primary' onClick={goInvite}>{t('REFERRAL_VIEW_TIERS', 'View unlock tiers')}</EarnButton>
          </>
        )}
        {auth && <GiftArt><GiftSvg /></GiftArt>}
      </Stack>
      </DialogContent>
    </Dialog>
  )
}
