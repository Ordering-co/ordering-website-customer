// The page of pieces-actions.spec.js: the app's real ThemeProvider (its global CSS and the `--ot-*`
// variables) around ActionsSection, the preview's demo of the action pieces (Stepper, TabsAction as a
// link, the working icon button, the hidden submit, the slider stop, Dot, the skin for a link the page
// builds), and a bare `a` and `button` with no `data-slot` (the global rules must leave the pieces alone).
//
// The spec drives it through `window`:
//  - `mountScene(themeId, { rtl })` draws it.
//  - `expected(component, selection)` is what `componentVars` says for the theme the pieces really
//    read, so the spec compares the browser with the theme and never with a literal.
//  - `compare(selector, checks)` says whether the element's computed style is what a probe element gets
//    from the same CSS values.
import React, { useLayoutEffect } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { useTheme } from 'styled-components'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { THEMES } from '~ui/src/design-system/preview/themes'
import { getThemeCss } from '~/utils/themeCss'
import { componentVars } from '~ui/src/design-system/lib/componentVars'
import { ActionsSection } from '~ui/src/design-system/preview/sections/ActionsSection'

const Probe = () => {
  const theme = useTheme()
  useLayoutEffect(() => { window.__theme = theme })
  return null
}

window.mountScene = (themeId, { rtl = false } = {}) => {
  if (rtl) document.documentElement.setAttribute('dir', 'rtl')
  const { theme } = THEMES.find((entry) => entry.id === themeId)
  const root = document.createElement('div')
  document.body.append(root)
  flushSync(() => createRoot(root).render(
    <ThemeProvider theme={rtl ? { ...theme, rtl: true } : theme}>
      <Probe />
      <main style={{ padding: 8 }}>
        <ActionsSection />
      </main>
    </ThemeProvider>
  ))
}

window.expected = (component, selection = {}) => componentVars(window.__theme, component, selection)
// the style the bar has with no variant asked for: the theme's default one
window.tabsDefaultVariant = () => getThemeCss(window.__theme, 'tabs').base.variant
window.iconSm = () => window.__theme.css.tokens.icon.sm

window.compare = (selector, checks) => {
  const el = document.querySelector(selector)
  if (!el) return { missing: selector }
  const actual = getComputedStyle(el)
  const probe = document.createElement('div')
  probe.style.fontSize = actual.fontSize
  document.body.append(probe)
  const bare = getComputedStyle(document.createElement('div'))
  const mismatches = []
  let meaningful = 0
  for (const { name, prop, value } of checks) {
    probe.style.setProperty(prop, value)
    const want = getComputedStyle(probe).getPropertyValue(prop)
    if (want !== bare.getPropertyValue(prop)) meaningful += 1
    const got = actual.getPropertyValue(prop)
    if (got !== want) mismatches.push({ name, property: prop, expected: want, actual: got, css: value })
  }
  probe.remove()
  return { mismatches, meaningful }
}
