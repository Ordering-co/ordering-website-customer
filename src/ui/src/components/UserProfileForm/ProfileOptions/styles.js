import styled from 'styled-components'
import { themeSpace } from '~/utils/themeTokens'

/* The account's tabs: the whole width of the page's box (a row of up to seven tabs, which scrolls sideways when it
   does not fit), the theme's space under it. */
export const FlexTabs = styled.nav`
  width: 100%;
  min-width: 0;
  margin: 0 0 ${props => themeSpace(props.theme, 'lg')};
`

/* The bar inside its scrollport: as wide as the tabs need, and the whole width of the port when they fit. Layout only: the
   bar and its surface are the piece's. */
export const TabsTrack = styled.div`
  display: flex;
  flex: none;
  width: max-content;
  min-width: 100%;
`
