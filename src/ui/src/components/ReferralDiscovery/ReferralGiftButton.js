import React, { useEffect, useState } from 'react'
import styled from 'styled-components'
import { ReferralGlyph22 } from '~ui/src/components/Icon/referralGlyphs'
import { hasReferralAttention, isReferralProgramActive, useReferralProgram } from './useReferralProgram'
import { Button as PieceButton } from '~ui/src/design-system/components/Button'
import { useLanguage } from '~components/contexts/LanguageContext'
import { themeColor } from '~/utils/themeColors'
import { themeBorderStyle, themeBorderWidth, themeControlHeight, themeIconSize, themeRadius, themeSpace } from '~/utils/themeTokens'

// Novelty mark on the header gift. Opening the control writes this and
// drops the dot in every mounted copy (desktop and the narrow header).
export const REFERRAL_GIFT_SEEN_KEY = 'ordering.referralGiftSeen'

const seenListeners = new Set()

const readGiftSeen = () => {
  try {
    return window.localStorage.getItem(REFERRAL_GIFT_SEEN_KEY) === '1'
  } catch {
    return false
  }
}

const markGiftSeen = () => {
  try {
    window.localStorage.setItem(REFERRAL_GIFT_SEEN_KEY, '1')
  } catch {
    // Private mode still clears the dot for this tab.
  }
  seenListeners.forEach((notify) => notify(true))
}

const useGiftSeen = () => {
  const [seen, setSeen] = useState(readGiftSeen)
  useEffect(() => {
    seenListeners.add(setSeen)
    setSeen(readGiftSeen())
    return () => { seenListeners.delete(setSeen) }
  }, [])
  return seen
}

const asButton = (Face) => {
  const Control = ({ children, ...props }) => (
    <PieceButton appearance='plain' cta={false} {...props}>
      <Face>{children}</Face>
    </PieceButton>
  )
  return Control
}

const ButtonFace = styled.span`
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: ${props => themeControlHeight(props.theme, 'button', 'sm')};
  height: ${props => themeControlHeight(props.theme, 'button', 'sm')};
  padding: 0;
  border-width: ${props => themeBorderWidth(props.theme, 'thin')};
  border-style: ${props => themeBorderStyle(props.theme)};
  border-color: ${props => themeColor(props.theme, 'border')};
  border-radius: ${props => themeRadius(props.theme, 'full')};
  background: ${props => themeColor(props.theme, 'surface')};
  color: ${props => themeColor(props.theme, 'primary')};
  cursor: pointer;

  svg {
    width: ${props => themeIconSize(props.theme, 'md')};
    height: ${props => themeIconSize(props.theme, 'md')};
  }
`
const Button = asButton(ButtonFace)

const Dot = styled.span`
  position: absolute;
  top: 0;
  right: 0;
  width: ${props => themeSpace(props.theme, 'sm')};
  height: ${props => themeSpace(props.theme, 'sm')};
  border-width: ${props => themeBorderWidth(props.theme, 'thin')};
  border-style: ${props => themeBorderStyle(props.theme)};
  border-color: ${props => themeColor(props.theme, 'surface')};
  border-radius: ${props => themeRadius(props.theme, 'full')};
  background: ${props => themeColor(props.theme, 'primary')};
`

const onStoreRoute = (pathname) => (
  pathname === '/store' || (typeof pathname === 'string' && pathname.startsWith('/store/'))
)

export const ReferralGiftButton = ({ isHome, pathname, auth, onClick }) => {
  const [, t] = useLanguage()
  const { conditions, mine } = useReferralProgram()
  const seen = useGiftSeen()
  const show = isReferralProgramActive(conditions) && (
    Boolean(isHome) || pathname === '/search' || onStoreRoute(pathname)
  )
  if (!show) return null
  const open = (event) => {
    markGiftSeen()
    if (onClick) onClick(event)
  }
  const showDot = !seen && (!auth || hasReferralAttention(mine, auth))
  return (
    <Button type='button' aria-label={t('INVITE_AND_EARN', 'Invite and earn')} onClick={open}>
      <ReferralGlyph22 />
      {showDot && <Dot aria-hidden='true' />}
    </Button>
  )
}
