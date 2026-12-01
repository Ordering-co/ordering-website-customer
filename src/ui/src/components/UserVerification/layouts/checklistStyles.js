import styled, { css } from 'styled-components'
import { getThemeCss } from '~/utils/themeCss'
import { themeColor } from '~/utils/themeColors'
import { headingText, radiusBelowPill, themeMedia, themeRadius, themeSpace, themeText } from '~/utils/themeTokens'
import { logoPlateCss } from '~ui/src/styles/Logo'
import { cardBoxCss, cardPadding } from '~ui/src/styles/Card'
import { stepMarkerCss } from '~ui/src/styles/Steps'
import { fieldGap } from '~ui/src/styles/Field'

/* The checklist page (`checklist`, implementation notes): on a computer, the context of the order on one side and the list of what the
   site asks for on the other; on a phone the context is a strip over the list. Every box is the theme's: components.card for
   the panel and the rows, components.steps for the marker of each row. */

// the width from which the account pages are 75% of the screen (styles/Page): the context and the list go side by side there
const SIDE_BY_SIDE = 769
const WIDE = `@media (width >= ${SIDE_BY_SIDE}px)`
// how wide the two columns together may grow
const SHELL_WIDTH = '100ch'

export const Shell = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  width: min(100%, ${SHELL_WIDTH});
  gap: ${({ theme }) => themeSpace(theme, 'xl')};
  align-items: start;
  ${WIDE} {
    grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
  }
`

// The card's rounding; a pill (radius "full") would turn a card this tall into an oval that its own text sticks out of
const cardRadius = (theme) => radiusBelowPill(theme, getThemeCss(theme, 'card').base.radius, themeSpace(theme, 'xl'))

// where the customer comes from and where they go back to
export const Context = styled.aside`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;
  ${({ theme }) => css`
    ${cardBoxCss(theme, 'card', { padding: true })}
    border-radius: ${cardRadius(theme)};
  `}
  ${WIDE} {
    flex-direction: column;
    align-items: flex-start;
    gap: ${({ theme }) => themeSpace(theme, 'lg')};
    padding: ${({ theme }) => themeSpace(theme, 'xl')};
  }
  > div {
    display: grid;
    gap: ${({ theme }) => themeSpace(theme, 'xxs')};
    min-width: 0;
  }
  h2 {
    margin: 0;
    overflow-wrap: anywhere;
    ${({ theme }) => headingText(theme, 'h3')}
  }
  p {
    margin: 0;
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'body')}
  }
`

// the store's logo, or its initial when it has no photo
export const Mark = styled.span`
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  box-sizing: border-box;
  width: ${({ theme }) => themeMedia(theme, '3xs')};
  height: ${({ theme }) => themeMedia(theme, '3xs')};
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => headingText(theme, 'h3')}
  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    ${({ theme }) => logoPlateCss(theme)}
  }
`

export const Main = styled.div`
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: ${({ theme }) => fieldGap(theme)};
`

export const Head = styled.div`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  h1 {
    margin: 0;
    ${({ theme }) => headingText(theme, 'h1')}
  }
  p {
    margin: 0;
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'body')}
  }
`

export const Rows = styled.ol`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  margin: 0;
  padding: 0;
  list-style: none;
`

export const Row = styled.li`
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: start;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;
  ${({ theme }) => css`
    ${cardBoxCss(theme, 'card')}
    padding: ${cardPadding(theme, 'card') ?? themeSpace(theme, 'md')};
    border-radius: ${cardRadius(theme)};
  `}
`

// the number of the row, or its check (components.steps: done, current, still to come)
export const Marker = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  ${({ theme, $state }) => stepMarkerCss(theme, { state: $state })}
`

export const RowBody = styled.div`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;
`

export const RowHead = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'xs')} ${({ theme }) => themeSpace(theme, 'md')};
  > div {
    display: grid;
    min-width: 0;
    flex: 1 1 auto;
  }
  strong {
    ${({ theme }) => themeText(theme, 'body')}
    font-weight: bolder;
  }
  span {
    overflow-wrap: anywhere;
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'caption')}
  }
`

// what the open row holds: the way to send, or the code field with its countdowns
export const RowOpen = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;
`

export const Done = styled.div`
  display: grid;
  justify-items: start;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  p {
    margin: 0;
    ${({ theme }) => themeText(theme, 'body')}
  }
`
