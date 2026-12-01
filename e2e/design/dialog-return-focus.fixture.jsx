// the checkout's "Log in / Sign up for faster checkout" links live in a component that is a new
// function on every render (UserDetails' BelowTitleComponent), so the link that was clicked is remounted when
// the dialog opens and again when it closes. The real DialogOverlay, with the checkout's hook.
import React, { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { THEMES } from '~ui/src/design-system/preview/themes'
import { DialogOverlay } from '~ui/src/components/Overlay/overlays'
import { useAuthTriggerFocus } from '~ui/src/components/Checkout/useAuthTriggerFocus'

const Checkout = () => {
  const [open, setOpen] = useState({ login: false, signup: false })
  const [name, setName] = useState('')
  const authFocus = useAuthTriggerFocus(open.login || open.signup)
  const Links = () => (
    <p>
      <button type='button' id='login' data-checkout-auth='login' onClick={() => { authFocus.openedBy('login'); setOpen({ ...open, login: true }) }}>Log in for faster checkout</button>
      <button type='button' id='signup' data-checkout-auth='signup' onClick={() => { authFocus.openedBy('signup'); setOpen({ ...open, signup: true }) }}>Sign up for faster checkout</button>
    </p>
  )
  return (
    <main>
      <button type='button' id='open-menu'>Open menu</button>
      <input id='name' aria-label='Name' value={name} onChange={(e) => setName(e.target.value)} />
      <Links />
      {open.login && <DialogOverlay open title='Login' size='xl' onClose={() => setOpen({ ...open, login: false })} finalFocus={authFocus.finalFocus}><input aria-label='Email' /></DialogOverlay>}
      {open.signup && <DialogOverlay open title='Sign up' size='xl' onClose={() => setOpen({ ...open, signup: false })} finalFocus={authFocus.finalFocus}><input aria-label='Email' /></DialogOverlay>}
    </main>
  )
}

window.mountScene = (themeId) => {
  const root = document.createElement('div')
  document.body.append(root)
  createRoot(root).render(<ThemeProvider theme={THEMES.find(({ id }) => id === themeId).theme}><Checkout /></ThemeProvider>)
}
