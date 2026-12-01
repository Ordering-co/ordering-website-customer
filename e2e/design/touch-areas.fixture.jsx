import React from 'react'
import { createRoot } from 'react-dom/client'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { buildAppTheme } from '~/utils/appTheme'
import { THEME_ENVELOPES } from '~ui/src/design-system/preview/themes'
import { ProductItemAccordion } from '~ui/src/components/ProductItemAccordion'
import { Stepper, StepperInput } from '~ui/src/design-system/components/Stepper'
import { Input } from '~ui/src/design-system/components/Input'
import { OrderContext } from '~components/contexts/OrderContext'
import { UtilsContext } from '~components/contexts/UtilsContext'
import { ConfigContext } from '~components/contexts/ConfigContext'
import { EventContext } from '~components/contexts/EventContext'
import { BusinessItemAccordion } from '~ui/src/components/BusinessItemAccordion'
import { BackLink } from '~ui/src/components/BusinessProductsListing/BackLink'

// The controls the 44 px touch floor  measures, each one mounted as the app does:
// the cart's line (its stepper and its Edit link, in the accordion that clips), a product's typed
// quantity and the profile / address fields.
const line = {
  id: 1,
  code: 'a1',
  name: 'Burger',
  price: 9.5,
  total: 19,
  quantity: 2,
  valid: true,
  valid_quantity: true,
  valid_menu: true,
  options: {},
  ingredients: {}
}
const noop = () => {}
const cartData = { products: [{ quantity: 2 }], valid_address: true, valid_maximum: true, subtotal: 19, minimum: 0 }
const order = { loading: false, options: { type: 1 }, carts: { a: cartData } }
const events = { on () {}, off () {} }
const utils = { parsePrice: String, parseDate: String, timeFormat: 'HH:mm' }

const scenes = {
  back: <BackLink label='Back' onClick={noop} />,
  cart: (
    <OrderContext.Provider value={[order]}>
      <ConfigContext.Provider value={[{ configs: { cart_change_business_validation: { value: '1' } } }]}>
        <EventContext.Provider value={[events]}>
          <UtilsContext.Provider value={[utils]}>
            <BusinessItemAccordion business={{ name: 'Store' }} uuid='a' cart={cartData} isProducts total={19} showUpsellingInBusinessInfo>
              <ProductItemAccordion
                product={line} isCartProduct hideQuantitySelector={false} getProductMax={() => 10} offsetDisabled={() => 10}
                changeQuantity={noop} onDeleteProduct={noop} onEditProduct={noop}
              />
              <ProductItemAccordion
                product={{ ...line, id: 2, code: 'a2', name: 'Pizza' }} isCartProduct hideQuantitySelector
                changeQuantity={noop} onDeleteProduct={noop} onEditProduct={noop} canEditFromImage
              />
            </BusinessItemAccordion>
          </UtilsContext.Provider>
        </EventContext.Provider>
      </ConfigContext.Provider>
    </OrderContext.Provider>
  ),
  quantity: (
    <Stepper size='md' onDecrement={noop} onIncrement={noop} decrementProps={{ 'data-doc-control': 'q-dec' }} incrementProps={{ 'data-doc-control': 'q-inc' }}>
      <StepperInput data-doc-control='q-input' aria-label='Quantity' inputMode='numeric' defaultValue='1' />
    </Stepper>
  ),
  fields: (
    <form style={{ display: 'grid', gap: 8 }}>
      <Input aria-label='Name' defaultValue='Ada' data-doc-control='f-1' />
      <Input aria-label='Birthday' type='date' data-doc-control='f-2' />
      <Input aria-label='Phone' defaultValue='555' data-doc-control='f-3' />
    </form>
  )
}

window.mountTouchAreas = ({ surface, themeId = 'defaults', rtl = false }) => {
  const theme = buildAppTheme(null, structuredClone(THEME_ENVELOPES[themeId]))
  const dir = rtl ? 'rtl' : 'ltr'
  document.documentElement.dir = dir
  const root = document.createElement('main')
  root.style.padding = '24px'
  document.body.append(root)
  createRoot(root).render(<ThemeProvider theme={theme} direction={dir}>{scenes[surface]}</ThemeProvider>)
}
