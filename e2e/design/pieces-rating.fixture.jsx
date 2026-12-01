// The page of pieces-rating.spec.js: the app's real ThemeProvider (its global CSS, the focus ring and the
// `--ot-*` variables) around the preview's own Rating section (stars shown and to vote, the scale of
// five points). `window.mountScene(themeId, { rtl })` draws it; `window.paint(value)` is what the
// browser computes for a CSS color, so the spec compares what a piece paints with what the theme says.
import React from 'react'
import { createRoot } from 'react-dom/client'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { THEMES } from '~ui/src/design-system/preview/themes'
import { RatingSection } from '~ui/src/design-system/preview/sections/RatingSection'

window.mountScene = (themeId, { rtl = false } = {}) => {
  const base = THEMES.find(({ id }) => id === themeId).theme
  const theme = rtl ? { ...base, rtl: true } : base
  document.documentElement.dir = rtl ? 'rtl' : 'ltr'
  const root = document.createElement('div')
  document.body.append(root)
  createRoot(root).render(<ThemeProvider theme={theme}><main><RatingSection /></main></ThemeProvider>)
}

window.paint = (value) => {
  const probe = document.createElement('i')
  probe.style.color = value
  document.body.append(probe)
  const painted = getComputedStyle(probe).color
  probe.remove()
  return painted
}
