// The page the browser spec loads: the app's real ThemeProvider (its global CSS
// and the `--ot-*` variables) around legacy elements (no `data-slot`: a bare
// h2, button and input, as every legacy screen has) and the design system's
// pieces (Button, Input, an open Dialog). `window.mountScene(themeId)` draws it;
// `window.openLegacyPopup()` adds the legacy Popup's root (`#app-modals`, with
// content) to the body: call it before or after the scene to stack it under or
// over the Dialog.
import React from 'react'
import { createRoot } from 'react-dom/client'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { buildAppTheme } from '~/utils/appTheme'
import { THEMES } from '~ui/src/design-system/preview/themes'
import { Button } from '~ui/src/design-system/components/Button'
import { Input } from '~ui/src/design-system/components/Input'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '~ui/src/design-system/components/Dialog'

const Scene = ({ theme, fixtureSearch }) => (
  <ThemeProvider theme={theme}>
    <main>
      <h2 id='legacy-h2'>A legacy heading</h2>
      <button id='legacy-button'>A legacy button</button>
      <input id='legacy-input' aria-label='A legacy field' />
      <Button id='piece-button'>A piece button</Button>
      {fixtureSearch && <Input id='piece-search' component='search_bar' aria-label='A piece search field' />}
      <Input id='piece-input' aria-label='A piece field' />
      <Input id='piece-suffix-input' aria-label='A piece field with a suffix' suffix={<span id='piece-suffix' />} />
    </main>
    <Dialog defaultOpen>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delivery details</DialogTitle>
          <DialogDescription>Where should we bring it?</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button id='dialog-button'>Save</Button>
          <Button id='dialog-outline-button' appearance='outline'>Cancel</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </ThemeProvider>
)

window.mountScene = (themeId, values) => {
  const theme = values ? buildAppTheme(null, { version: 2, values }) : THEMES.find(({ id }) => id === themeId).theme
  const root = document.createElement('div')
  document.body.append(root)
  createRoot(root).render(<Scene theme={theme} fixtureSearch={!!values} />)
}

// What the legacy Popup puts in the body (its root: `.popup-backdrop` in
// ThemeContext, fixed, 20002) with a card over the whole page.
window.openLegacyPopup = () => {
  const root = document.createElement('div')
  root.id = 'app-modals'
  root.style.cssText = 'position:fixed;top:0;bottom:0;left:0;right:0;z-index:20002'
  root.innerHTML = '<div id="legacy-popup" style="position:absolute;inset:0;background:#fff">A legacy popup</div>'
  document.body.append(root)
}
