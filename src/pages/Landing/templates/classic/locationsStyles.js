import styled from 'styled-components'
import { themeColor } from '~/utils/themeColors'

export const StoreHours = styled.p`
  margin: 0;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  font-variant-numeric: tabular-nums;
`
