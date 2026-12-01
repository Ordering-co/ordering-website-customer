import styled from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { logoPlateCss } from '~ui/src/styles/Logo'
import {
  headingText,
  themeBorderStyle,
  themeBorderWidth,
  themeRadius,
  themeSize,
  themeSpace,
  themeText
} from '~/utils/themeTokens'
import { MOBILE_WEB_MAX_WIDTH } from '~/utils/themeCss'

/* What the two designs of the orders page share: a store's logo, the thumbnails of the dishes and the parts of the
   page that are not orders (its empty and error states, the link to the wallet). Every value is the theme's. */

export const phone = `@media (width < ${MOBILE_WEB_MAX_WIDTH}px)`

export const wrapText = 'min-width: 0; overflow-wrap: anywhere;'

/* The logo of the store (two overlapped when the order has several); the box is a control's size (tokens.size) */
export const Logos = styled.span`
  display: inline-flex;
  flex: none;

  img, .initial {
    box-sizing: border-box;
    display: block;
    width: ${({ theme, $size }) => themeSize(theme, $size || 'md')};
    height: ${({ theme, $size }) => themeSize(theme, $size || 'md')};
    object-fit: cover;
    border: ${({ theme }) => themeBorderWidth(theme, 'thin')} ${({ theme }) => themeBorderStyle(theme)} ${({ theme }) => themeColor(theme, 'border')};
    border-radius: ${({ theme }) => themeRadius(theme, 'sm')};
    background: ${({ theme }) => themeColor(theme, 'surface')};
    /* the store's logo without the file for this surface (entityLogo), on its plate */
    ${({ theme }) => logoPlateCss(theme)}
  }
  img + img {
    margin-inline-start: calc(-1 * ${({ theme }) => themeSpace(theme, 'md')});
    box-shadow: 0 0 0 ${({ theme }) => themeBorderWidth(theme, 'thick', { fixed: true })} ${({ theme }) => themeColor(theme, 'surface')};
  }
`

/* The dishes' pictures of an order, small; the initial of the dish when it has no picture */
export const Thumbs = styled.span`
  display: inline-flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};

  img, .initial {
    box-sizing: border-box;
    display: grid;
    place-items: center;
    width: ${({ theme, $size }) => themeSize(theme, $size || 'sm')};
    height: ${({ theme, $size }) => themeSize(theme, $size || 'sm')};
    object-fit: cover;
    border-radius: ${({ theme }) => themeRadius(theme, 'sm')};
    background: ${({ theme }) => themeColor(theme, 'surface_alt')};
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => headingText(theme, 'h4')}
  }
`

/* The empty, error and sign-in states: a centered message with its action */
export const Panel = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  margin: 0 auto;
  padding: ${({ theme }) => themeSpace(theme, 'xxl')} ${({ theme }) => themeSpace(theme, 'md')};
  text-align: center;
  ${wrapText}

  h2 {
    margin: 0;
    color: ${({ theme }) => themeColor(theme, 'text')};
    ${({ theme }) => headingText(theme, 'h3')}
  }
  p {
    margin: 0;
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })}
  }
`

/* The gift cards moved to the wallet: one link where their tab was */
export const WalletLink = styled.div`
  display: flex;
  margin: 0 0 ${({ theme }) => themeSpace(theme, 'lg')};
`
