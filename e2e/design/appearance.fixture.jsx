import React from 'react'
import { createRoot } from 'react-dom/client'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { THEMES } from '~ui/src/design-system/preview/themes'
import { AppearanceToggle } from '~ui/src/components/AppearanceToggle'

window.mountAppearanceToggle = () => {
  const theme = THEMES.find(({ id }) => id === 'defaults').theme
  createRoot(document.getElementById('root')).render(
    <ThemeProvider theme={theme}><AppearanceToggle /></ThemeProvider>
  )
}
