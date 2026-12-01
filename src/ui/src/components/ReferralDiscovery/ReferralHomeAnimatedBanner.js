import React, { useState } from 'react'
import styled, { css, keyframes } from 'styled-components'
import { useSession } from '~components/contexts/SessionContext'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useUtils } from '~components/contexts/UtilsContext'

import { Button as PieceButton } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { themeColor, withAlpha } from '~/utils/themeColors'
import { themeControlHeight, themeRadius, themeSize, themeSpace, themeText } from '~/utils/themeTokens'
import { themeMotionEnabled } from '~/utils/themeMotion'
import { closeReferralHomeBanner, isReferralHomeBannerClosed, openReferralModal, rewardOff } from './referralSignals'
import { isReferralProgramActive, useReferralProgram } from './useReferralProgram'

const marquee = keyframes`
  from { transform: translateX(0); }
  to { transform: translateX(-50%); }
`

// One pass of the tape. The theme's slow speed is a state change (at most
// 800ms); the loop is that speed, already in the theme's CSS, times these
// beats. At the default slow speed that is the reference's 18s pass. Linear,
// or the seam hitch. It stops when the theme turns motion off.
const TAPE_BEATS = 60

const tapeDuration = (theme) => `calc(${theme.css.tokens.motion.slow} * ${TAPE_BEATS})`

const fadeBackground = (theme, side) => {
  const solid = themeColor(theme, 'inverse_surface')
  const clear = withAlpha(solid, 0, 'transparent')
  return side === 'right'
    ? `linear-gradient(to left, ${solid}, ${clear})`
    : `linear-gradient(to right, ${solid}, ${clear})`
}

const Bar = styled.div`
  display: flex;
  align-items: center;
  width: 100%;
  height: ${props => themeSize(props.theme, 'lg')};
  overflow: hidden;
  background: ${props => themeColor(props.theme, 'inverse_surface')};
  color: ${props => themeColor(props.theme, 'on_inverse')};

  &:hover .track {
    animation-play-state: paused;
  }
`

const Track = styled.div`
  position: relative;
  display: flex;
  flex: 1;
  align-items: center;
  min-width: 0;
  height: 100%;
  overflow: hidden;
`

const Fade = styled.span`
  position: absolute;
  top: 0;
  bottom: 0;
  z-index: 1;
  width: ${props => props.$side === 'right' ? themeSize(props.theme, 'xl') : themeSpace(props.theme, 'xxl')};
  pointer-events: none;
  background: ${props => fadeBackground(props.theme, props.$side)};
  ${props => props.$side === 'right' ? 'right: 0;' : 'left: 0;'}
`

const Capsules = styled.span`
  display: flex;
  flex: none;
  align-items: center;
  gap: ${props => themeSpace(props.theme, 'sm')};
  ${props => themeMotionEnabled(props.theme) && css`
    @media (prefers-reduced-motion: no-preference) {
      animation: ${marquee} ${tapeDuration(props.theme)} linear infinite;
    }
  `}
`

const Capsule = styled.span`
  flex: none;
  padding: ${props => themeSpace(props.theme, 'xs')} ${props => themeSpace(props.theme, 'md')};
  border-radius: ${props => themeRadius(props.theme, 'full')};
  background: ${props => withAlpha(themeColor(props.theme, 'on_inverse'), 0.12, themeColor(props.theme, 'inverse_surface'))};
  color: ${props => themeColor(props.theme, 'on_inverse')};
  ${props => themeText(props.theme, 'caption', { props: ['size', 'line', 'weight'], weight: 700 })}
  text-transform: uppercase;
  white-space: nowrap;
`

const Pin = styled.div`
  z-index: 2;
  display: flex;
  flex: none;
  align-items: center;
  gap: ${props => themeSpace(props.theme, 'xs')};
  height: 100%;
  padding: 0 ${props => themeSpace(props.theme, 'lg')} 0 ${props => themeSpace(props.theme, 'sm')};
  background: ${props => themeColor(props.theme, 'inverse_surface')};
`

const CloseFace = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: ${props => themeControlHeight(props.theme, 'button', 'sm')};
  height: ${props => themeControlHeight(props.theme, 'button', 'sm')};
  color: ${props => themeColor(props.theme, 'on_inverse')};
`

export const ReferralHomeAnimatedBanner = ({ showWithoutReferrals = false }) => {
  const [, t] = useLanguage()
  const [{ parsePrice }] = useUtils()
  const [{ auth }] = useSession()
  const { loading, conditions, mine } = useReferralProgram()
  const [closed, setClosed] = useState(isReferralHomeBannerClosed)
  const invitees = Array.isArray(mine?.invitees) ? mine.invitees : []
  const noReferrals = !auth || (!loading && invitees.length === 0)
  const visible = showWithoutReferrals ? noReferrals : !auth
  const dismiss = (event) => {
    event.stopPropagation()
    closeReferralHomeBanner()
    setClosed(true)
  }
  if (closed || loading || !isReferralProgramActive(conditions) || !visible) return null
  const rewards = {
    friend: rewardOff(conditions?.participants?.invitee, t('REFERRAL_FRIEND_FALLBACK', '$2.00 off'), parsePrice),
    yours: rewardOff(conditions?.participants?.inviter, t('REFERRAL_YOURS_FALLBACK', '2% off'), parsePrice)
  }

  const items = [
    t('REFERRAL_MARQUEE_GIVE', '🎁 Give _friend_, get _yours_').replace('_friend_', rewards.friend).replace('_yours_', rewards.yours),
    t('REFERRAL_MARQUEE_CLAIM', "✨ Have a friend's code? Claim _friend_ now").replace('_friend_', rewards.friend),
    t('REFERRAL_MARQUEE_COUPONS', '🎟️ Unlock exclusive store coupons'),
    t('REFERRAL_MARQUEE_LEVEL', '🔥 Level up orders to unlock more invites')
  ]
  const loop = [...items, ...items]

  return (
    <Bar>
      <Track>
        <Fade $side='left' />
        <Capsules className='track'>
          {loop.map((item, index) => <Capsule key={`${item}-${index}`}>{item}</Capsule>)}
        </Capsules>
        <Fade $side='right' />
      </Track>
      <Pin>
        <PieceButton cta={false} type='button' color='primary' size='sm' onClick={openReferralModal}>
          {t('REFERRAL_USE_INVITE_CODE', 'Use invite code')}
        </PieceButton>
        <PieceButton cta={false} type='button' appearance='plain' aria-label={t('CLOSE', 'Close')} onClick={dismiss}>
          <CloseFace>
            <Icon name='close' size='sm' />
          </CloseFace>
        </PieceButton>
      </Pin>
    </Bar>
  )
}
