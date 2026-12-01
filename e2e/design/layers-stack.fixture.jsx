// layers that are siblings (not one inside the other): two dialogs opened together, and the
// real combination of the app, the side cart (SheetOverlay, `drawer`) with the global alert (ConfirmDialog)
// that a rejected quantity update raises over it.
import React, { useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { THEMES } from '~ui/src/design-system/preview/themes'
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '~ui/src/design-system/components/Dialog'
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '~ui/src/design-system/components/Sheet'
import { SheetOverlay } from '~ui/src/components/Overlay/overlays'
import { ConfirmDialog } from '~ui/src/components/Confirm/ConfirmDialog'

// `bare`: no `finalFocus`, as a dialog opened by state: the focus goes back to what had it when it opened
const Siblings = ({ bare }) => {
  const opener = useRef(null)
  const [open, setOpen] = useState({ one: false, two: false })
  return (
    <main>
      <button type='button' id='before'>Previous</button>
      <button type='button' id='open-both' ref={opener} onClick={() => setOpen({ one: true, two: true })}>Open both</button>
      <Dialog open={open.one} onOpenChange={(next) => setOpen((o) => ({ ...o, one: next }))}>
        <DialogContent id='one' phone='center' finalFocus={bare ? undefined : opener}><DialogTitle>One</DialogTitle><button type='button' id='action-one'>Action one</button></DialogContent>
      </Dialog>
      <Dialog open={open.two} onOpenChange={(next) => setOpen((o) => ({ ...o, two: next }))}>
        <DialogContent id='two' phone='center' finalFocus={bare ? undefined : opener}><DialogTitle>Two</DialogTitle><button type='button' id='action-two'>Action two</button></DialogContent>
      </Dialog>
    </main>
  )
}

// The cart in its drawer: the quantity control asks the API, which refuses, and the global alert opens over it.
const Cart = () => {
  const [cart, setCart] = useState(false)
  const [error, setError] = useState(false)
  return (
    <main>
      <button type='button' id='open-cart' onClick={() => setCart(true)}>Cart</button>
      <SheetOverlay open={cart} onClose={() => setCart(false)} side='right' title='Cart'>
        <button type='button' id='quantity' onClick={() => setError(true)}>Increase quantity</button>
        <button type='button' id='checkout'>Checkout</button>
      </SheetOverlay>
      <ConfirmDialog open={error} title='Error' content='The quantity could not be updated' onClose={() => setError(false)} onAccept={() => setError(false)} acceptText='Accept' />
    </main>
  )
}

// A sheet inside a dialog: it is nested, so it keeps its place over it.
const Nested = () => (
  <main>
    <button type='button' id='before'>Previous</button>
    <Dialog>
      <DialogTrigger id='open-dialog'>Open dialog</DialogTrigger>
      <DialogContent id='dialog' phone='center'>
        <DialogTitle>Dialog</DialogTitle>
        <Sheet>
          <SheetTrigger id='open-sheet'>Open sheet</SheetTrigger>
          <SheetContent id='sheet'>
            <SheetTitle>Sheet</SheetTitle>
            <button type='button' id='sheet-action' style={{ background: '#00ff00' }}>Sheet action</button>
          </SheetContent>
        </Sheet>
      </DialogContent>
    </Dialog>
  </main>
)

const SCENES = { siblings: Siblings, 'siblings-bare': () => <Siblings bare />, cart: Cart, nested: Nested }
window.mountScene = (scene, themeId = 'defaults') => {
  const Scene = SCENES[scene]
  createRoot(document.body.appendChild(document.createElement('div'))).render(<ThemeProvider theme={THEMES.find(({ id }) => id === themeId).theme}><Scene /></ThemeProvider>)
}
