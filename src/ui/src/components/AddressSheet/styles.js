import styled from 'styled-components'
import { themeSpace, themeText, themeRadius } from '~/utils/themeTokens'
import { themeColor } from '~/utils/themeColors'

// The sheet's content: the field, the device's location, the saved addresses, one lg space apart
export const SheetBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  min-width: 0;
  /* Google draws its suggestions in a list of the page, under the field, not inside the sheet: on a phone a short
     sheet leaves the field low and the list falls below the screen. A taller body keeps the field in the upper half. */
  ${({ $tall }) => $tall && 'min-block-size: 60dvh;'}
`

// The field with the suggestions of the map that is not Google's under it (Google draws its own list in a portal)
export const SearchArea = styled.div`
  position: relative;
  min-width: 0;
`

// The suggestions, in flow under the field (a sheet scrolls; a floating list would be clipped by it)
export const SuggestionList = styled.ul`
  display: flex;
  flex-direction: column;
  margin: ${({ theme }) => themeSpace(theme, 'sm')} 0 0;
  padding: 0;
  list-style: none;
`

// A row: the icon and the address together at the start, the theme's gap between them
export const RowContent = styled.span`
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 0;
  gap: ${({ theme }) => themeSpace(theme, 'md')};

  svg {
    flex-shrink: 0;
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
  }
`

export const RowText = styled.span`
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: ${({ theme }) => themeSpace(theme, 'xs')} 0;
  overflow-wrap: anywhere;

  b {
    font-weight: inherit;
    color: ${({ theme }) => themeColor(theme, 'text')};
  }

  span {
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'caption')}
  }
`

export const GroupTitle = styled.h3`
  margin: 0 0 ${({ theme }) => themeSpace(theme, 'xs')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => themeText(theme, 'h4')}
`

export const Hint = styled.p`
  margin: 0;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'caption')}
`

// What went wrong, told next to the field it concerns; it names the way out
export const Problem = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  padding: ${({ theme }) => themeSpace(theme, 'md')};
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  background: ${({ theme }) => themeColor(theme, 'danger_subtle')};
  color: ${({ theme }) => themeColor(theme, 'danger_text')};
  ${({ theme }) => themeText(theme, 'body')}

  p {
    margin: 0;
  }
`

export const SavedGroup = styled.section`
  display: flex;
  flex-direction: column;
  min-width: 0;
`
