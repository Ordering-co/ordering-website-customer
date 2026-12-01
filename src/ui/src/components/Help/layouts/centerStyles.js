import styled from 'styled-components'
import { themeColor, primaryText } from '~/utils/themeColors'
import { boxRadius } from '../styles'
import {
  blockStill,
  themeBorderStyle,
  themeBorderWidth,
  themeIconSize,
  themeRadius,
  themeSize,
  themeSpace,
  themeText
} from '~/utils/themeTokens'

/* The design `center` of the help page: a search, the last order, the topics as an accordion and the contact, with an
   index beside the page on a wide screen. */

const text = (theme, style, extra) => themeText(theme, style, { props: ['size', 'line', 'weight', 'family'], ...extra })
const line = (theme) => `${themeBorderWidth(theme, 'thin')} ${themeBorderStyle(theme)} ${themeColor(theme, 'border')}`

// The page: the index beside it from the wide screen
export const Body = styled.div`
  min-width: 0;
  ${({ $wide, theme }) => $wide && `
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 4fr);
    gap: ${themeSpace(theme, 'xxxl')};
    align-items: start;
  `}
`

export const Content = styled.div`
  min-width: 0;
  max-width: 54em;
`

// The head: the question and the search
export const Band = styled.div`
  margin-bottom: ${({ theme }) => themeSpace(theme, 'xl')};
  padding: ${({ theme }) => themeSpace(theme, 'xl')};
  border-radius: ${({ theme }) => boxRadius(theme, 'lg')};
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  ${({ theme }) => blockStill(theme)}
  h1 { margin-top: 0; }
`

export const Status = styled.p`
  margin: ${({ theme }) => themeSpace(theme, 'sm')} 0 0;
  min-height: 1lh;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => text(theme, 'caption')}
`

/* ---- the index of the page ---- */
export const Index = styled.nav`
  position: sticky;
  top: ${({ theme }) => themeSpace(theme, 'md')};
  p {
    margin: 0 0 ${({ theme }) => themeSpace(theme, 'xs')};
    padding: 0 ${({ theme }) => themeSpace(theme, 'md')};
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => text(theme, 'caption', { weight: 600 })}
  }
  ul { list-style: none; margin: 0; padding: 0; display: grid; gap: ${({ theme }) => themeSpace(theme, 'xxs')}; }
  a {
    display: flex;
    align-items: center;
    /* touch-target */
    min-height: 44px;
    padding: 0 ${({ theme }) => themeSpace(theme, 'md')};
    border-radius: ${({ theme }) => themeRadius(theme, 'md')};
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    text-decoration: none;
    overflow-wrap: anywhere;
    ${({ theme }) => text(theme, 'body', { weight: 500 })}
  }
  a:hover { background: ${({ theme }) => themeColor(theme, 'surface_alt')}; color: ${({ theme }) => themeColor(theme, 'text')}; }
  a[aria-current='location'] { background: ${({ theme }) => themeColor(theme, 'primary_subtle')}; color: ${({ theme }) => primaryText(theme)}; font-weight: 600; }
`

/* ---- the results of the search ---- */
export const Results = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  mark {
    background: ${({ theme }) => themeColor(theme, 'primary_subtle')};
    color: inherit;
    border-radius: ${({ theme }) => themeRadius(theme, 'sm')};
  }
  .snippet { ${({ theme }) => text(theme, 'body')} color: ${({ theme }) => themeColor(theme, 'text_muted')}; }
`

/* ---- the guest's line to sign in ---- */
export const Guest = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  padding: ${({ theme }) => themeSpace(theme, 'md')};
  border: ${({ theme }) => line(theme)};
  border-radius: ${({ theme }) => boxRadius(theme, 'md')};
  background: ${({ theme }) => themeColor(theme, 'surface')};
  > svg { flex: none; width: ${({ theme }) => themeIconSize(theme, 'lg')}; height: ${({ theme }) => themeIconSize(theme, 'lg')}; color: ${({ theme }) => primaryText(theme)}; }
  > div { flex: 1; min-width: 12em; display: flex; flex-direction: column; overflow-wrap: anywhere; ${({ theme }) => text(theme, 'body')} }
  > div > span:first-child { font-weight: 600; color: ${({ theme }) => themeColor(theme, 'text')}; }
  > div > span + span { color: ${({ theme }) => themeColor(theme, 'text_muted')}; }
`

/* ---- the topics: a button of each one that opens its text under it ---- */
export const Accordion = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
`

export const Item = styled.div`
  min-width: 0;
  scroll-margin-top: ${({ theme }) => themeSpace(theme, 'xl')};
  h3 { margin: 0; font: inherit; }
`

export const Panel = styled.div`
  margin-top: ${({ theme }) => themeSpace(theme, 'xs')};
  padding: ${({ theme }) => themeSpace(theme, 'lg')};
  border: ${({ theme }) => line(theme)};
  border-radius: ${({ theme }) => boxRadius(theme, 'md')};
  background: ${({ theme }) => themeColor(theme, 'surface')};
  ${({ theme }) => blockStill(theme)}
`

export const TopicIcon = styled.span`
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: ${({ theme }) => themeSize(theme, 'sm')};
  height: ${({ theme }) => themeSize(theme, 'sm')};
  border-radius: 50%;
  background: ${({ theme }) => themeColor(theme, 'primary_subtle')};
  color: ${({ theme }) => primaryText(theme)};
  svg { width: ${({ theme }) => themeIconSize(theme, 'sm')}; height: ${({ theme }) => themeIconSize(theme, 'sm')}; }
`
