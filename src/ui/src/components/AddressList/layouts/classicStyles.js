import styled from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { blockStill, themeSpace, themeText, headingText } from '~/utils/themeTokens'
import { cardBoxCss } from '~ui/src/styles/Card'
import { hairline, phone, wrapText } from './partsStyles'

/* The refined list of saved addresses (`classic`, implementation notes): a card per address, the circle the one way to choose it,
   Edit and Delete in words, a window to add or edit. */

export const ClassicRoot = styled.div`
  display: flex;
  flex-direction: column;
  min-width: 0;
  ${blockStill}

  /* while the addresses load : a placeholder is a box of the size of what it stands for (a line of the
     text's own height), not a word on a line, which leaves the room of a descender */
  .react-loading-skeleton {
    display: block;
    line-height: inherit;
  }
`

export const Bar = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'md')} ${({ theme }) => themeSpace(theme, 'lg')};
  margin: 0 0 ${({ theme }) => themeSpace(theme, 'lg')};

  .count {
    margin: 0;
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })}
  }

  ${phone} {
    flex-direction: column-reverse;
    align-items: stretch;
  }
`

export const Rows = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
`

/* The card of an address: the circle, the address and, at the end (below it on a phone, over a hairline), its actions.
   It is the theme's choice card (components.choice paints its box, its padding and its selected state, which is the
   address the person orders with); it picks nothing by itself. This is only its layout. */
export const RowBox = styled.article`
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: start;
  column-gap: ${({ theme }) => themeSpace(theme, 'lg')};
  min-width: 0;
  text-align: start;

  ${phone} {
    grid-template-columns: auto minmax(0, 1fr);
  }
`

export const Radio = styled.span`
  grid-column: 1;
  grid-row: 1;
  display: flex;
  align-self: center;
`

export const Body = styled.div`
  grid-column: 2;
  grid-row: 1;
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  min-width: 0;
  align-self: center;
  padding-block: ${({ theme }) => themeSpace(theme, 'xs')};

  .top {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: ${({ theme }) => themeSpace(theme, 'xs')} ${({ theme }) => themeSpace(theme, 'md')};
    min-width: 0;
  }
`

export const Actions = styled.div`
  grid-column: 3;
  grid-row: 1;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  align-self: center;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};

  ${phone} {
    grid-column: 2;
    grid-row: 2;
    flex-direction: row;
    flex-wrap: wrap;
    margin-top: ${({ theme }) => themeSpace(theme, 'md')};
    padding-top: ${({ theme }) => themeSpace(theme, 'xs')};
    border-top: ${({ theme }) => hairline(theme)};
  }
`

/* The first address, when there is none: the form in a card of its own, no empty state with a button in between */
export const FirstAddress = styled.section`
  ${({ theme }) => cardBoxCss(theme, 'card')}
  padding: ${({ theme }) => themeSpace(theme, 'xl')};
  min-width: 0;

  h2 {
    margin: 0 0 ${({ theme }) => themeSpace(theme, 'sm')};
    ${({ theme }) => headingText(theme, 'h3')}
    ${wrapText}
  }
  .lede {
    margin: 0 0 ${({ theme }) => themeSpace(theme, 'xl')};
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })}
  }
`
