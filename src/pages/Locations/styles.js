import styled from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { headingText, themeSpace, themeText } from '~/utils/themeTokens'

/* The page of one store (`/locations/<slug>`, implementation notes): its facts on one side and its map on the other, in the store
   selector's page (`Page`, `Split`, `MapBox`). Every value is the theme's; the pieces (Button, Dot) paint themselves. */

export const Frame = styled.main`
  box-sizing: border-box;
  min-width: 0;
  background: ${({ theme }) => themeColor(theme, 'background')};
  color: ${({ theme }) => themeColor(theme, 'text')};
`

export const Crumbs = styled.nav`
  ol {
    display: flex;
    flex-wrap: wrap;
    margin: 0;
    padding: 0;
    list-style: none;
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'caption')}
  }
  li + li::before {
    content: '/' / '';
    margin-inline: ${({ theme }) => themeSpace(theme, 'xs')};
  }
  a { color: inherit; }
  [aria-current] { color: ${({ theme }) => themeColor(theme, 'text')}; }
`

export const Facts = styled.div`
  display: grid;
  align-content: start;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  min-width: 0;

  .title { display: flex; flex-wrap: wrap; align-items: baseline; gap: ${({ theme }) => themeSpace(theme, 'xs')} ${({ theme }) => themeSpace(theme, 'md')}; }
  .title h1 { margin: 0; overflow-wrap: anywhere; text-wrap: balance; ${({ theme }) => headingText(theme, 'h1')} }
  .badge {
    padding: ${({ theme }) => themeSpace(theme, 'xxs')} ${({ theme }) => themeSpace(theme, 'sm')};
    border-radius: ${({ theme }) => themeSpace(theme, 'xl')};
    background: ${({ theme }) => themeColor(theme, 'surface_alt')};
    white-space: nowrap;
    ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
  }
  .status { display: inline-flex; align-items: center; gap: ${({ theme }) => themeSpace(theme, 'xs')}; ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line', 'weight'], weight: 600 })} }
  dl { display: grid; gap: ${({ theme }) => themeSpace(theme, 'md')}; margin: 0; }
  dt { color: ${({ theme }) => themeColor(theme, 'text_muted')}; ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })} }
  dd { margin: 0; overflow-wrap: anywhere; ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })} }
  dd a { color: inherit; }
  .hours { display: grid; grid-template-columns: auto 1fr; gap: ${({ theme }) => themeSpace(theme, 'xxs')} ${({ theme }) => themeSpace(theme, 'lg')}; margin: 0; padding: 0; list-style: none; font-variant-numeric: tabular-nums; }
  .hours li { display: contents; }
  .actions { display: flex; flex-wrap: wrap; gap: ${({ theme }) => themeSpace(theme, 'sm')}; }
`

export const BackLink = styled.p`
  margin: 0;
  ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })}
  a { color: ${({ theme }) => themeColor(theme, 'primary_text')}; }
`
