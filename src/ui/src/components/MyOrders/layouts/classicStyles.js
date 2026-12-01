import styled from 'styled-components'
import { themeSpace } from '~/utils/themeTokens'

/* The tabs of the refined orders page: the bar a space (xl) over the list, as the page's rhythm */
export const TabsBar = styled.div`
  margin: 0 0 ${({ theme }) => themeSpace(theme, 'xl')};
`
