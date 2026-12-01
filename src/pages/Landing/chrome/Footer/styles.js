import styled, { css } from 'styled-components'
import { isDarkTheme } from '~/utils/appTheme'
import { getThemeCss, MOBILE_WEB_MAX_WIDTH } from '~/utils/themeCss'
import { inkSurface, onInk, themeColor, withAlpha } from '~/utils/themeColors'
import { pageGutter, themeBorderStyle, themeBorderWidth, themePart, themeRadius, themeSpace, themeText } from '~/utils/themeTokens'
import { themeLogoBoxCss } from '~ui/src/styles/Logo'
import { contentColumn } from '../../sections/shared/styles'

// components.footer, as the app's footer paints it (background, text, links, box and line on top).
// The theme's padding is none by default and this footer is the page's own content, so its room
// (the page's sides, a space above and below) is added to the theme's.
export const Bar = styled.footer`
  ${({ theme, $band, $tone }) => {
    const base = getThemeCss(theme, 'footer').base
    // `inverse`: the theme's inverse surface under the whole footer (a dark footer on a light page), its text and its links
    // in the color made for it; the muted text and the lines are that color softened
    const inverse = $tone === 'inverse'
    const onInverse = onInk(theme)
    return css`
      --footer-muted: ${inverse ? withAlpha(onInverse, 0.74) : themeColor(theme, 'text_muted')};
      --footer-line: ${inverse ? withAlpha(onInverse, 0.26) : themeColor(theme, 'border')};
      /* what a segmented control (the appearance switch) reads as its inactive text: the band's muted color */
      --surface-muted: var(--footer-muted);
      box-sizing: border-box;
      padding: calc(${base.padding_y} + ${themeSpace(theme, 'xxl')}) calc(${base.padding_x} + ${pageGutter(theme)}px);
      ${themePart(theme, 'footer', { background: 'base.background', color: 'base.color', text: 'base.text', 'border-top': 'base.border_top' })}
      ${inverse && css`
        background: ${inkSurface(theme)};
        color: ${onInverse};
        /* a line on top: under a band of the same ink the footer is its own piece */
        border-top: ${themeBorderWidth(theme, 'thin', { fixed: true })} ${themeBorderStyle(theme)} ${theme.light ? themeColor(theme, 'border') : withAlpha(onInverse, 0.26)};
      `}
      /* the band's own call to action is a button, not a link in running text: only what the columns and the site's content hold */
      ${$band ? '[data-footer-links] a' : 'a'}, ${$band ? '[data-footer-links] a:visited' : 'a:visited'} {
        ${inverse ? css`color: ${onInverse};` : themePart(theme, 'footer', { color: 'base.link' })}
        text-decoration: underline;
      }
      /* the links of the band's columns (its lists, its address, phone and directions) are links to places: underlined when
         pointed at, all of them alike */
      ${$band && css`
        [data-footer-links] ul a, [data-footer-links] > div a {
          text-decoration: none;
          &:hover {
            text-decoration: underline;
          }
        }
      `}
    `
  }}
`

export const Columns = styled.div`
  ${({ theme }) => contentColumn(theme)}
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  ${({ theme }) => css`gap: ${themeSpace(theme, 'xl')};`}
  /* on a phone one column under another */
  @media (width < ${MOBILE_WEB_MAX_WIDTH}px) {
    flex-direction: column;
  }
  /* a grid of columns that share the width (the band's), one under another on a phone: the hours need the whole width */
  ${({ $grid }) => $grid && css`
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(20ch, 1fr));
    /* a brand column first ($brand): it takes what the link columns (12 to 18ch each, to the end) leave, so the first link
       column does not start in the middle */
    ${({ $brand }) => $brand && css`grid-template-columns: minmax(0, 1fr) repeat(auto-fit, minmax(min(12ch, 100%), 18ch));`}
    @media (width < ${MOBILE_WEB_MAX_WIDTH}px) {
      grid-template-columns: minmax(0, 1fr);
    }
  `}
`

// The site's own footer content (footer page or footer_html, its legal links), under the columns
export const SiteContent = styled.div`
  ${({ theme }) => contentColumn(theme)}
  ${({ theme }) => css`margin-top: ${themeSpace(theme, 'xl')};`}
  /* A saved HTML fragment can carry its own text colors. On the inverse band
     in dark mode, use the band's ink for links and inline-styled text. */
  ${({ theme, $inverse }) => $inverse && isDarkTheme(theme) && css`
    [data-doc-section='localized-footer-content'] a,
    [data-doc-section='localized-footer-content'] :where([style], [color]) {
      color: ${onInk(theme)} !important;
    }
  `}
  /* a site without footer content leaves no gap */
  &:empty {
    display: none;
  }
  /* the mode switch starts where the footer's content starts (it is centered in a panel) */
  [data-doc-section='appearance-toggle'] {
    justify-content: flex-start;
    padding-inline: 0;
  }
`

// The band over the columns: the brand at the start, the call to action at the end, a line under them
export const Band = styled.div`
  ${({ theme }) => contentColumn(theme)}
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  ${({ theme }) => css`
    gap: ${themeSpace(theme, 'xl')};
    padding-bottom: ${themeSpace(theme, 'xxl')};
    margin-bottom: ${themeSpace(theme, 'xxl')};
    border-bottom: ${themeBorderWidth(theme, 'thin', { fixed: true })} ${themeBorderStyle(theme)} var(--footer-line);
  `}
  @media (width < ${MOBILE_WEB_MAX_WIDTH}px) {
    flex-direction: column;
    align-items: flex-start;
  }
`

export const BandBrand = styled.div`
  display: flex;
  align-items: center;
  min-width: 0;
  ${({ theme }) => css`gap: ${themeSpace(theme, 'lg')};`}
`

// A name that is not a heading (the page's only h1 is the hero's), as large as one of the theme's levels: `$level` is h1 (default)
// or h2; a phone takes the next one down
export const BandName = styled.p`
  margin: 0;
  overflow-wrap: anywhere;
  /* a name with a suffix in another script ("Demo Kitchen 一鍋") breaks at its space, not inside the suffix */
  word-break: keep-all;
  ${({ theme, $level }) => themeText(theme, $level || 'h1', { props: ['size', 'weight', 'line', 'family'] })}
  @media (width < ${MOBILE_WEB_MAX_WIDTH}px) {
    ${({ theme, $level }) => themeText(theme, $level === 'h2' ? 'h3' : 'h2', { props: ['size', 'weight', 'line', 'family'] })}
  }
`

export const BandLine = styled.p`
  margin: 0;
  max-width: 44ch;
  color: var(--footer-muted);
  ${({ theme }) => css`margin-top: ${themeSpace(theme, 'xs')};`}
`

export const Column = styled.div`
  display: flex;
  flex-direction: column;
  min-width: 0;
  ${({ theme }) => css`gap: ${themeSpace(theme, 'sm')};`}
  address {
    font-style: normal;
  }
  p {
    margin: 0;
  }
`

export const ColumnTitle = styled.h2`
  margin: 0;
  ${({ theme }) => themeText(theme, 'label', { props: ['size', 'weight', 'line', 'family'] })}
`

export const BrandName = styled.p`
  margin: 0;
  overflow-wrap: anywhere;
  ${({ theme }) => themeText(theme, 'h4', { props: ['size', 'weight', 'line', 'family'] })}
`

export const BrandLogo = styled.img`
  display: block;
  ${({ theme }) => themeLogoBoxCss(theme, 'header')}
`

export const Socials = styled.ul`
  display: flex;
  flex-wrap: wrap;
  margin: 0;
  padding: 0;
  list-style: none;
  ${({ theme }) => css`gap: ${themeSpace(theme, 'md')};`}
  a {
    text-decoration: none;
  }
`

export const LocationList = styled.ul`
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
  ${({ theme }) => css`gap: ${themeSpace(theme, 'xs')};`}
`

// The zone the hours are in
export const HoursNote = styled.p`
  margin: 0;
  color: var(--footer-muted);
`

// The week's hours: the days at the start, the hours at the end, today in bold
export const HoursList = styled.ul`
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
  font-variant-numeric: tabular-nums;
  ${({ theme }) => css`gap: ${themeSpace(theme, 'xs')};`}
  li {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    ${({ theme }) => css`gap: ${themeSpace(theme, 'xxs')} ${themeSpace(theme, 'xl')};`}
  }
  /* the hours of a row stay on one line; the days (and today's mark) wrap, the row does not break inside a time */
  li > span:last-child {
    white-space: nowrap;
  }
  li[data-today] {
    font-weight: 700;
  }
`

// Marks the row of today's hours with a word: the bold alone says it to the eye only
export const TodayMark = styled.span`
  display: inline-block;
  margin-inline-start: ${({ theme }) => themeSpace(theme, 'sm')};
  padding: ${({ theme }) => themeSpace(theme, 'xxs')} ${({ theme }) => themeSpace(theme, 'sm')};
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  background: ${({ theme }) => themeColor(theme, 'primary')};
  color: ${({ theme }) => themeColor(theme, 'on_primary')};
  white-space: nowrap;
  ${({ theme }) => themeText(theme, 'caption', { props: ['size'] })}
  ${({ theme }) => themeText(theme, 'label', { props: ['weight'] })}
`

// The legal pages of the site's navigation, in a row under the columns
export const LegalLinks = styled.ul`
  ${({ theme }) => contentColumn(theme)}
  display: flex;
  flex-wrap: wrap;
  margin-block: 0;
  padding: 0;
  list-style: none;
  ${({ theme }) => css`
    margin-top: ${themeSpace(theme, 'xl')};
    padding-top: ${themeSpace(theme, 'lg')};
    border-top: ${themeBorderWidth(theme, 'thin', { fixed: true })} ${themeBorderStyle(theme)} var(--footer-line, ${themeColor(theme, 'border')});
    gap: ${themeSpace(theme, 'xs')} ${themeSpace(theme, 'lg')};
  `}
  a {
    text-decoration: none;
    &:hover {
      text-decoration: underline;
    }
  }
`

// The line under the columns: who the page belongs to
export const Legal = styled.p`
  ${({ theme }) => contentColumn(theme)}
  ${({ theme }) => css`
    margin-top: ${themeSpace(theme, 'xl')};
    margin-bottom: 0;
    padding-top: ${themeSpace(theme, 'lg')};
    border-top: ${themeBorderWidth(theme, 'thin', { fixed: true })} ${themeBorderStyle(theme)} var(--footer-line);
  `}
  color: var(--footer-muted);
`
