import styled from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { getThemeCss } from '~/utils/themeCss'
import { cardHoverCss, themeBorderStyle, themeBorderWidth, themeOpacity } from '~/utils/themeTokens'
import { cardBoxCss, stretchedCardCss } from '~ui/src/styles/Card'

/* A store as a card (implementation notes, B1): the one look of a store in the listing's list design and in the home's nearby
   list. The card is the values of `business_card`, one link (the name, stretched over it) and an arrow at its end. */

// A line between things (the toolbar's, a skeleton card's, the fine line of a card): the token `border` at its fixed
// width. `themeBorderWidth` without `fixed` is Identity's, 0 by default: the line would be gone.
export const fineLine = (theme) => `${themeBorderWidth(theme, 'thin', { fixed: true })} ${themeBorderStyle(theme)} ${themeColor(theme, 'border')}`

// The card's own border; a card with none (Identity draws none by default) gets the fine line of the theme
export const storeCardBorder = (theme) => (parseFloat(getThemeCss(theme, 'business_card').base.border) > 0 ? getThemeCss(theme, 'business_card').base.border : fineLine(theme))

// The arrow that says the card opens: at its end, mirrored right to left
export const StoreCardArrow = styled.span`
  display: inline-grid;
  place-items: center;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
`

// What a card looks like: the values of `business_card` (background, radius, shadow, space) and its border
export const storeCardLookCss = (theme) => `
  box-sizing: border-box;
  ${cardBoxCss(theme, 'business_card', { padding: true })}
  border: ${storeCardBorder(theme)};
`

// A store: the card is one link (the name, stretched over it), the hover of `business_card`, the arrow and the name
// answer to it, and the controls inside (the heart, Schedule) sit over the link
export const storeCardCss = (theme) => `
  ${stretchedCardCss(theme, 'business_card')}
  /* the card's controls sit over its link with a z-index of their own: kept inside the card, so sticky controls stay over them */
  isolation: isolate;
  ${storeCardLookCss(theme)}
  ${cardHoverCss(theme, 'business_card')}
  &:hover [data-card-link] {
    text-decoration: underline;
  }
  &:hover ${StoreCardArrow} {
    color: ${themeColor(theme, 'primary_text')};
  }
  &:has([data-card-link]:active) {
    opacity: ${themeOpacity(theme, 'pressed')};
  }
`
