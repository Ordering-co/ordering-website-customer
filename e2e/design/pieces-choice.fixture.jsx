// The page of pieces-choice.spec.js: the app's real ThemeProvider (its global CSS and the `--ot-*`
// variables) around the preview's own Choice and Checkbox sections, which hold every variant of this
// family (action rows, balance rows, switch rows, a card with actions out of its radiogroup, the
// standalone Switch). `window.mountScene(themeId, { rtl })` draws them.
//
// `window.paint(value)` is what the browser computes for a CSS color, so the spec compares what a
// piece paints with what the theme says, never with a literal.
import React from 'react'
import { createRoot } from 'react-dom/client'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { THEMES } from '~ui/src/design-system/preview/themes'
import { ChoiceSection, CheckboxSection } from '~ui/src/design-system/preview/sections'

const Scene = ({ theme }) => (
  <ThemeProvider theme={theme}>
    <main>
      <ChoiceSection />
      <CheckboxSection />
    </main>
  </ThemeProvider>
)

window.mountScene = (themeId, { rtl = false } = {}) => {
  const base = THEMES.find(({ id }) => id === themeId).theme
  const theme = rtl ? { ...base, rtl: true } : base
  document.documentElement.dir = rtl ? 'rtl' : 'ltr'
  const root = document.createElement('div')
  document.body.append(root)
  createRoot(root).render(<Scene theme={theme} />)
}

window.paint = (value) => {
  const probe = document.createElement('i')
  probe.style.color = value
  document.body.append(probe)
  const painted = getComputedStyle(probe).color
  probe.remove()
  return painted
}
