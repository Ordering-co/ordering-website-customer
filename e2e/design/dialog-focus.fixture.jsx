// a page with a header (an Open menu button, links) behind an open Dialog, and a Sheet over a Dialog.
import React from 'react'
import { createRoot } from 'react-dom/client'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { THEMES } from '~ui/src/design-system/preview/themes'
import { Input } from '~ui/src/design-system/components/Input'
import { Button } from '~ui/src/design-system/components/Button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '~ui/src/design-system/components/Dialog'

const Scene = ({ theme }) => (
  <ThemeProvider theme={theme}>
    <header><button type='button' id='open-menu'>Open menu</button><a href='#home' id='home'>Home</a></header>
    <main><button type='button' id='page-button'>Page button</button></main>
    <Dialog defaultOpen>
      <DialogContent>
        <DialogHeader><DialogTitle>Login</DialogTitle></DialogHeader>
        <Input id='email' aria-label='Email' />
        <Input id='password' aria-label='Password' />
        <a href='#create' id='create'>Create account</a>
        <Button id='submit'>Login</Button>
      </DialogContent>
    </Dialog>
  </ThemeProvider>
)

window.mountScene = (themeId) => {
  const root = document.createElement('div')
  document.body.append(root)
  createRoot(root).render(<Scene theme={THEMES.find(({ id }) => id === themeId).theme} />)
}
