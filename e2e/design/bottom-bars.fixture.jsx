import React from 'react'
import { createRoot } from 'react-dom/client'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { buildAppTheme } from '~/utils/appTheme'
import { THEME_ENVELOPES } from '~ui/src/design-system/preview/themes'
import { NavigationBarContainer, BOTTOM_NAV_DOCKED } from '~ui/src/components/NavigationBar/styles'
import { BottomBarScrollPadding } from '~ui/src/components/NavigationBar/useBottomBarScrollPadding'
import { MobileWrapperPlaceOrderButton } from '~ui/src/components/Checkout/styles'
import { MobileCartViewWrapper } from '~ui/src/components/BusinessProductsListing/styles'

// implementation notes, M2: a page of buttons under the bars fixed at the bottom, each the real styled bar of the app
// (the navigation, the store's cart bar docked on it, the checkout's place order bar that hides it), and the real
// BottomBarScrollPadding the app mounts. `padding` false is the page without it, to show the defect.
const Page = ({ bars, padding }) => (
  <>
    {padding && <BottomBarScrollPadding />}
    {/* the room the app leaves at the page's end for its bars (App.js, CheckoutBottomRoom) */}
    <main style={{ padding: '0 16px 200px' }}>
      {Array.from({ length: 40 }, (_, index) => <p key={index}><button type='button' id={`b${index}`} style={{ height: 44 }}>Control {index}</button></p>)}
    </main>
    {bars.includes('nav') && <NavigationBarContainer data-doc-section='mobile-bottom-navigation'>Navigation</NavigationBarContainer>}
    {bars.includes('cart') && <MobileCartViewWrapper className={BOTTOM_NAV_DOCKED}>Cart bar</MobileCartViewWrapper>}
    {bars.includes('place') && <MobileWrapperPlaceOrderButton className={BOTTOM_NAV_DOCKED}>Place Order</MobileWrapperPlaceOrderButton>}
  </>
)

window.mountBars = ({ themeId = 'defaults', bars = ['nav'], padding = true } = {}) => {
  const theme = buildAppTheme(null, structuredClone(THEME_ENVELOPES[themeId]))
  const root = document.body.appendChild(document.createElement('div'))
  createRoot(root).render(<ThemeProvider theme={theme}><Page bars={bars} padding={padding} /></ThemeProvider>)
}
