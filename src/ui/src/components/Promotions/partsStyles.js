import styled, { css } from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { blockStill, headingText, themeBorderWidth, themeIconSize, themeRadius, themeSpace, themeText, themePart } from '~/utils/themeTokens'
import { srOnlyCss } from '~ui/src/styles/Rules'
import { cardBoxCss } from '~ui/src/styles/Card'
import { MOBILE_TOUCH_QUERY } from '~ui/src/styles/TouchSlot'

/* What both designs of the offers page  share: the value, the end line, the stack of store logos, the code with
   its Copy button, the list of conditions and the stores of the detail. Every value is the theme's; the sides are logical
   (start / end) so a right-to-left language mirrors them. */

// offer_card's code box (code_background, code_radius, code_shadow) and its text (code_text, code_color)
const offerPart = (theme, map) => themePart(theme, 'offer_card', map)

export const wrap = css`
  min-width: 0;
  overflow-wrap: anywhere;
`

export const LiveRegion = styled.p`
  ${srOnlyCss}
`

// "30%" / "$5.00" / "Free delivery": the first thing an offer says, in the theme's heading type and primary color
export const Value = styled.span`
  display: block;
  ${wrap}
  ${({ theme, $size }) => headingText(theme, $size === 'lg' ? 'h2' : 'h3')}
  color: ${({ theme }) => themeColor(theme, 'primary_text')};
  ${({ theme }) => blockStill(theme)}
`

export const ValueNote = styled.span`
  display: block;
  ${wrap}
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
`

export const EndLine = styled.p`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  margin: 0;
  ${wrap}
  color: ${({ theme, $urgent }) => ($urgent ? themeColor(theme, 'danger_text') : themeColor(theme, 'text_muted'))};
  ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'], weight: 600 })}

  svg {
    flex: none;
    width: ${({ theme }) => themeIconSize(theme, 'sm')};
    height: ${({ theme }) => themeIconSize(theme, 'sm')};
  }
`

export const StoresRow = styled.p`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  margin: 0;
  ${wrap}
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
`

// Up to three logos, each over the one before it, with a ring of the surface so they read apart
export const Stack = styled.span`
  display: inline-flex;
  flex: none;
  padding-inline-start: ${({ theme }) => themeSpace(theme, 'sm')};
`

export const StackItem = styled.span`
  display: inline-flex;
  margin-inline-start: -${({ theme }) => themeSpace(theme, 'sm')};
  border-radius: ${({ theme }) => themeRadius(theme, 'full')};
  box-shadow: 0 0 0 ${({ theme }) => themeBorderWidth(theme, 'thick', { fixed: true })} ${({ theme }) => themeColor(theme, 'surface')};
`

export const Facts = styled.ul`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  margin: 0;
  padding: 0;
  list-style: none;
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })}

  li {
    ${wrap}
  }
`

export const Hint = styled.p`
  margin: 0;
  ${wrap}
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
`

// The code of a coupon offer and its Copy button: the code box of offer_card. The button always stays beside the code (at its
// end) and a long code wraps inside its own room, so every card of a list is laid out the same
export const CodeRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  min-width: 0;
  box-sizing: border-box;
  padding: ${({ theme }) => themeSpace(theme, 'xs')} ${({ theme }) => themeSpace(theme, 'sm')};
  ${({ theme }) => offerPart(theme, { 'background-color': 'base.code_background', 'border-radius': 'base.code_radius', 'box-shadow': 'base.code_shadow' })}
  ${({ theme }) => blockStill(theme)}
`

export const CodeText = styled.span`
  flex: 1 1 0;
  ${wrap}
  font-variant-numeric: tabular-nums;
  ${({ theme }) => offerPart(theme, { text: 'base.code_text', color: 'base.code_color' })}
`

// The detail: the offer's own page, the same content in a dialog, in place under its coupon or in a side panel
export const Detail = styled.div`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;
  text-align: start;
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => blockStill(theme)}
`

export const DetailHeading = styled.h3`
  margin: 0;
  ${wrap}
  ${({ theme }) => headingText(theme, 'h4')}
`

export const Phrase = styled.p`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: ${({ theme }) => themeSpace(theme, 'xs')} ${({ theme }) => themeSpace(theme, 'sm')};
  margin: 0;
  ${wrap}
  ${({ theme }) => themeText(theme, 'body_lg', { props: ['size', 'line'] })}
`

export const Description = styled.p`
  margin: 0;
  ${wrap}
  ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })}
  ${({ theme }) => offerPart(theme, { text: 'base.description_text', color: 'base.description_color' })}
`

export const DetailImage = styled.div`
  width: 100%;
  aspect-ratio: 16 / 9;
  background-size: cover;
  background-position: center;
  ${({ theme }) => offerPart(theme, { 'border-radius': 'base.image_radius', 'box-shadow': 'base.image_shadow' })}
`

export const StoreList = styled.ul`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  margin: 0;
  padding: 0;
  list-style: none;
`

// A store: a card of the theme (components.card), its logo, its name and the button that takes the customer there
export const StoreRow = styled.li`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  box-sizing: border-box;
  padding: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => themeSpace(theme, 'md')};
  ${({ theme }) => cardBoxCss(theme, 'card')}
  ${({ theme }) => blockStill(theme)}
`

// The name of a store in its row: it takes the room the logo (a span too) and the button leave
export const StoreName = styled.span`
  flex: 1;
  ${wrap}
  ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'], weight: 600 })}
`

// A line that says what went wrong, or what the cart answered, next to the control that caused it
export const Notice = styled.p`
  display: flex;
  align-items: flex-start;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  margin: 0;
  ${wrap}
  color: ${({ theme, $tone }) => themeColor(theme, $tone === 'danger' ? 'danger_text' : $tone === 'success' ? 'success_text' : 'text_muted')};
  ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'], weight: 600 })}

  svg {
    flex: none;
    width: ${({ theme }) => themeIconSize(theme, 'sm')};
    height: ${({ theme }) => themeIconSize(theme, 'sm')};
  }
`

// The search field of the page: on touch the field itself is 44 px high (the theme may paint it lower)
export const TouchSearch = styled.div`
  display: contents;

  @media ${MOBILE_TOUCH_QUERY} {
    input {
      /* touch-target */ min-height: 44px;
    }
  }
`
