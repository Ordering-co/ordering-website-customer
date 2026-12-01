import React, { useEffect, useState } from 'react'
import { ReferralGlyph20, ReferralGlyph21 } from '~ui/src/components/Icon/referralGlyphs'
import styled from 'styled-components'
import { useApi } from '~components/contexts/ApiContext'
import { useEvent } from '~components/contexts/EventContext'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { useSession } from '~components/contexts/SessionContext'
import { isReferralProgramActive, useReferralProgram } from '../ReferralDiscovery/useReferralProgram'

import { Button as PieceButton } from '~ui/src/design-system/components/Button'
import { themeColor } from '~/utils/themeColors'
import { getThemeCss } from '~/utils/themeCss'
import { themeBorderStyle, themeBorderWidth, themeIconSize, themePart, themeRadius, themeSize, themeSpace, themeText } from '~/utils/themeTokens'

const COMPLETED = [1, 11, 15]

const Card = styled.section`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${props => themeSpace(props.theme, 'md')};
  width: 100%;
  box-sizing: border-box;
  margin: ${props => themeSpace(props.theme, 'xl')} 0 ${props => themeSpace(props.theme, 'md')};
  ${props => themePart(props.theme, 'card', { background: 'base.background', 'border-radius': 'base.radius', 'box-shadow': 'base.shadow', padding: 'base.padding' })}
  border-width: ${props => themeBorderWidth(props.theme, 'thin', { fixed: true })};
  border-style: ${props => themeBorderStyle(props.theme)};
  border-color: ${props => themeColor(props.theme, 'border')};
  /* the order header zeros its children's margins; this one has to win */
  &&& {
    margin-top: ${props => themeSpace(props.theme, 'xl')};
  }
`

const Lead = styled.div`
  display: flex;
  align-items: flex-start;
  gap: ${props => themeSpace(props.theme, 'sm')};
  min-width: 0;
  /* with a basis of 0 the copy never wrapped under the buttons: it shrank to a 70 px column and its title came out of it */
  flex: 1 1 14em;
`

const IconBadge = styled.span`
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: ${props => themeSize(props.theme, 'md')};
  height: ${props => themeSize(props.theme, 'md')};
  border-radius: ${props => getThemeCss(props.theme, 'button').shapes.icon.radius};
  background: ${props => themeColor(props.theme, 'primary_subtle')};
  color: ${props => themeColor(props.theme, 'primary')};

  svg {
    width: ${props => themeIconSize(props.theme, 'sm')};
    height: ${props => themeIconSize(props.theme, 'sm')};
  }
`

const Copy = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${props => themeSpace(props.theme, 'xxs')};
  min-width: 0;
  flex: 1;
`

const Title = styled.h2`
  margin: 0;
  color: ${props => themeColor(props.theme, 'text')};
  ${props => themeText(props.theme, 'h4', { props: ['size', 'line', 'weight'] })}
`

const Amount = styled.span`
  color: ${props => themeColor(props.theme, 'primary')};
`

const Subtitle = styled.p`
  margin: 0;
  color: ${props => themeColor(props.theme, 'text_muted')};
  ${props => themeText(props.theme, 'body', { props: ['size', 'line'] })}
`

const ProgressRow = styled.div`
  display: flex;
  align-items: center;
  gap: ${props => themeSpace(props.theme, 'sm')};
`

const Track = styled.div`
  flex: 1 1 auto;
  min-width: ${props => themeSize(props.theme, 'xl')};
  height: ${props => themeSpace(props.theme, 'sm')};
  border-radius: ${props => themeRadius(props.theme, 'full')};
  background: ${props => themeColor(props.theme, 'border')};
  overflow: hidden;
`

const Fill = styled.div`
  height: 100%;
  width: ${props => props.$percent}%;
  background: ${props => themeColor(props.theme, 'primary')};
`

const ProgressLabel = styled.span`
  flex: none;
  color: ${props => themeColor(props.theme, 'text_muted')};
  ${props => themeText(props.theme, 'caption', { props: ['size', 'line'] })}
  white-space: nowrap;
`

const TargetIcon = () => (
  <ReferralGlyph20 />
)

const GiftIcon = () => (
  <ReferralGlyph21 />
)

const offerText = (participant, t, parsePrice) => {
  if (participant?.value == null || participant.value === '') return null
  const amount = Number(participant.value)
  const value = participant.value_kind === 'percentage'
    ? `${participant.value}%`
    : (Number.isFinite(amount) && typeof parsePrice === 'function' ? parsePrice(amount) : null)
  if (!value) return null
  return t('REFERRAL_OFF', '_value_ off').replace('_value_', value)
}

const RewardHeadline = ({ conditions, t, parsePrice }) => {
  const friend = offerText(conditions?.participants?.invitee, t, parsePrice)
  const yours = offerText(conditions?.participants?.inviter, t, parsePrice)
  if (!friend || !yours) return t('INVITE_A_FRIEND_GET_REWARDED', 'Invite a friend, get rewarded')
  return (
    <>
      {t('GIVE', 'Give')} <Amount>{friend}</Amount>, {t('GET', 'Get')} <Amount>{yours}</Amount>
    </>
  )
}

export const OrderInviteBanner = ({ order }) => {
  const [, t] = useLanguage()
  const [{ parsePrice }] = useUtils()
  const [events] = useEvent()
  const [ordering] = useApi()
  const [{ token, user }] = useSession()
  const [program, setProgram] = useState(null)
  const { conditions } = useReferralProgram()
  const [copied, setCopied] = useState(false)
  const status = parseInt(order?.status, 10)

  useEffect(() => {
    // no program, nothing to ask for: the conditions come from the page's shared answer
    if (!order || !COMPLETED.includes(status) || !user?.id || !token || !ordering?.root || !isReferralProgramActive(conditions)) return undefined
    let alive = true
    const headers = {
      'Content-Type': 'application/json',
      ...(ordering.appId ? { 'X-App-X': ordering.appId } : {}),
      ...(ordering.appInternalName ? { 'X-INTERNAL-PRODUCT-X': ordering.appInternalName } : {}),
      Authorization: `Bearer ${token}`
    }
    fetch(`${ordering.root}/referral_program/mine`, { method: 'GET', headers })
      .then((response) => response.json())
      .then((mineResponse) => {
        if (!alive || mineResponse?.error) return
        setProgram({ conditions, mine: mineResponse?.result })
      }).catch(() => {})
    return () => { alive = false }
  }, [order, conditions, ordering?.appId, ordering?.appInternalName, ordering?.root, status, token, user?.id])

  useEffect(() => {
    if (!copied) return undefined
    const timer = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(timer)
  }, [copied])

  if (!order || !COMPLETED.includes(status) || !program) return null

  const remaining = Number(program.mine?.remaining_rewarded_invites) || 0
  const completedOrders = Number(program.mine?.completed_orders_count) || 0
  const nextUnlock = program.mine?.next_unlock
  const code = program.mine?.code
  const openInvite = () => events.emit('go_to_page', { page: 'invite' })
  const copyCode = async () => {
    if (!code || !navigator.clipboard?.writeText) return
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  if (remaining > 0) {
    const ready = t('REFERRAL_INVITES_READY', 'You have _count_ referral _invites_ ready to share')
      .replace('_count_', String(remaining))
      .replace('_invites_', remaining === 1 ? t('REFERRAL_INVITE_WORD', 'invite') : t('REFERRAL_INVITES_WORD', 'invites'))
    return (
      <Card aria-label={t('INVITE_AND_EARN', 'Invite and earn')}>
        <Lead>
          <IconBadge><GiftIcon /></IconBadge>
          <Copy>
            <Title><RewardHeadline conditions={program.conditions} t={t} parsePrice={parsePrice} /></Title>
            <Subtitle>{t('REFERRAL_WAITING_FOOD', 'Waiting for your food? Share your referral code with a friend so you both save.')}</Subtitle>
            <Subtitle>{ready}</Subtitle>
          </Copy>
        </Lead>
        {code && (
          <PieceButton cta={false} type='button' appearance='outline' color='primary' onClick={copyCode}>
            {copied ? t('REFERRAL_COPIED', 'Copied') : code}
          </PieceButton>
        )}
        <PieceButton cta={false} type='button' color='primary' onClick={openInvite}>
          {t('REFERRAL_INVITE_AND_EARN_CTA', 'Invite & earn')}
        </PieceButton>
      </Card>
    )
  }

  const required = Number(nextUnlock?.orders_required) || 0
  const percent = required > 0 ? Math.min(100, Math.round((completedOrders / required) * 100)) : 0
  const remainingOrders = Number(nextUnlock?.orders_remaining) || 0
  const granted = Number(nextUnlock?.invites_granted) || 0
  const inviteWord = granted === 1 ? t('REFERRAL_INVITE_WORD', 'invite') : t('REFERRAL_INVITES_WORD', 'invites')
  const closer = nextUnlock
    ? t('REFERRAL_CLOSER_TO_UNLOCK', 'This order gets you closer to unlocking your next +_granted_ referral _invites_.')
      .replace('_granted_', String(granted))
      .replace('_invites_', inviteWord)
    : t('REFERRAL_ORDER_CLOSER', 'This order gets you closer to your next invite!')
  const progressLabel = required > 0
    ? t('REFERRAL_ORDERS_PROGRESS', '_done_ of _required_ orders completed (_left_ more to go)')
      .replace('_done_', String(completedOrders))
      .replace('_required_', String(required))
      .replace('_left_', String(remainingOrders))
    : ''

  return (
    <Card aria-label={t('INVITE_AND_EARN', 'Invite and earn')}>
      <Lead>
        <IconBadge><TargetIcon /></IconBadge>
        <Copy>
          <Title><RewardHeadline conditions={program.conditions} t={t} parsePrice={parsePrice} /></Title>
          <Subtitle>{closer}</Subtitle>
          {progressLabel && (
            <ProgressRow>
              <Track aria-hidden='true'><Fill $percent={percent} /></Track>
              <ProgressLabel>{progressLabel}</ProgressLabel>
            </ProgressRow>
          )}
        </Copy>
      </Lead>
      <PieceButton cta={false} type='button' appearance='outline' color='primary' onClick={openInvite}>
        {t('REFERRAL_VIEW_UNLOCK_TIERS', 'View unlock tiers')}
      </PieceButton>
    </Card>
  )
}
