// implementation notes / a dialog and a bottom sheet with a body long enough to scroll under the close
// (and the sheet's handle), ending in the action (`#cta`): the page the specs scroll and hit-test. `window.mountScene(themeId, kind)`;
// kind `sheet` is a sheet of buttons, `sheet-fields` a sheet of text fields (implementation notes, the keyboard).
import React from 'react'
import { createRoot } from 'react-dom/client'
import { useKeyboardOpen } from '~ui/hooks/useKeyboardOpen'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { THEMES } from '~ui/src/design-system/preview/themes'
import { Input } from '~ui/src/design-system/components/Input'
import { Button } from '~ui/src/design-system/components/Button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '~ui/src/design-system/components/Dialog'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '~ui/src/design-system/components/Sheet'

const ROWS = Array.from({ length: 24 }, (_, i) => i)

const Rows = ({ kind }) => [...ROWS.map((i) => (kind === 'sheet'
  ? <button key={i} type='button' role='radio' aria-checked='false' data-row={i} style={{ display: 'block', width: '100%', height: 44, flexShrink: 0 }} onClick={(e) => e.currentTarget.setAttribute('aria-checked', 'true')}>Option {i}</button>
  : <Input key={i} id={`f${i}`} aria-label={`Field ${i}`} />)), <Button key='cta' id='cta'>Login</Button>]

// App mounts it once; a scene that is not the app does the same
const Scene = ({ theme, kind, hideClose }) => {
  useKeyboardOpen()
  return (
    <ThemeProvider theme={theme}>
      {kind.startsWith('sheet')
        ? (
          <Sheet defaultOpen>
            <SheetContent showCloseButton={!hideClose}><SheetHeader><SheetTitle>Choose</SheetTitle></SheetHeader><Rows kind={kind} /></SheetContent>
          </Sheet>)
        : (
          <Dialog defaultOpen>
            <DialogContent><DialogHeader><DialogTitle>A title that is long enough to take two lines on a narrow screen</DialogTitle></DialogHeader><Rows kind={kind} /></DialogContent>
          </Dialog>)}
    </ThemeProvider>
  )
}

// `hideClose`: a sheet with no X (`hideCloseDefault`, as the re-order product sheet): only the handle owns the top
window.mountScene = (themeId, kind, hideClose = false) => {
  const root = document.createElement('div')
  document.body.append(root)
  createRoot(root).render(<Scene theme={THEMES.find(({ id }) => id === themeId).theme} kind={kind} hideClose={hideClose} />)
}
