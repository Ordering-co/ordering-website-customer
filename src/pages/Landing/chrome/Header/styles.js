import styled, { createGlobalStyle, css } from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { getThemeCss, MOBILE_WEB_MAX_WIDTH } from '~/utils/themeCss'
import { pageGutter, themePart, themeShadowDown, themeSpace, themeText } from '~/utils/themeTokens'
import { themeLogoBoxCss } from '~ui/src/styles/Logo'
import { HEADER_LAYER } from '~ui/src/components/Header/styles'
import { contentColumn } from '../../sections/shared/styles'

const phone = `(width < ${MOBILE_WEB_MAX_WIDTH}px)`

// components.header, as the app's header paints it: it stays on top of the page
export const Bar = styled.header`
  position: sticky;
  top: 0;
  z-index: ${HEADER_LAYER};
  ${({ theme }) => themePart(theme, 'header', { background: 'base.background', color: 'base.color', 'border-bottom': 'base.border_bottom', 'min-height': 'base.height' })}
  ${({ theme }) => themeShadowDown(theme, 'header')}
  /* the installed web app draws under the system's status area */
  padding-top: env(safe-area-inset-top);
  padding-inline: ${({ theme }) => pageGutter(theme)}px;
  display: flex;
  align-items: center;
`

// The sticky bar covers the top of an anchor's target: the page leaves it that room
export const AnchorRoom = createGlobalStyle`
  html {
    scroll-padding-top: ${({ theme }) => getThemeCss(theme, 'header').base.height};
  }
`

// From a desktop's width the name of the store (the plate or the logo, the bar's first piece) keeps the room it needs: the row shrinks
// its links first, never wraps the name. The server's markup is painted in a fallback font, wider than the theme's own, and with the
// brand allowed to shrink the name wrapped over two lines and the bar grew by 26 px when the web font arrived . A name
// longer than two fifths of the column still wraps.
const DESKTOP_BAR = '(min-width: 64rem)'

export const Inner = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  ${({ theme }) => contentColumn(theme)}
  gap: ${({ theme }) => getThemeCss(theme, 'header').base.gap};
  /* the link of a logo never shrinks under it (the image keeps its width and would leave the column); a name in text does */
  > :first-child:has(img) {
    flex-shrink: 0;
  }
  @media ${DESKTOP_BAR} {
    > :first-child {
      max-width: 40%;
    }
  }
`

export const BrandName = styled.span`
  display: block;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  ${({ theme }) => themeText(theme, 'h4', { props: ['size', 'weight', 'line', 'family'] })}
`

// The name in text beside the logo's plate. The button around it is a link, and a link underlines what it holds: the
// name is a box of its own inside (an atomic inline), which the underline does not enter, and takes the text color
export const BrandText = styled.span`
  display: block;
  min-width: 0;
  @media ${phone} {
    ${({ $phone }) => !$phone && 'display: none;'}
  }
`

export const BrandTextLine = styled.span`
  display: inline-block;
  max-width: 100%;
  overflow: hidden;
  vertical-align: top;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => themeText(theme, 'h3', { props: ['size', 'weight', 'line', 'family'] })}
  /* beside the plate on a phone (namePhone), one size smaller */
  @media ${phone} {
    ${({ theme }) => themeText(theme, 'h4', { props: ['size', 'weight', 'line', 'family'] })}
  }
`

export const BrandLogo = styled.img`
  display: block;
  ${({ theme }) => themeLogoBoxCss(theme, 'header')}
`

export const Links = styled.nav`
  display: flex;
  align-items: center;
  flex: 1 1 auto;
  min-width: 0;
  ${({ theme }) => css`gap: ${themeSpace(theme, 'xs')};`}
  @media ${phone} {
    display: none;
  }
`

export const Actions = styled.div`
  display: flex;
  align-items: center;
  flex: none;
  ${({ theme }) => css`gap: ${themeSpace(theme, 'sm')};`}
`

// Whether the store is open, before the order button
export const Status = styled.p`
  display: flex;
  align-items: center;
  min-width: 0;
  margin: 0;
  white-space: nowrap;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => css`gap: ${themeSpace(theme, 'sm')};`}
  ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line', 'family'] })}
  /* a phone's bar has the logo and the menu button; the state of the store is in the order bar there */
  @media ${phone} {
    display: none;
  }
`

// The order button; a page with its own order bar on a phone leaves it out there
export const OrderOnPhone = styled.div`
  display: contents;
  @media ${phone} {
    ${({ $phone }) => !$phone && 'display: none;'}
  }
`

// the phone's way to the links: the menu button, with the sheet
export const PhoneOnly = styled.div`
  display: none;
  @media ${phone} {
    display: block;
  }
`

export const SheetLinks = styled.nav`
  display: flex;
  flex-direction: column;
  ${({ theme }) => css`gap: ${themeSpace(theme, 'xs')};`}
`
