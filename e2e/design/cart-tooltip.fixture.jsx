import React from 'react'
import { createRoot } from 'react-dom/client'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { ConfigContext } from '~components/contexts/ConfigContext'
import { OrderContext } from '~components/contexts/OrderContext'
import { UtilsContext } from '~components/contexts/UtilsContext'
import { buildAppTheme } from '~/utils/appTheme'
import { THEME_ENVELOPES } from '~ui/src/design-system/preview/themes'
import { DialogOverlay, SheetOverlay } from '~ui/src/components/Overlay/overlays'
import { CartUI } from '~ui/src/components/Cart'

// The cart's UI (the real one) with a delivery that is free by a partner's extra value, on the three
// places it lives: inline in the page, in the Dialog of the mobile navigation and in the Sheet of the
// cart drawer. Only what is outside the cart is stood in for: the order and the utilities it reads.
const cart = {
  uuid: 'cart-1',
  business_id: 1,
  business: { id: 1, name: 'Demo Store', slug: 'demo-store' },
  products: [],
  taxes: [],
  valid: true,
  valid_products: true,
  valid_address: true,
  valid_schedule: true,
  valid_maximum: true,
  valid_minimum: true,
  minimum: 0,
  subtotal: 9.5,
  total: 9.5,
  delivery_price_with_discount: 5,
  metafields: [{ key: 'extra_value_free_delivery', value: '-5' }]
}
const order = { options: { type: 1 }, carts: { 'businessId:1': cart } }

const Content = () => (
  <CartUI cart={cart} currentCartUuid='cart-1' isProducts clearCart={() => {}} changeQuantity={() => {}} getProductMax={() => 10} offsetDisabled={false} removeProduct={() => {}} onClickCheckout={() => {}} isCheckout={false} isCartPending={false} showDiscountInCart forceHideBusiness forceHideComments forceHideCoupon forceHideUpselling hideDriverTip hideProductList />
)

const Host = ({ host }) => {
  if (host === 'dialog') return <DialogOverlay open title='My cart' onClose={() => {}}><Content /></DialogOverlay>
  if (host === 'sheet') return <SheetOverlay open side='right' title='Your cart' onClose={() => {}}><Content /></SheetOverlay>
  return <main style={{ padding: 16 }}><Content /></main>
}

window.mountCart = ({ themeId = 'defaults', host = 'inline', rtl = false }) => {
  const theme = { ...buildAppTheme(null, structuredClone(THEME_ENVELOPES[themeId])), rtl }
  if (rtl) document.documentElement.setAttribute('dir', 'rtl')
  const root = document.body.appendChild(document.createElement('div'))
  createRoot(root).render(
    <ThemeProvider theme={theme}>
      <OrderContext.Provider value={[order]}>
        <ConfigContext.Provider value={[{ configs: {} }]}>
          <UtilsContext.Provider value={[{ parsePrice: (value) => `$${Number(value).toFixed(2)}`, parseNumber: String }]}>
            <button type='button' id='before'>Before</button>
            <Host host={host} />
          </UtilsContext.Provider>
        </ConfigContext.Provider>
      </OrderContext.Provider>
    </ThemeProvider>
  )
}
