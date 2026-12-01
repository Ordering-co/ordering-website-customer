import styled from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { themeBorderStyle, themeBorderWidth, themeRadius, themeSpace } from '~/utils/themeTokens'

// the bar at its own width, centered in the footer or the menu panel. It is quiet: the footer's own background, a thin line, and the
// chosen mode keeps the pill's accent
export const Container = styled.div`
  display: flex;
  justify-content: center;
  padding: ${({ theme }) => themeSpace(theme, 'md')};

  [data-variant] {
    background: transparent;
    box-shadow: none;
    border: ${({ theme }) => themeBorderWidth(theme, 'thin', { fixed: true })} ${({ theme }) => themeBorderStyle(theme)} ${({ theme }) => themeColor(theme, 'border_strong')};
    border-radius: ${({ theme }) => themeRadius(theme, 'full')};
    color: inherit;
  }
`
