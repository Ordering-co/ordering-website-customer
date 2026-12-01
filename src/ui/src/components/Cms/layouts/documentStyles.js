import styled, { css } from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { themeBorderStyle, themeBorderWidth, themeRadius, themeSpace, themeText } from '~/utils/themeTokens'
import { bottomNavRoom } from '~ui/src/components/NavigationBar/styles'
import { MOBILE_WEB_MAX_WIDTH } from '~/utils/themeBreakpoint.mjs'
import { headerOffset, READING_WIDTH } from '../cmsPageStyles'

/* The document design of a content page (`cms_page` template `document`): a breadcrumb over the title, an index of its sections
   beside the text (under the title on a phone), the page's own text, and a way out to the help and the other pages. Every
   value is the store's theme. */

const text = (theme, style, extra) => themeText(theme, style, extra)
const line = (theme) => `${themeBorderWidth(theme, 'thin')} ${themeBorderStyle(theme)} ${themeColor(theme, 'border')}`
const flip = ({ theme }) => theme.rtl && css`transform: scaleX(-1);`

// The index's column beside the text, from the width where there is room for both
const SIDE_WIDTH = 'minmax(0, 24ch)'

export const Doc = styled.div`
  display: grid;
  grid-template-columns: ${({ $side }) => $side ? `${SIDE_WIDTH} minmax(0, ${READING_WIDTH})` : `minmax(0, ${READING_WIDTH})`};
  justify-content: center;
  align-items: start;
  column-gap: ${({ theme }) => themeSpace(theme, 'xxxl')};
  ${({ theme }) => text(theme, 'body_lg')}
`

export const Head = styled.header`
  grid-column: ${({ $side }) => $side ? 2 : 1};
  min-width: 0;
  margin-block-end: ${({ theme }) => themeSpace(theme, 'xl')};
  /* the title of a wide page is the display size of the theme */
  ${({ $side, theme }) => $side && css`
    h1 { ${text(theme, 'display')} }
  `}
`

export const Side = styled.aside`
  grid-column: 1;
  grid-row: 2;
  align-self: stretch;
  min-width: 0;
`

export const Main = styled.div`
  grid-column: ${({ $side }) => $side ? 2 : 1};
  min-width: 0;
`

/* ---- breadcrumb ---- */
export const Crumbs = styled.nav`
  ol {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    margin: 0;
    padding: 0;
    list-style: none;
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => text(theme, 'body')}
  }
  li { display: flex; align-items: center; min-width: 0; }
  a, [aria-current] {
    display: inline-flex;
    align-items: center;
    /* touch-target */
    min-height: 44px;
    padding-inline: ${({ theme }) => themeSpace(theme, 'sm')};
    overflow-wrap: anywhere;
  }
  a {
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    border-radius: ${({ theme }) => themeRadius(theme, 'sm')};
    text-decoration: none;
  }
  a:hover { color: ${({ theme }) => themeColor(theme, 'text')}; text-decoration: underline; }
  li:first-child a { margin-inline-start: calc(-1 * ${({ theme }) => themeSpace(theme, 'sm')}); }
  [aria-current] { color: ${({ theme }) => themeColor(theme, 'text')}; font-weight: 500; }
  svg { ${flip} }
`

/* ---- the index of sections ---- */
export const TocList = styled.ol`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'xxs')};
  margin: 0;
  padding: 0;
  list-style: none;
  a {
    display: flex;
    align-items: center;
    /* touch-target */
    min-height: 44px;
    padding: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => themeSpace(theme, 'md')};
    border-radius: ${({ theme }) => themeRadius(theme, 'md')};
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    text-decoration: none;
    overflow-wrap: anywhere;
    ${({ theme }) => text(theme, 'body', { weight: 500 })}
  }
  a:hover { color: ${({ theme }) => themeColor(theme, 'text')}; background: ${({ theme }) => themeColor(theme, 'surface_alt')}; }
  a[aria-current='location'] {
    color: ${({ theme }) => themeColor(theme, 'text')};
    background: ${({ theme }) => themeColor(theme, 'primary_subtle')};
    ${({ theme }) => text(theme, 'body', { weight: 600 })}
  }
  /* a deeper section is indented one step per level (three at most) */
  [data-depth='1'] a { padding-inline-start: ${({ theme }) => themeSpace(theme, 'xl')}; }
  [data-depth='2'] a { padding-inline-start: calc(${({ theme }) => themeSpace(theme, 'xl')} + ${({ theme }) => themeSpace(theme, 'md')}); }
  [data-depth='3'] a { padding-inline-start: calc(${({ theme }) => themeSpace(theme, 'xl')} + 2 * ${({ theme }) => themeSpace(theme, 'md')}); }
`

/* beside the text: it stays in view while the page scrolls, and scrolls by itself when it has many sections */
export const TocSide = styled.nav`
  position: sticky;
  top: calc(${({ theme }) => headerOffset(theme)} + ${({ theme }) => themeSpace(theme, 'md')});
  max-height: calc(100dvh - ${({ theme }) => headerOffset(theme)} - 2 * ${({ theme }) => themeSpace(theme, 'md')});
  overflow-y: auto;
  overscroll-behavior: contain;
  p {
    margin: 0 0 ${({ theme }) => themeSpace(theme, 'sm')};
    padding-inline: ${({ theme }) => themeSpace(theme, 'md')};
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => text(theme, 'body', { weight: 600 })}
  }
`

/* under the title of a phone: a button that opens the same list in the flow */
export const TocPhone = styled.div`
  grid-column: 1;
  margin-block-end: ${({ theme }) => themeSpace(theme, 'xl')};
  min-width: 0;
`

export const TocPanel = styled.div`
  margin-block-start: ${({ theme }) => themeSpace(theme, 'sm')};
  padding: ${({ theme }) => themeSpace(theme, 'xs')};
  border: ${({ theme }) => line(theme)};
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  background: ${({ theme }) => themeColor(theme, 'surface')};
  nav { max-height: 40dvh; overflow-y: auto; overscroll-behavior: contain; }
`

/* ---- "Top" ---- */
export const TopDock = styled.div`
  position: fixed;
  inset-inline-end: ${({ theme }) => themeSpace(theme, 'lg')};
  bottom: calc(${({ theme }) => themeSpace(theme, 'lg')} + env(safe-area-inset-bottom, 0px));
  @media (width < ${MOBILE_WEB_MAX_WIDTH}px) {
    bottom: calc(${({ theme }) => bottomNavRoom(theme)}px + ${({ theme }) => themeSpace(theme, 'lg')} + env(safe-area-inset-bottom, 0px));
  }
`

/* ---- the end of the page ---- */
export const End = styled.section`
  margin-block-start: ${({ theme }) => themeSpace(theme, 'xxxl')};
  padding-block-start: ${({ theme }) => themeSpace(theme, 'xl')};
  border-block-start: ${({ theme }) => line(theme)};
  h2 { margin: 0; text-wrap: balance; }
  > p {
    margin: ${({ theme }) => themeSpace(theme, 'sm')} 0 ${({ theme }) => themeSpace(theme, 'lg')};
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    max-width: 52ch;
  }
`

export const OtherPages = styled.nav`
  margin-block-start: ${({ theme }) => themeSpace(theme, 'xl')};
  h3 { margin: 0 0 ${({ theme }) => themeSpace(theme, 'xs')}; }
  ul { margin: 0; padding: 0; list-style: none; }
  a {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: ${({ theme }) => themeSpace(theme, 'md')};
    /* touch-target */
    min-height: 44px;
    padding-block: ${({ theme }) => themeSpace(theme, 'sm')};
    border-block-end: ${({ theme }) => line(theme)};
    color: ${({ theme }) => themeColor(theme, 'text')};
    text-decoration: none;
    overflow-wrap: anywhere;
  }
  a:hover span { color: ${({ theme }) => themeColor(theme, 'primary_text')}; text-decoration: underline; }
  a svg { flex: none; color: ${({ theme }) => themeColor(theme, 'text_muted')}; ${flip} }
`

/* ---- loading ---- */
export const SkeletonHead = styled.div`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
`

/* ---- the page does not exist ---- */
export const MissingList = styled(OtherPages)`
  max-width: 48ch;
  margin-inline: auto;
  text-align: start;
  p { margin: 0 0 ${({ theme }) => themeSpace(theme, 'xs')}; }
  ul { border-block-start: ${({ theme }) => line(theme)}; }
`
