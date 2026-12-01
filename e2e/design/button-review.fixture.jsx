import React, { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { buildAppTheme } from '~/utils/appTheme'
import { THEME_ENVELOPES } from '~ui/src/design-system/preview/themes'
import { DialogOverlay } from '~ui/src/components/Overlay/overlays'
import { CardButton, CollapsibleHeadingButton } from '~ui/src/design-system/components/ButtonAppearances'
import { Button } from '~ui/src/design-system/components/Button'
import { OrderCard } from '~ui/src/components/LastOrders/styles'
import { BusinessItemAccordion } from '~ui/src/components/BusinessItemAccordion'
import { BusinessReviewsUI } from '~ui/src/components/BusinessReviews'
import { Container as HeaderOption } from '~ui/src/components/HeaderOption/styles'
import { ConfigContext } from '~components/contexts/ConfigContext'
import { EventContext } from '~components/contexts/EventContext'
import { OrderContext } from '~components/contexts/OrderContext'
import { UtilsContext } from '~components/contexts/UtilsContext'

const cart = { products: [{ quantity: 1 }], valid_address: true, valid_maximum: true, subtotal: 12, minimum: 0 }
const order = { options: { type: 1 }, carts: { a: cart, b: cart } }
const events = { on () {}, off () {} }

const Phone = () => {
  const [clicks, setClicks] = useState(0)
  return (
    <>
      <Button render={<a href='tel:123456' />} nativeButton={false} iconLine onClick={event => {
        event.preventDefault()
        setClicks(value => value + 1)
      }}>Call driver</Button>
      <output>{clicks}</output>
    </>
  )
}

const Cart = ({ checkout }) => {
  const [cleared, setCleared] = useState('')
  const [pending, setPending] = useState(false)
  window.setCartPending = setPending
  return (
    <OrderContext.Provider value={[order]}>
      <ConfigContext.Provider value={[{ configs: { cart_change_business_validation: { value: '1' } } }]}>
        <EventContext.Provider value={[events]}>
          <UtilsContext.Provider value={[{ parsePrice: String }]}>
            {['One', 'Two'].map(name => (
              <BusinessItemAccordion
                key={name} business={{ name }} uuid={name} cart={cart} isProducts total={12}
                isCheckout={checkout} showUpsellingInBusinessInfo={!checkout}
                isCartPending={name === 'One' && pending}
                handleClearProducts={() => setCleared(name)} handleChangeStore={() => setCleared(name)}
              >
                <div>Products for {name}</div>
              </BusinessItemAccordion>
            ))}
            <output>{cleared}</output>
          </UtilsContext.Provider>
        </EventContext.Provider>
      </ConfigContext.Provider>
    </OrderContext.Provider>
  )
}

const Ranking = ({ dialog }) => {
  const [rating, setRating] = useState('all')
  const content = (
    <>
      <BusinessReviewsUI isColumnMode stars={4} reviewsList={{ reviews: [], loading: false }} handleClickOption={setRating} />
      <output>{rating}</output>
    </>
  )
  return dialog
    ? <DialogOverlay legacyMaxWidth width='460px' open>{content}</DialogOverlay>
    : content
}

const Busy = () => {
  const [busy, setBusy] = useState(false)
  window.setReviewBusy = setBusy
  return (
    <>
      <CollapsibleHeadingButton busy={busy}><span>Option title</span><span>Option details</span></CollapsibleHeadingButton>
      <CardButton busy={busy}>Order summary</CardButton>
    </>
  )
}

window.mountButtonReview = ({ surface, rtl = false, themeId = 'defaults', bottom = false, reviewDialog = false, modalPadding }) => {
  const envelope = structuredClone(THEME_ENVELOPES[themeId])
  const { values } = envelope
  if (surface === 'ranking') {
    values.visibility = { ...values.visibility, 'business.reviews.ranking': true }
    if (modalPadding) {
      values.components ??= {}
      values.components.modal ??= {}
      values.components.modal.base = { ...values.components.modal.base, padding: modalPadding }
    }
  }
  if (surface === 'change-store') {
    values.components ??= {}
    values.components.link = { base: { underline: 'none' }, sizes: { sm: { text: { size: 18 } } } }
  }
  if (surface === 'field') {
    values.components ??= {}
    values.components.input = {
      base: { border_sides: bottom ? 'bottom' : 'all', border: { width: 1, style: 'solid', color: '#112233' } },
      variants: { default: { states: { hover: { border: null }, focus: { border: { width: 2, style: 'solid', color: '#0055aa' } } } } }
    }
  }
  if (surface === 'busy') {
    values.components ??= {}
    values.components.card = {
      variants: { default: { states: { hover: { shadow: { x: 0, y: 5, blur: 9, spread: 0, color: '#112233', opacity: 0.4, elevation: 2 } } } } }
    }
  }
  const theme = buildAppTheme(null, envelope)
  const dir = rtl ? 'rtl' : 'ltr'
  document.documentElement.dir = dir
  const root = document.createElement('main')
  document.body.append(root)
  const scenes = {
    phone: <Phone />,
    busy: <Busy />,
    orders: <OrderCard><span className='order-container'>Order 123</span><span className='order-price'>$39.00</span></OrderCard>,
    cart: <Cart />,
    'change-store': <Cart checkout />,
    ranking: <Ranking dialog={reviewDialog} />,
    field: <HeaderOption variant='moment'>ASAP</HeaderOption>
  }
  createRoot(root).render(<ThemeProvider theme={theme} direction={dir}>{scenes[surface]}</ThemeProvider>)
}
