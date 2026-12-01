import styled, { css } from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { blockStill, headingText, themeBorderWidth, themeBorderStyle, themeMedia, themePart, themeRadius, themeSpace, themeText } from '~/utils/themeTokens'
import { getThemeCss } from '~/utils/themeCss'
import { cardBoxCss } from '~ui/src/styles/Card'
import { wrap } from '../partsStyles'

/* "Coupons" (`coupon`, implementation notes): each offer is a coupon with its stub (the value, on the start side) and the rest
   beside it. The coupon is components.offer_card; its stub the theme's subtle primary. A phone opens the detail in place;
   from 769px the list and a side panel sit side by side (the width the account pages go from 70% to 75% of the screen). */

// the width from which the account pages are 75% of the screen (styles/Page): the list and the panel go side by side there
const SIDE_BY_SIDE = 769
const WIDE = `@media (width >= ${SIDE_BY_SIDE}px)`
const offerPart = (theme, map) => themePart(theme, 'offer_card', map)
const offerBase = (theme) => getThemeCss(theme, 'offer_card').base

export const SIDE_BY_SIDE_WIDTH = SIDE_BY_SIDE

export const Tools = styled.div`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  width: 100%;
  margin-bottom: ${({ theme }) => themeSpace(theme, 'lg')};

  ${WIDE} {
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: start;
  }
`

export const ToolsSearch = styled.div`
  display: flex;
  width: 100%;
  min-width: 0;

  .search-bar {
    justify-content: flex-start;
    width: 100%;

    .search-field {
      width: 100%;
    }
  }

  ${WIDE} {
    grid-column: 1 / -1;
  }
`

export const Chips = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  min-width: 0;
`

export const StoreFilter = styled.div`
  min-width: ${({ theme }) => themeMedia(theme, 'lg')};
`

// What this cart can use, above the list
export const CartSection = styled.section`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  box-sizing: border-box;
  width: 100%;
  margin-bottom: ${({ theme }) => themeSpace(theme, 'lg')};
  padding: ${({ theme }) => themeSpace(theme, 'md')};
  ${({ theme }) => cardBoxCss(theme, 'card')}
  ${({ theme }) => blockStill(theme)}
`

export const CartHead = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  min-width: 0;

  h2 {
    margin: 0;
    ${wrap}
    ${({ theme }) => headingText(theme, 'h4')}
  }
`

export const CartRows = styled.ul`
  display: grid;
  margin: 0;
  padding: 0;
  list-style: none;
`

export const CartRow = styled.li`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  padding: ${({ theme }) => themeSpace(theme, 'md')} 0;
  border-top: ${({ theme }) => themeBorderWidth(theme, 'thin', { fixed: true })} ${({ theme }) => themeBorderStyle(theme)} ${({ theme }) => themeColor(theme, 'border')};

  > strong {
    ${wrap}
    ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'], weight: 600 })}
  }
`

export const ActionBox = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;
`

export const Columns = styled.div`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  width: 100%;

  ${WIDE} {
    grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
    align-items: start;
  }
`

export const Section = styled.section`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;

  + section {
    margin-top: ${({ theme }) => themeSpace(theme, 'lg')};
  }

  h2 {
    margin: 0;
    ${wrap}
    ${({ theme }) => headingText(theme, 'h4')}
  }
`

export const CouponList = styled.ul`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  margin: 0;
  padding: 0;
  list-style: none;
`

export const Coupon = styled.div`
  box-sizing: border-box;
  min-width: 0;
  /* the stub takes the coupon's own corners (no overflow: hidden, which would cut the keyboard ring) */
  --promotion-radius: ${({ theme }) => themeRadius(theme, 'lg', 'offer_card')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  /* components.offer_card: its box. The chosen one (the open one on a phone, the one in the panel) has the theme's ring */
  ${({ theme }) => offerPart(theme, { background: 'base.background', border: 'base.border', 'border-radius': 'base.radius', 'box-shadow': 'base.shadow' })}
  ${({ theme, $chosen }) => $chosen && css`
    outline: ${themeBorderWidth(theme, 'thick', { fixed: true })} solid ${themeColor(theme, 'primary')};
    outline-offset: -${themeBorderWidth(theme, 'thick', { fixed: true })};
  `}
  ${({ theme }) => blockStill(theme)}

  h3 {
    margin: 0;
    font: inherit;
  }
`

// The coupon's face: the stub and the rest, in one row, the whole of it the control that opens the detail
export const Face = styled.span`
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 3fr) auto;
  align-items: stretch;
  width: 100%;
  min-width: 0;
  text-align: start;
`

export const Stub = styled.span`
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  box-sizing: border-box;
  min-width: 0;
  padding: ${({ theme }) => themeSpace(theme, 'md')};
  background: ${({ theme }) => themeColor(theme, 'primary_subtle')};
  border-start-start-radius: var(--promotion-radius);
  border-end-start-radius: var(--promotion-radius);
  /* the tear line between the stub and the rest, at the coupon's inline end side of the stub */
  border-inline-end: ${({ theme }) => themeBorderWidth(theme, 'thick', { fixed: true })} dashed ${({ theme }) => themeColor(theme, 'border_strong')};
`

export const Info = styled.span`
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  box-sizing: border-box;
  min-width: 0;
  padding: ${({ theme }) => themeSpace(theme, 'md')};
`

export const CouponName = styled.span`
  ${wrap}
  ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'], weight: 700 })}
  /* offer_card's name_color */
  ${({ theme }) => offerPart(theme, { color: 'base.name_color' })}
`

export const Tags = styled.span`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'xs')} ${({ theme }) => themeSpace(theme, 'sm')};
  ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'], weight: 600 })}
`

export const Tag = styled.span`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  ${wrap}
  color: ${({ theme, $tone }) => ($tone === 'success' ? themeColor(theme, 'success_text') : themeColor(theme, 'text'))};
  ${({ $code, theme }) => $code && offerPart(theme, { text: 'base.code_text' })}
`

export const Chevron = styled.span`
  display: flex;
  align-items: center;
  padding-inline: ${({ theme }) => themeSpace(theme, 'md')};
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
`

// The detail under its coupon on a phone, and in the panel beside the list from 769px
export const Expanded = styled.div`
  box-sizing: border-box;
  padding: ${({ theme }) => themeSpace(theme, 'md')};
  border-top: ${({ theme }) => offerBase(theme).divider};
`

export const Panel = styled.aside`
  box-sizing: border-box;
  min-width: 0;
  padding: ${({ theme }) => themeSpace(theme, 'lg')};
  ${({ theme }) => cardBoxCss(theme, 'card')}
  ${({ theme }) => blockStill(theme)}

  ${WIDE} {
    position: sticky;
    top: ${({ theme }) => themeSpace(theme, 'lg')};
  }

  h2 {
    margin: 0 0 ${({ theme }) => themeSpace(theme, 'md')};
    ${wrap}
    ${({ theme }) => headingText(theme, 'h3')}
  }
`

// The design's box: the page's whole width (its parent centers what it holds)
export const Root = styled.div`
  width: 100%;
  min-width: 0;
`
