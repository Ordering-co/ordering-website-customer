import styled from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { blockStill, themeSpace, themeText } from '~/utils/themeTokens'
import { cardBoxCss } from '~ui/src/styles/Card'
import { wrapText } from '../parts'

/* The clear list of saved cards (`list`, implementation notes): the list of before, each card a card of the theme with its brand
   drawn, its name, its expiry and badges when the gateway gives them, and Remove in words. */

export const Rows = styled.ul`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  margin: 0;
  padding: 0;
  list-style: none;
`

/* A card of the theme (components.card, with its inner space). It is not touched (only its Remove is): no hover. The
   Remove goes to the end, under the data when the text is long (wrap). */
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
  min-width: min(100%, 12ch);
  ${wrapText}

  .name {
    margin: 0;
    color: ${({ theme }) => themeColor(theme, 'text')};
    ${({ theme }) => themeText(theme, 'label', { props: ['size', 'line', 'weight'] })}
  }

  .meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: ${({ theme }) => themeSpace(theme, 'xs')} ${({ theme }) => themeSpace(theme, 'sm')};
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
  }

  .expired {
    color: ${({ theme }) => themeColor(theme, 'danger_text')};
  }
`
