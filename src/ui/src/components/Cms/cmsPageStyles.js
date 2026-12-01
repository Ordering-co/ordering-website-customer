import styled from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { getThemeCss } from '~/utils/themeCss'
import { themeBorderStyle, themeBorderWidth, themeRadius, themeSpace, themeText } from '~/utils/themeTokens'
import { linkThemeRules } from '~ui/src/styles/Link'
import { pageContainerRules, pageTitleRules } from '~ui/src/styles/Page'
import { srOnlyCss } from '~ui/src/styles/Rules'

/* What the two designs of a content page share: the box of the page, the reading column, the title and its date line, the
   body (the page's own HTML, clean of the owner's styles: the store's text, colors and scale paint it) and the states. */

const text = (theme, style, extra) => themeText(theme, style, extra)
const line = (theme) => `${themeBorderWidth(theme, 'thin')} ${themeBorderStyle(theme)} ${themeColor(theme, 'border')}`
// the sticky header covers the top of the page: what the page scrolls to stops under it
export const headerOffset = (theme) => `var(--header-height, ${getThemeCss(theme, 'header').base.height})`

// The width of the text: about 70 characters of the body text (1 ch is wider than a letter on average)
export const READING_WIDTH = 'min(100%, 60ch)'

export const CmsContainer = styled.div`
  /* the box of the pages (the body is the page's own HTML) */
  ${({ theme }) => pageContainerRules(theme)}
`

export const SrOnly = styled.span`
  ${srOnlyCss}
`

/* the reading column: the body's text size, so its width is a number of characters of it */
export const Column = styled.div`
  box-sizing: border-box;
  width: 100%;
  max-width: ${READING_WIDTH};
  min-width: 0;
  margin-inline: auto;
  ${({ theme }) => text(theme, 'body_lg')}
`

export const Title = styled.h1`
  ${({ theme }) => pageTitleRules(theme)}
  margin-block-end: ${({ theme }) => themeSpace(theme, 'sm')};
  overflow-wrap: anywhere;
  text-wrap: balance;
`

/* the date line under the title */
export const Meta = styled.p`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'xs')} ${({ theme }) => themeSpace(theme, 'sm')};
  margin: 0 0 ${({ theme }) => themeSpace(theme, 'xl')};
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => text(theme, 'body')}
  font-variant-numeric: tabular-nums;
`

/* The page's own HTML. Its text, headings and colors are the store's (global text styles); here its blocks get their room, and
   what could break the page (a wide table, an image, a frame, a long word) fits in it. */
export const Prose = styled.div`
  min-width: 0;
  color: ${({ theme }) => themeColor(theme, 'text')};
  overflow-wrap: anywhere;

  > :first-child { margin-block-start: 0; }

  p, ul, ol, dl, blockquote, pre, figure {
    margin-block: ${({ theme }) => themeSpace(theme, 'lg')};
  }
  h2, h3, h4, h5, h6 {
    margin-block: ${({ theme }) => themeSpace(theme, 'xl')} ${({ theme }) => themeSpace(theme, 'sm')};
    scroll-margin-top: calc(${({ theme }) => headerOffset(theme)} + ${({ theme }) => themeSpace(theme, 'md')});
  }
  ul, ol { padding-inline-start: ${({ theme }) => themeSpace(theme, 'xl')}; }
  li + li { margin-block-start: ${({ theme }) => themeSpace(theme, 'xs')}; }
  ${({ theme }) => `a { ${linkThemeRules(theme)} }`}

  img, video { max-width: 100%; height: auto; }
  audio { display: block; width: 100%; }
  iframe { display: block; width: 100%; max-width: 100%; aspect-ratio: 16 / 9; border: 0; }
  figure { margin-inline: 0; }
  figcaption { color: ${({ theme }) => themeColor(theme, 'text_muted')}; ${({ theme }) => text(theme, 'caption')} }
  hr { border: 0; border-block-start: ${({ theme }) => line(theme)}; margin-block: ${({ theme }) => themeSpace(theme, 'xl')}; }
  blockquote {
    margin-inline: 0;
    padding-inline-start: ${({ theme }) => themeSpace(theme, 'lg')};
    border-inline-start: ${({ theme }) => themeBorderWidth(theme, 'thick')} ${({ theme }) => themeBorderStyle(theme)} ${({ theme }) => themeColor(theme, 'border_strong')};
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
  }
  pre {
    overflow-x: auto;
    padding: ${({ theme }) => themeSpace(theme, 'md')};
    border-radius: ${({ theme }) => themeRadius(theme, 'md')};
    background: ${({ theme }) => themeColor(theme, 'surface_alt')};
    white-space: pre-wrap;
  }

  /* a table scrolls inside its own box; the box is what the keyboard reaches */
  .cms-table {
    overflow-x: auto;
    /* a number or a word in a cell is not cut to fit: the table is wider than its box and scrolls there */
    overflow-wrap: normal;
    margin-block: ${({ theme }) => themeSpace(theme, 'lg')};
    border: ${({ theme }) => line(theme)};
    border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  }
  .cms-table table { width: 100%; margin: 0; border-collapse: collapse; }
  th, td {
    padding: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => themeSpace(theme, 'md')};
    border-block-end: ${({ theme }) => line(theme)};
    text-align: start;
    vertical-align: top;
  }
  th { background: ${({ theme }) => themeColor(theme, 'surface_alt')}; }
  tr:last-child > td, tr:last-child > th { border-block-end: 0; }
`

/* the buttons of an empty state, side by side and wrapping */
export const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
`

/* the skeleton: the shape of the page while it loads */
export const SkeletonLines = styled.div`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
`
