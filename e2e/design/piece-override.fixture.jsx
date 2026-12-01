import React from 'react'
import { createRoot } from 'react-dom/client'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { buildAppTheme } from '~/utils/appTheme'
import { THEME_ENVELOPES } from '~ui/src/design-system/preview/themes'
import { Button } from '~ui/src/design-system/components/Button'
import { BusinessItemAccordion } from '~ui/src/components/BusinessItemAccordion'
import { ConfigContext } from '~components/contexts/ConfigContext'
import { EventContext } from '~components/contexts/EventContext'
import { OrderContext } from '~components/contexts/OrderContext'
import { UtilsContext } from '~components/contexts/UtilsContext'

const cart = { products: [{ quantity: 1 }], valid_address: true, valid_maximum: true, subtotal: 12, minimum: 0 }
const order = { options: { type: 1 }, carts: { a: cart } }
const events = { on () {}, off () {} }

// The cart footer in its three layouts: the total and Checkout, Checkout over Add more products (a cart alone), and
// the two side by side (a cart of a group)
const Footer = ({ upselling, group }) => (
  <OrderContext.Provider value={[order]}>
    <ConfigContext.Provider value={[{ configs: { cart_change_business_validation: { value: '1' } } }]}>
      <EventContext.Provider value={[events]}>
        <UtilsContext.Provider value={[{ parsePrice: String }]}>
          <div id='stage' style={{ width: '100%', maxWidth: 420 }}>
            <BusinessItemAccordion
              business={{ name: 'One' }} uuid='one' cart={cart} isProducts isForceOpenAccordion total={12}
              showUpsellingInBusinessInfo={upselling} isInCartGroup={group}
              handleStoreRedirect={() => {}} handleClickCheckout={() => {}}
            >
              <div>Products</div>
            </BusinessItemAccordion>
          </div>
        </UtilsContext.Provider>
      </EventContext.Provider>
    </ConfigContext.Provider>
  </OrderContext.Provider>
)

// A Button that fills a box which clips, as the coupon card does
const Clipped = () => (
  <div id='stage' style={{ overflow: 'hidden', width: 320, padding: 0, border: '1px solid #888' }}>
    <Button type='button' appearance='ghost' color='neutral' fullWidth align='start' layout='multiline' focusInset>Offers and coupons</Button>
  </div>
)

window.mountOverride = ({ scene, themeId = 'defaults', ...props }) => {
  const theme = buildAppTheme(null, structuredClone(THEME_ENVELOPES[themeId]))
  const root = document.createElement('main')
  document.body.append(root)
  const scenes = {
    footer: <Footer {...props} />,
    clipped: <Clipped />
  }
  createRoot(root).render(<ThemeProvider theme={theme}>{scenes[scene]}</ThemeProvider>)
}
