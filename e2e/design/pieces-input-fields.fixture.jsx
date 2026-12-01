// The page of pieces-input-fields.spec.js: the app's real ThemeProvider (its global CSS and the `--ot-*`
// variables) around the showcase sections of the field pieces (InputCode, InputPhone, SdkField), and an
// Input with a wide suffix (a quantity stepper).
//
// The spec drives it through `window`:
//  - `mountScene(themeId, { rtl })` draws it.
//  - `expected(component, selection)` is what `componentVars` says for the theme the pieces really read,
//    so the spec compares the browser with the theme and never with a literal.
//  - `compare(selector, checks)` says whether the element's computed style is what a probe element gets from
//    the same CSS values.
import React, { useLayoutEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { useTheme } from 'styled-components'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { THEMES } from '~ui/src/design-system/preview/themes'
import { componentVars } from '~ui/src/design-system/lib/componentVars'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { Input } from '~ui/src/design-system/components/Input'
import { InputCodeSection, InputPhoneSection, SdkFieldSection } from '~ui/src/design-system/preview/sections'

// Registers the theme the pieces really read (the platform's one), for `expected`.
const Probe = () => {
  const theme = useTheme()
  useLayoutEffect(() => { window.__theme = theme })
  return null
}

const Stepper = () => {
  const [quantity, setQuantity] = useState(1)
  return (
    <>
      <Button shape='icon' size='xs' appearance='ghost' color='neutral' aria-label='Decrease quantity' type='button' onClick={() => setQuantity(Math.max(1, quantity - 1))}><Icon name='dashCircle' /></Button>
      <span>{quantity}</span>
      <Button shape='icon' size='xs' appearance='ghost' color='neutral' aria-label='Increase quantity' type='button' onClick={() => setQuantity(quantity + 1)}><Icon name='plusCircle' /></Button>
    </>
  )
}

const Scene = ({ themeId, rtl }) => {
  const { theme } = THEMES.find(({ id }) => id === themeId)
  return (
    <ThemeProvider theme={rtl ? { ...theme, rtl: true } : theme}>
      <Probe />
      <main style={{ display: 'grid', gap: 20, maxWidth: 600, margin: '0 auto' }}>
        <InputCodeSection />
        <InputPhoneSection />
        <SdkFieldSection />
        <Input data-probe='wide' aria-label='Item' placeholder='Describe the product' suffixWide suffix={<Stepper />} />
        <Input data-probe='icon' aria-label='Item with an icon' suffix={<Icon name='user' />} />
      </main>
    </ThemeProvider>
  )
}

window.mountScene = (themeId, { rtl = false } = {}) => {
  if (rtl) document.documentElement.setAttribute('dir', 'rtl')
  const root = document.createElement('div')
  document.body.append(root)
  flushSync(() => createRoot(root).render(<Scene themeId={themeId} rtl={rtl} />))
}

window.expected = (component, selection = {}) => componentVars(window.__theme, component, selection)

// Does each check's CSS (`{ name, prop, value, read? }`: the declaration `prop: value`, and the longhands to
// read, `prop` by default) paint the element as it paints a probe that has the declaration and the element's
// own font size (for the unitless line height)? `meaningful`: how many checks expect something other than
// what a bare element has, i.e. where a class that does nothing would be caught.
window.compare = (selector, checks) => {
  const el = document.querySelector(selector)
  if (!el) return { missing: selector }
  const actual = getComputedStyle(el)
  const make = () => {
    const probe = document.createElement('div')
    probe.style.fontSize = actual.fontSize
    document.body.append(probe)
    return probe
  }
  const bare = make()
  const mismatches = []
  let meaningful = 0
  for (const { name, prop, value, read = [prop] } of checks) {
    const probe = make()
    probe.style.setProperty(prop, value)
    const want = getComputedStyle(probe)
    const base = getComputedStyle(bare)
    for (const longhand of read) {
      const expectedValue = want.getPropertyValue(longhand)
      if (expectedValue !== base.getPropertyValue(longhand)) meaningful += 1
      const got = actual.getPropertyValue(longhand)
      // (a Tailwind shadow lists its own empty ring layers before the theme's)
      const same = longhand === 'box-shadow' ? got.endsWith(expectedValue) : got === expectedValue
      if (!same) mismatches.push({ name, property: longhand, expected: expectedValue, actual: got, css: value })
    }
    probe.remove()
  }
  bare.remove()
  return { mismatches, meaningful }
}
