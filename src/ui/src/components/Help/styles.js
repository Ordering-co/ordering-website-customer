import styled, { css } from 'styled-components'
import { themeColor, primaryText } from '~/utils/themeColors'
import {
  blockStill,
  headingText,
  themeBorderStyle,
  themeBorderWidth,
  themeIconSize,
  themeRadius,
  themeSize,
  themeSpace,
  themeText
} from '~/utils/themeTokens'
import { getThemeCss } from '~/utils/themeCss'
import { srOnlyCss } from '~ui/src/styles/Rules'
import { ACCOUNT_PAGE, pageContainerRules, pageTitleRules } from '~ui/src/styles/Page'

/* What the two designs of the help page share : the page, the text of a topic, the contact and the last order.
   Every value is the store's theme. */

/* The radius of a box that holds several lines (the order, the contact, a panel): the theme's, up to the xl space. A theme whose
   shapes are `full` (9999px) draws a pill; on a box of text that is an ellipse that cuts its corners and its icons. */
export const boxRadius = (theme, level) => `min(${themeRadius(theme, level)}, ${themeSpace(theme, 'xl')})`

const text = (theme, style, extra) => themeText(theme, style, { props: ['size', 'line', 'weight', 'family'], ...extra })
const line = (theme) => `${themeBorderWidth(theme, 'thin')} ${themeBorderStyle(theme)} ${themeColor(theme, 'border')}`

export const HelpContainer = styled.div`
  /* the viewport less the header and the footer (about 4 headers) */
  min-height: calc(100dvh - 4 * var(--header-height, ${({ theme }) => getThemeCss(theme, 'header').base.height}));
  /* the box of the account pages */
  ${({ theme }) => pageContainerRules(theme, ACCOUNT_PAGE)}
  ${({ theme }) => blockStill(theme)}
`

export const Title = styled.h1`
  ${({ theme }) => pageTitleRules(theme)}
  ${({ theme }) => blockStill(theme)}
  overflow-wrap: anywhere;
  text-wrap: balance;
  &:focus { outline: none; }
`

export const SrOnly = styled.span`
  ${srOnlyCss}
`

export const SkeletonLines = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  /* a line of the reading column */
  max-width: 70ch;
`

/* The text of a topic: a page of the CMS in the theme's letter and colors, in a column of about 70 characters. Its tables
   scroll inside their box, its pictures and frames fit. */
export const HelpBody = styled.div`
  min-width: 0;
  max-width: 70ch;
  overflow-wrap: anywhere;
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => text(theme, 'body_lg')}
  ${({ theme }) => blockStill(theme)}
  ${({ theme }) => css`
    > :first-child { margin-top: 0; }
    > :last-child { margin-bottom: 0; }
    h1, h2, h3 { ${headingText(theme, 'h3')} margin: ${themeSpace(theme, 'xl')} 0 ${themeSpace(theme, 'sm')}; }
    h4, h5, h6 { ${headingText(theme, 'h4')} margin: ${themeSpace(theme, 'lg')} 0 ${themeSpace(theme, 'xs')}; }
    p, ul, ol, dl, pre, figure, blockquote, table { margin: 0 0 ${themeSpace(theme, 'md')}; }
    ul, ol { padding-inline-start: ${themeSpace(theme, 'xl')}; }
    li + li { margin-top: ${themeSpace(theme, 'xs')}; }
    a { color: ${primaryText(theme)}; text-decoration: underline; text-underline-offset: 0.2em; }
    img, video { max-width: 100%; height: auto; }
    iframe { display: block; width: 100%; max-width: 100%; aspect-ratio: 16 / 9; height: auto; border: 0; }
    pre { overflow-x: auto; padding: ${themeSpace(theme, 'md')}; border-radius: ${themeRadius(theme, 'md')}; background: ${themeColor(theme, 'surface_alt')}; }
    blockquote { padding-inline-start: ${themeSpace(theme, 'md')}; border-inline-start: ${themeBorderWidth(theme, 'thick')} ${themeBorderStyle(theme)} ${themeColor(theme, 'border')}; color: ${themeColor(theme, 'text_muted')}; }
    hr { border: 0; border-top: ${line(theme)}; margin: ${themeSpace(theme, 'lg')} 0; }
    table { display: block; max-width: 100%; overflow-x: auto; border-collapse: collapse; }
    th, td { padding: ${themeSpace(theme, 'sm')} ${themeSpace(theme, 'md')}; border: ${line(theme)}; text-align: start; vertical-align: top; }
    th { background: ${themeColor(theme, 'surface_alt')}; }
  `}
`

/* ---- a section of the page: its heading, then what it holds ---- */
export const SectionTitle = styled.h2`
  margin: 0 0 ${({ theme }) => themeSpace(theme, 'md')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => headingText(theme, 'h4')}
  overflow-wrap: anywhere;
  &:focus { outline: none; }
`

export const SectionBlock = styled.section`
  min-width: 0;
  scroll-margin-top: ${({ theme }) => themeSpace(theme, 'xl')};
  & + & { margin-top: ${({ theme }) => themeSpace(theme, 'xxl')}; }
`

/* ---- the contact: phone, email and hours as rows of one box ---- */
export const Group = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  width: 100%;
  box-sizing: border-box;
  overflow: hidden;
  border: ${({ theme }) => line(theme)};
  border-radius: ${({ theme }) => boxRadius(theme, 'md')};
  background: ${({ theme }) => themeColor(theme, 'surface')};
  > li + li { border-top: ${({ theme }) => line(theme)}; }
`

const rowRules = ({ theme }) => css`
  display: flex;
  align-items: center;
  gap: ${themeSpace(theme, 'md')};
  /* touch-target */
  min-height: 44px;
  box-sizing: border-box;
  padding: ${themeSpace(theme, 'sm')} ${themeSpace(theme, 'md')};
  color: ${themeColor(theme, 'text')};
  text-decoration: none;
  ${text(theme, 'body')}
  svg { flex: none; width: ${themeIconSize(theme, 'md')}; height: ${themeIconSize(theme, 'md')}; color: ${primaryText(theme)}; }
`

export const RowText = styled.span`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  overflow-wrap: anywhere;
  > span:first-child { font-weight: 600; }
  > span + span { color: ${({ theme }) => themeColor(theme, 'text_muted')}; }
`

export const RowLink = styled.a`
  ${rowRules}
  &:hover { background: ${({ theme }) => themeColor(theme, 'surface_alt')}; }
`

export const RowStatic = styled.div`
  ${rowRules}
`

/* ---- the last order: its store, its facts and its two actions ---- */
export const OrderBox = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  padding: ${({ theme }) => themeSpace(theme, 'md')};
  border: ${({ theme }) => line(theme)};
  border-radius: ${({ theme }) => boxRadius(theme, 'md')};
  background: ${({ theme }) => themeColor(theme, 'surface')};
  ${({ theme }) => blockStill(theme)}
`

export const OrderTop = styled.div`
  display: flex;
  align-items: flex-start;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;
`

export const OrderLogo = styled.span`
  flex: none;
  display: block;
  width: ${({ theme }) => themeSize(theme, 'lg')};
  height: ${({ theme }) => themeSize(theme, 'lg')};
  border-radius: ${({ theme }) => themeRadius(theme, 'sm')};
  background: ${({ theme }) => themeColor(theme, 'surface_alt')} center / cover no-repeat;
  ${({ $image }) => $image && css`background-image: url("${$image}");`}
`

export const OrderText = styled.div`
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'xxs')};
  overflow-wrap: anywhere;
  .store { ${({ theme }) => text(theme, 'body', { weight: 600 })} color: ${({ theme }) => themeColor(theme, 'text')}; }
  .facts { ${({ theme }) => text(theme, 'caption')} color: ${({ theme }) => themeColor(theme, 'text_muted')}; }
  .status { display: flex; flex-wrap: wrap; align-items: center; gap: ${({ theme }) => themeSpace(theme, 'xs')} ${({ theme }) => themeSpace(theme, 'sm')}; ${({ theme }) => text(theme, 'caption')} }
  .state { color: ${({ theme }) => themeColor(theme, 'success_text')}; font-weight: 600; }
`

export const OrderActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  @media (max-width: 480px) {
    flex-direction: column;
    > * { width: 100%; }
  }
`
