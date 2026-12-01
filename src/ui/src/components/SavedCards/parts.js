import React from 'react'
import styled, { css } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { themeColor } from '~/utils/themeColors'
import { MOBILE_WEB_MAX_WIDTH } from '~/utils/themeCss'
import { themeIconSize, themeSpace, themeText } from '~/utils/themeTokens'
import { Badge } from '~ui/src/styles/Badge'
import { Icon } from '~ui/src/design-system/components/Icon'
import { CardBrandMark } from '~ui/src/components/Icon/brands/CardBrandMark'
import { cardLabel } from './cardData'

/* What the two designs of the saved cards share: the texts that name a card and what removing it means, its badges, its
   brand mark and the line that says where the card is kept. */

export const phone = `@media (width < ${MOBILE_WEB_MAX_WIDTH}px)`

// Text of any script and length (a language +40 % longer, a card named by the customer): it breaks before it overflows
export const wrapText = css`
  min-width: 0;
  overflow-wrap: anywhere;
`

export const sentence = (text, values = {}) => Object.entries(values).reduce((out, [key, value]) => out.replace(`_${key}_`, () => value), text)

/** The words that name a card and say what removing it means (the same in both designs). */
export const useCardCopy = (card) => {
  const [, t] = useLanguage()
  const brandName = card.brandName || t('CARD', 'Card')
  const label = cardLabel(card, brandName)
  // what assistive technology says: "Visa ending in 1881"
  const spoken = card.last4
    ? sentence(t('CARD_ENDING_IN', '_BRAND_ ending in _LAST4_'), { BRAND: brandName, LAST4: card.last4 })
    : brandName
  return {
    brandName,
    label,
    spoken,
    expires: card.expiry ? sentence(t('CARD_EXPIRES_ON', 'Expires _DATE_'), { DATE: card.expiry }) : null,
    removeNamed: sentence(t('CARD_REMOVE_NAMED', 'Remove _CARD_'), { CARD: spoken }),
    title: sentence(t('CARD_REMOVE_TITLE', 'Remove _CARD_?'), { CARD: spoken }),
    body: t('CARD_REMOVE_BODY', 'It will be removed from your account and will not appear when you pay. This cannot be undone: you will have to add it again.'),
    failed: t('CARD_REMOVE_FAILED', 'We could not remove the card. Try again.')
  }
}

/** What a removal shows in its confirmation: the consequence, or what failed (with the gateway's own words when it gave them). */
export const removalText = (copy, removal) => (
  removal.status === 'error'
    ? [copy.failed, removal.error].filter(Boolean).join(' ')
    : copy.body
)

const Badges = styled.span`
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  ${wrapText}
`

/** The marks of a card: Default, Expires soon, Expired. Only what the card's data says. */
export const CardBadges = ({ card, ...rest }) => {
  const [, t] = useLanguage()
  if (!card.isDefault && card.status !== 'soon' && card.status !== 'expired') return null
  return (
    <Badges {...rest}>
      {card.isDefault && <Badge $variant='primary' $size='sm' data-doc-control='saved-card-default'>{t('CARD_DEFAULT', 'Default')}</Badge>}
      {card.status === 'soon' && <Badge $variant='warning' $size='sm' data-doc-control='saved-card-soon'>{t('CARD_EXPIRES_SOON', 'Expires soon')}</Badge>}
      {card.status === 'expired' && <Badge $variant='danger' $size='sm' data-doc-control='saved-card-expired'>{t('CARD_EXPIRED', 'Expired')}</Badge>}
    </Badges>
  )
}

const Mark = styled.span`
  display: inline-flex;
  flex: none;
  color: ${({ theme }) => themeColor(theme, 'text')};

  svg {
    height: ${({ theme, $size }) => themeIconSize(theme, $size)};
    width: auto;
    aspect-ratio: 8 / 5;
  }
`

/** The brand drawn (decorative; the text beside it names the brand). `size` is a level of the theme's icons. */
export const BrandMark = ({ brand, size = 'lg' }) => (
  <Mark $size={size} aria-hidden='true'><CardBrandMark brand={brand} /></Mark>
)

const TrustLine = styled.p`
  display: flex;
  align-items: flex-start;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  margin: 0 0 ${({ theme }) => themeSpace(theme, 'lg')};
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })}
  ${wrapText}

  svg {
    flex: none;
    margin-top: ${({ theme }) => themeSpace(theme, 'xxs')};
    width: ${({ theme }) => themeIconSize(theme, 'sm')};
    height: ${({ theme }) => themeIconSize(theme, 'sm')};
  }
`

/** Where the cards are kept and what the page shows of them. */
export const Trust = (props) => {
  const [, t] = useLanguage()
  return (
    <TrustLine data-doc-section='saved-cards-trust' {...props}>
      <Icon name='lock' />
      <span>{t('SAVED_CARDS_TRUST', 'Your cards are kept by the payment gateway, not on this site. Here you only see the brand and the last 4 digits.')}</span>
    </TrustLine>
  )
}
