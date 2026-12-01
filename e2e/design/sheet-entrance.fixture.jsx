// the cart drawer opens by the header's icon and, after a product add, by the same open state; the add also
// makes the cart's accordion scroll itself into view (BusinessItemAccordion) while the sheet is still entering. The real
// SheetOverlay, with a body that does that scroll on the add route only.
import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { THEMES } from '~ui/src/design-system/preview/themes'
import { SheetOverlay } from '~ui/src/components/Overlay/overlays'

const Body = ({ scrollsIntoView }) => {
  const section = useRef(null)
  useEffect(() => {
    if (!scrollsIntoView) return undefined
    const frame = requestAnimationFrame(() => section.current?.scrollIntoView({ block: 'nearest' }))
    return () => cancelAnimationFrame(frame)
  }, [scrollsIntoView])
  return <section ref={section}><p>1 x Burger</p><button type='button'>Checkout</button></section>
}

const Scene = () => {
  const [route, setRoute] = useState(null)
  const open = (next) => () => setRoute(next)
  return (
    <main>
      <button type='button' id='icon' onClick={open('icon')}>Cart</button>
      <button type='button' id='add' onClick={open('add')}>Add</button>
      <SheetOverlay open={!!route} onClose={() => setRoute(null)} title='Your cart' side='right' width={500}>
        <Body scrollsIntoView={route === 'add'} />
      </SheetOverlay>
    </main>
  )
}

window.mountScene = (themeId) => {
  const root = document.createElement('div')
  document.body.append(root)
  createRoot(root).render(<ThemeProvider theme={THEMES.find(({ id }) => id === themeId).theme}><Scene /></ThemeProvider>)
}
