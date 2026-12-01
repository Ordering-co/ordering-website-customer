// The page of pieces-overlay.spec.js: the app's real ThemeProvider around the layers and selection pieces of
// implementation notes (MenuSurface, Tooltip, PopoverArrow, the Select variants, DateField). Same `window` contract as
// pieces-pz1.fixture.jsx: `mountScene(themeId, { rtl, spaced })`, `expected(component, selection)` (what
// `componentVars` says for the theme the pieces really read) and `compare(selector, checks, pseudo)`.
import React, { useLayoutEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { useTheme } from 'styled-components'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { buildAppTheme } from '~/utils/appTheme'
import { THEMES } from '~ui/src/design-system/preview/themes'
import { componentVars } from '~ui/src/design-system/lib/componentVars'
import { OrderIcon } from '~ui/src/components/AddressOrderType/OrderIcon'
import { DateField } from '~ui/src/design-system/components/DateField'
import { MenuSurface } from '~ui/src/design-system/components/Menu'
import { PopoverArrow, PopoverPanel } from '~ui/src/design-system/components/Popover'
import { Radio, RadioGroup } from '~ui/src/design-system/components/Checkbox'
import { Select, SelectContent, SelectItem, SelectRoot, SelectTrigger, SelectValue } from '~ui/src/design-system/components/Select'
import { Tooltip, TooltipContent, TooltipTrigger } from '~ui/src/design-system/components/Tooltip'

// A store with larger spacing: the arrow must not follow it.
const spaced = (base) => buildAppTheme(null, {
  version: 2,
  values: { ...base.values, tokens: { ...base.values.tokens, space: { ...base.values.tokens.space, sm: 12 } } }
})
const themeOf = (id, rtl, wide) => {
  const { theme } = THEMES.find((entry) => entry.id === id)
  return { ...(wide ? spaced(theme) : theme), rtl }
}

const Probe = () => {
  const theme = useTheme()
  useLayoutEffect(() => { window.__theme = theme })
  return null
}

const LANGUAGES = [
  { value: 'en', content: 'English', showOnSelected: 'EN' },
  { value: 'es', content: 'Español', showOnSelected: 'ES' }
]
const NARROW = [
  { value: 'delivery', content: 'Delivery or pickup in store' },
  { value: 'pickup', content: 'Pickup' }
]
const PICKUP = [
  { value: 2, name: 'Pickup', description: 'Ready for you to pick up', icon: 'bag' },
  { value: 3, name: 'Eat in', description: 'Sit down and eat at the store', icon: 'shop' },
  { value: 4, name: 'Curbside', description: 'We bring it out to your car', icon: 'carFront' }
]
const LABELS = { previous: 'Previous month', next: 'Next month', month: 'Month', year: 'Year' }
const format = (date) => date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })

const Scene = ({ themeId, rtl, wide }) => {
  const [date, setDate] = useState(new Date(2026, 10, 18))
  const [pickup, setPickup] = useState(3)
  return (
    <ThemeProvider theme={themeOf(themeId, rtl, wide)}>
      <Probe />
      <main style={{ display: 'grid', gap: 20, maxWidth: 300 }}>
        <button type='button' data-probe='outside'>Outside</button>
        <div style={{ position: 'relative', height: 120 }}>
          <MenuSurface role='listbox' aria-label='Suggestions' data-probe='menu-surface' style={{ maxHeight: 80 }}>
            {Array.from({ length: 8 }, (_, i) => <button key={i} type='button' role='option' aria-selected='false' style={{ display: 'block', width: '100%' }}>Suggestion {i + 1}</button>)}
          </MenuSurface>
        </div>
        <Tooltip>
          <TooltipTrigger delay={0} closeDelay={0} data-probe='tooltip-trigger'>Connection status</TooltipTrigger>
          <TooltipContent data-probe='tooltip'>Verify the server connection by date and time. Need help? Contact our support team.</TooltipContent>
        </Tooltip>
        <div style={{ position: 'relative', height: 80 }}>
          <PopoverPanel variant='arrow' style={{ position: 'absolute', insetBlockStart: 24, maxWidth: '100%' }}>Categories</PopoverPanel>
          <PopoverArrow data-probe='arrow' background='rgb(1, 2, 3)' style={{ insetInlineStart: 20 }} />
        </div>
        <Select aria-label='Language' size='lg' options={LANGUAGES} defaultValue='en' data-probe='select-lg' />
        <Select aria-label='Language md' options={LANGUAGES} defaultValue='en' data-probe='select-md' />
        <div style={{ display: 'flex' }}>
          <Select aria-label='Order type' narrowCap options={NARROW} defaultValue='delivery' data-probe='select-narrow' />
        </div>
        <RadioGroup segmented aria-label='Order type bar' defaultValue='delivery'>
          <Radio appearance='segment' value='delivery' data-probe='bar-delivery' icon={<OrderIcon name='truckOutline' />} label='Delivery' />
          <SelectRoot value={pickup} onValueChange={setPickup} items={PICKUP.map((item) => ({ value: item.value, label: item.name }))}>
            <SelectTrigger variant='segment' active aria-label='Pickup types' data-probe='bar-select'><SelectValue /></SelectTrigger>
            <SelectContent variant='rich' data-probe='bar-list'>
              {PICKUP.map((item) => <SelectItem key={item.value} value={item.value} icon={<OrderIcon name={item.icon} />} description={item.description} indicator>{item.name}</SelectItem>)}
            </SelectContent>
          </SelectRoot>
        </RadioGroup>
        {/* the same bar in a capsule that is already the box, choosing only on Enter, Space or a click */}
        <RadioGroup segmented capsule activation='manual' aria-label='Capsule bar' defaultValue='delivery' data-probe='cap-bar'>
          <Radio appearance='segment' value='delivery' data-probe='cap-delivery' label='Delivery' />
          <Radio appearance='segment' value='dinein' data-probe='cap-dinein' label='Eat in' />
          <SelectRoot value={pickup} onValueChange={setPickup} items={PICKUP.map((item) => ({ value: item.value, label: item.name }))}>
            <SelectTrigger variant='segment' aria-label='Pickup types capsule' data-probe='cap-select'><SelectValue /></SelectTrigger>
            <SelectContent variant='rich'>
              {PICKUP.map((item) => <SelectItem key={item.value} value={item.value} description={item.description} indicator>{item.name}</SelectItem>)}
            </SelectContent>
          </SelectRoot>
        </RadioGroup>
        <DateField label='Birthdate' placeholder='Birthdate' value={date} onChange={setDate} format={format} labels={LABELS} maxDate={new Date(2026, 11, 31)} data-probe='date-field' />
      </main>
    </ThemeProvider>
  )
}

let current = null
window.mountScene = (themeId, { rtl = false, wide = false } = {}) => {
  if (rtl) document.documentElement.setAttribute('dir', 'rtl')
  const root = document.createElement('div')
  document.body.append(root)
  current = createRoot(root)
  flushSync(() => current.render(<Scene themeId={themeId} rtl={rtl} wide={wide} />))
}

window.expected = (component, selection = {}) => {
  if (component === 'select-input') return componentVars(window.__theme, 'input', { variant: 'default', radius: 'md', ...selection })
  return componentVars(window.__theme, component, selection)
}

// Does each check's CSS paint the element as a probe with the same declaration? (as pieces-pz1.fixture.jsx)
window.compare = (selector, checks, pseudo) => {
  const el = document.querySelector(selector)
  if (!el) return { missing: selector }
  const actual = getComputedStyle(el, pseudo)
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
      const same = longhand === 'box-shadow' ? got.endsWith(expectedValue) : got === expectedValue
      if (!same) mismatches.push({ name, property: longhand, expected: expectedValue, actual: got, css: value })
    }
    probe.remove()
  }
  bare.remove()
  return { mismatches, meaningful }
}
