import styled from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { logoPlateCss } from '~ui/src/styles/Logo'
import {
  blockStill,
  headingText,
  themeBorderStyle,
  themeBorderWidth,
  themeIconSize,
  themeMedia,
  themeRadius,
  themeSpace,
  themeText
} from '~/utils/themeTokens'
import { cardBoxCss, cardInnerControlCss, stretchedCardCss } from '~ui/src/styles/Card'
import { srOnlyCss } from '~ui/src/styles/Rules'
import { phone, wrapText } from './orderPartsStyles'

/* My orders, `timeline` (Now and history): "Now" on top with the steps of every order in progress, "Order again" with the
   dishes of always and the history that can be searched and filtered by store. Every value is the theme's: its spaces,
   colors, radius and text levels, and the card and progress components. */

// From this width the history has its order preview beside it
export const DESKTOP = 993
const desktop = `@media (min-width: ${DESKTOP}px)`

const hairline = (theme) => `${themeBorderWidth(theme, 'thin', { fixed: true })} ${themeBorderStyle(theme)} ${themeColor(theme, 'border')}`

export const Block = styled.section`
  min-width: 0;
  margin: 0 0 ${({ theme }) => themeSpace(theme, 'xl')};

  > h2, .block-head h2 {
    margin: 0 0 ${({ theme }) => themeSpace(theme, 'md')};
    ${wrapText}
    ${({ theme }) => headingText(theme, 'h3')}
  }
  .count {
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    font-weight: normal;
  }
`

/* Now: the orders in progress, one card each (two in a row on a wide screen) */
export const NowList = styled.div`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  grid-template-columns: minmax(0, 1fr);

  ${desktop} {
    grid-template-columns: repeat(auto-fit, minmax(${({ theme }) => themeMedia(theme, '5xl')}, 1fr));
  }
`

export const NowCard = styled.article`
  min-width: 0;
  overflow: hidden;
  ${({ theme }) => cardBoxCss(theme, 'order_card')}
  ${({ theme }) => blockStill(theme)}

  .band {
    padding: ${({ theme }) => themeSpace(theme, 'lg')};
    /* the progress track is primary_subtle in the default theme: the band is the neutral fill so the steps to come show */
    background: ${({ theme }) => themeColor(theme, 'surface_alt')};
    color: ${({ theme }) => themeColor(theme, 'text')};
  }
  .top {
    display: flex;
    align-items: center;
    gap: ${({ theme }) => themeSpace(theme, 'md')};
  }
  .store {
    flex: 1;
    ${wrapText}
    ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line', 'weight'], weight: 600 })}
  }
  .number {
    flex: none;
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
  }
  h3 {
    margin: ${({ theme }) => themeSpace(theme, 'md')} 0 ${({ theme }) => themeSpace(theme, 'xs')};
    ${wrapText}
    ${({ theme }) => headingText(theme, 'h3')}
  }
  .time {
    margin: 0 0 ${({ theme }) => themeSpace(theme, 'md')};
  }
  .body {
    display: flex;
    flex-direction: column;
    gap: ${({ theme }) => themeSpace(theme, 'md')};
    padding: ${({ theme }) => themeSpace(theme, 'lg')};
  }
  .items {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => themeSpace(theme, 'md')};
  }
  .summary {
    ${wrapText}
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })}
    b {
      color: ${({ theme }) => themeColor(theme, 'text')};
      font-weight: 600;
    }
  }
  .actions {
    display: flex;
    flex-direction: column;
    gap: ${({ theme }) => themeSpace(theme, 'sm')};
  }
  .scheduled {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => themeSpace(theme, 'md')};
    margin-top: ${({ theme }) => themeSpace(theme, 'md')};
    ${wrapText}
  }
`

/* The history: search, filters, months and the rows */
export const SearchBox = styled.div`
  margin: 0 0 ${({ theme }) => themeSpace(theme, 'md')};
`

export const Filters = styled.div`
  display: flex;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  margin: 0 0 ${({ theme }) => themeSpace(theme, 'md')};
  padding: ${({ theme }) => themeSpace(theme, 'xxs')} 0;
  overflow-x: auto;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }

  ${desktop} {
    flex-wrap: wrap;
    overflow: visible;
  }

  .logo {
    display: block;
    width: ${({ theme }) => themeIconSize(theme, 'lg')};
    height: ${({ theme }) => themeIconSize(theme, 'lg')};
    object-fit: cover;
    border-radius: ${({ theme }) => themeRadius(theme, 'sm')};
    /* the store's logo without the file for this surface (entityLogo), on its plate */
    ${({ theme }) => logoPlateCss(theme)}
  }
  .n {
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
  }
`

export const Month = styled.h3`
  margin: ${({ theme }) => themeSpace(theme, 'lg')} 0 0;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line', 'weight'], weight: 600 })}
`

export const Rows = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
`

export const Row = styled.li`
  position: relative;
  display: grid;
  grid-template-columns: ${({ theme }) => `calc(2 * ${themeIconSize(theme, 'lg')} + ${themeSpace(theme, 'md')})`} minmax(0, 1fr) auto;
  align-items: start;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;
  padding: ${({ theme }) => themeSpace(theme, 'md')} 0;
  border-bottom: ${({ theme }) => hairline(theme)};
  ${({ theme }) => stretchedCardCss(theme, 'order_card')}

  &:hover {
    background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  }
  &[data-current='true'] {
    background: ${({ theme }) => themeColor(theme, 'primary_subtle')};
  }
  /* the title is the control that opens the row (its link covers the row); the actions are over it */
  > * {
    min-width: 0;
  }

  .date {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
  }
  .day {
    color: ${({ theme }) => themeColor(theme, 'text')};
    ${({ theme }) => headingText(theme, 'h3')}
  }
  .month {
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
  }
  .name {
    ${wrapText}
    color: ${({ theme }) => themeColor(theme, 'text')};
    ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line', 'weight'], weight: 600 })}
  }
  .sub {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: ${({ theme }) => themeSpace(theme, 'xs')} ${({ theme }) => themeSpace(theme, 'sm')};
    margin-top: ${({ theme }) => themeSpace(theme, 'sm')};
    ${wrapText}
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
  }
  .thumbs {
    margin-top: ${({ theme }) => themeSpace(theme, 'sm')};
  }
  .end {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: ${({ theme }) => themeSpace(theme, 'sm')};
    ${({ theme }) => cardInnerControlCss(theme)}
  }
  .total {
    color: ${({ theme }) => themeColor(theme, 'text')};
    ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line', 'weight'], weight: 600 })}
  }
`

export const None = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  padding: ${({ theme }) => themeSpace(theme, 'xl')} ${({ theme }) => themeSpace(theme, 'md')};
  text-align: center;
  ${wrapText}

  p {
    margin: 0;
    color: ${({ theme }) => themeColor(theme, 'text')};
    ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line', 'weight'], weight: 600 })}
  }
`

export const More = styled.div`
  display: flex;
  justify-content: center;
  margin-top: ${({ theme }) => themeSpace(theme, 'lg')};
`

/* The history beside its preview on a wide screen */
export const Columns = styled.div`
  min-width: 0;

  ${desktop} {
    display: grid;
    grid-template-columns: minmax(0, 1fr) ${({ theme }) => themeMedia(theme, '5xl')};
    gap: ${({ theme }) => themeSpace(theme, 'xxl')};
    align-items: start;
  }
`

export const Preview = styled.aside`
  display: none;
  min-width: 0;
  box-sizing: border-box;
  padding: ${({ theme }) => themeSpace(theme, 'lg')};
  ${({ theme }) => cardBoxCss(theme, 'order_card')}

  ${desktop} {
    display: block;
    position: sticky;
    top: ${({ theme }) => themeSpace(theme, 'xl')};
  }

  .head {
    display: flex;
    gap: ${({ theme }) => themeSpace(theme, 'md')};
    align-items: flex-start;
  }
  .who {
    flex: 1;
    min-width: 0;
  }
  h2 {
    margin: 0;
    ${wrapText}
    ${({ theme }) => headingText(theme, 'h4')}
  }
  .meta {
    margin: ${({ theme }) => themeSpace(theme, 'xs')} 0 ${({ theme }) => themeSpace(theme, 'sm')};
    ${wrapText}
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
  }
  .lines {
    list-style: none;
    margin: ${({ theme }) => themeSpace(theme, 'lg')} 0 0;
    padding: 0;
    border-top: ${({ theme }) => hairline(theme)};
  }
  .lines li {
    display: grid;
    grid-template-columns: ${({ theme }) => themeIconSize(theme, 'lg')} minmax(0, 1fr) auto;
    align-items: center;
    gap: ${({ theme }) => themeSpace(theme, 'md')};
    padding: ${({ theme }) => themeSpace(theme, 'sm')} 0;
    border-bottom: ${({ theme }) => hairline(theme)};
    ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })}
  }
  .qty {
    display: block;
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
  }
  .grand {
    display: flex;
    justify-content: space-between;
    gap: ${({ theme }) => themeSpace(theme, 'md')};
    padding-top: ${({ theme }) => themeSpace(theme, 'md')};
    ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line', 'weight'], weight: 700 })}
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: ${({ theme }) => themeSpace(theme, 'sm')};
    margin-top: ${({ theme }) => themeSpace(theme, 'lg')};
  }
  .favorite {
    margin-inline-start: auto;
  }
`

export const Back = styled.div`
  margin: 0 0 ${({ theme }) => themeSpace(theme, 'md')};
`

// A message only a screen reader reads (the count of the history after a search or a filter)
export const Sr = styled.p`
  ${srOnlyCss}
`

export { phone }
