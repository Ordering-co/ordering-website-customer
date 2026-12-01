import styled from 'styled-components'
import { blockStill, themeSpace } from '~/utils/themeTokens'
import { cardBoxCss } from '~ui/src/styles/Card'
import { wrapText } from '../parts'

/* The clear list of sessions (`list`, implementation notes): the list of before, this device first, each session a card of the
   theme with its name (or its day), its dates in words and Sign out in words; "Sign out the other sessions" is the main
   action under the list and signing out everywhere the discreet one. */

export const Rows = styled.ul`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  margin: 0;
  padding: 0;
  list-style: none;
`

/* A session is a card of components.card (with its inner space) that cannot be touched (only its button can): no hover.
   Its button goes to the end, under the data when the text is long. */
export const Row = styled.li`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')} ${({ theme }) => themeSpace(theme, 'lg')};
  min-width: 0;
  ${({ theme }) => cardBoxCss(theme, 'card', { padding: true })}
  ${blockStill}
`

export const Info = styled.div`
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  min-width: min(100%, 14ch);
  ${wrapText}

  .title {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: ${({ theme }) => themeSpace(theme, 'xs')} ${({ theme }) => themeSpace(theme, 'md')};
  }
`

/* What closes many: the main action and, apart and discreet, the one that also closes this device */
export const Bulk = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  margin-top: ${({ theme }) => themeSpace(theme, 'xl')};
`
