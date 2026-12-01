import styled, { css } from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { blockStill, headingText, themeMedia, themePart, themeSpace, themeText } from '~/utils/themeTokens'
import { getThemeCss, getThemeMobileCss } from '~/utils/themeCss'
import { wrap } from '../partsStyles'

/* The refined offer cards (`classic`, implementation notes): the cards of today with the value first, where the offer works, when it
   ends and its code with a Copy button; "View details" opens the detail in a dialog. The card is components.offer_card. */

const offerPart = (theme, map) => themePart(theme, 'offer_card', map)
const offerBase = (theme) => getThemeCss(theme, 'offer_card').base
const offerMobile = (theme) => getThemeMobileCss(theme, 'offer_card')?.base || {}

export const CardList = styled.ul`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  width: 100%;
  margin: 0;
  padding: 0;
  list-style: none;
`

export const Card = styled.article`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  box-sizing: border-box;
  min-width: 0;
  color: ${({ theme }) => themeColor(theme, 'text')};
  /* components.offer_card: its box, and its padding (mobile_web below 576px) */
  ${({ theme }) => css`
    ${offerPart(theme, { background: 'base.background', border: 'base.border', 'border-radius': 'base.radius', 'box-shadow': 'base.shadow' })}
    padding: ${offerMobile(theme).padding ?? offerBase(theme).padding};
    @media (min-width: 576px) {
      padding: ${offerBase(theme).padding};
    }
  `}
  /* the card is not a control (its buttons are): no hover, its shadow in every state */
  ${({ theme }) => blockStill(theme)}
`

export const CardHead = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
`

export const Name = styled.h2`
  margin: 0;
  ${wrap}
  ${({ theme }) => headingText(theme, 'h4')}
  /* offer_card's name_text and name_color */
  ${({ theme }) => offerPart(theme, { text: 'base.name_text', color: 'base.name_color' })}
`

export const Conditions = styled.p`
  margin: 0;
  ${wrap}
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
`

export const CardFoot = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  padding-top: ${({ theme }) => themeSpace(theme, 'md')};
  /* offer_card's own line (divider) between the card and its actions */
  border-top: ${({ theme }) => offerBase(theme).divider};

  > :first-child {
    flex: 1 1 ${({ theme }) => themeMedia(theme, 'xl')};
    min-width: 0;
  }
`

export const DialogBody = styled.div`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;
`
