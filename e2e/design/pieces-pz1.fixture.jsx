// The page of pieces-pz1.spec.js: the app's real ThemeProvider (its global CSS and
// the `--ot-*` variables) around the pieces of implementation notes (Sheet, Chip, Avatar,
// Tabs, Popover, Select, Textarea, Checkbox, Radio, Choice), each in its main
// variants, a bare `a` and `textarea` (no `data-slot`: the global rules must leave
// the pieces alone and keep the legacy elements), and a few of them again inside a
// `ComponentScope` group.
//
// The spec drives it through `window`:
//  - `mountScene(themeId, { rtl })` draws it; `setTheme(themeId)` changes the theme
//    through React state, with no reload (what a store's live theme update does).
//  - `expected(component, selection, group)` is what `componentVars` says for the
//    theme the pieces really read (the platform's, a group's), so the spec compares
//    the browser with the theme and never with a literal.
//  - `compare(selector, checks, pseudo)` says whether the element's computed style
//    is what a probe element gets from the same CSS values.
import React, { useLayoutEffect, useMemo, useState } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import styled, { css, useTheme } from 'styled-components'
import { buildAppTheme } from '~/utils/appTheme'
import { scopedTheme } from '~/utils/themeGroups'
import { getThemeCss } from '~/utils/themeCss'
import { themeColor } from '~/utils/themeColors'
import { themeBorderWidth, themeFocusRing, themeSpace } from '~/utils/themeTokens'
import { linkColor } from '~ui/src/styles/Link'
import { THEMES } from '~ui/src/design-system/preview/themes'
import { componentVars } from '~ui/src/design-system/lib/componentVars'
import { CategoriesPopover } from '~ui/src/components/CategoriesPopover'
import { ComponentScope } from '~ui/src/styles/ComponentScope'
import { Avatar } from '~ui/src/design-system/components/Avatar'
import { Button } from '~ui/src/design-system/components/Button'
import { Checkbox, CheckboxGroup, Radio, RadioGroup, checkboxVars, radioVars } from '~ui/src/design-system/components/Checkbox'
import { Chip } from '~ui/src/design-system/components/Chip'
import { Choice } from '~ui/src/design-system/components/Choice'
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger, modalVars, screenRadius } from '~ui/src/design-system/components/Dialog'
import { Popover, PopoverClose, PopoverContent, PopoverDescription, PopoverPanel, PopoverTitle, PopoverTrigger, popoverVars } from '~ui/src/design-system/components/Popover'
import { Select } from '~ui/src/design-system/components/Select'
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from '~ui/src/design-system/components/Sheet'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~ui/src/design-system/components/Tabs'
import { Icon } from '~ui/src/design-system/components/Icon'
import { Input } from '~ui/src/design-system/components/Input'
import { Textarea } from '~ui/src/design-system/components/Textarea'

// None of the preview's themes has a group that changes these pieces (`header` scopes
// button and tabs, and only the button here), so this one does, on defaults: the
// product option's chip, choice, checkbox and radio, and the header's tabs.
const SCOPED = buildAppTheme(null, {
  version: 2,
  values: {
    components: {
      product_option: {
        scope: {
          chip: { base: { radius: 3 } },
          choice: { base: { radius: 3 } },
          checkbox: { base: { size: 28 } },
          radio: { base: { size: 28 } }
        }
      },
      header: { scope: { tabs: { base: { variant: 'underline' } } } }
    }
  }
})

// None of the preview's themes animates these pieces (only the modal does), so this one
// does, to see a duration that follows the theme and one that reduced motion zeroes.
const ANIMATED = { base: { animated: true, speed: 240 } }
const MOVING = buildAppTheme(null, {
  version: 2,
  values: { components: { chip: ANIMATED, tabs: ANIMATED, choice: ANIMATED, checkbox: ANIMATED, radio: ANIMATED, menu: ANIMATED } }
})

const JOINED = buildAppTheme(null, {
  version: 2,
  values: {
    components: {
      tabs: {
        variants: {
          pill: { gap: 0, joined: true, tab_radius: 12, tab_border: { width: 1, style: 'solid', color: '#8844AA' } }
        }
      }
    }
  }
})

const THEME_LIST = [...THEMES, { id: 'scoped', theme: SCOPED }, { id: 'animated', theme: MOVING }, { id: 'joined', theme: JOINED }]
const themeOf = (id, rtl) => {
  const { theme } = THEME_LIST.find((entry) => entry.id === id)
  return rtl ? { ...theme, rtl: true } : theme
}

const row = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '20px 8px', minWidth: 0, maxWidth: '100%' }
const PHOTO = `data:image/svg+xml,${encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='8' height='8'><rect width='8' height='8' fill='teal'/></svg>")}`

const Bar = ({ probe, ...tabs }) => (
  <Tabs defaultValue='a' {...tabs}>
    <TabsList aria-label={probe}>
      <TabsTrigger value='a' data-probe={`${probe}-a`}>Menu</TabsTrigger>
      <TabsTrigger value='b' data-probe={`${probe}-b`}>Reviews</TabsTrigger>
      <TabsTrigger value='c' data-probe={`${probe}-c`}>Info</TabsTrigger>
    </TabsList>
    <TabsContent value='a'>Our menu</TabsContent>
    <TabsContent value='b'>What people say</TabsContent>
    <TabsContent value='c'>Hours and address</TabsContent>
  </Tabs>
)

const OPTIONS = [
  { value: 'pickup', content: 'Pickup' },
  { value: 'delivery', content: 'Delivery' },
  { value: 'eat-in', content: 'Eat in' }
]

// Registers the theme the pieces really read (the platform's one), for `expected`.
const Probe = () => {
  const theme = useTheme()
  useLayoutEffect(() => { window.__theme = theme })
  return null
}

const NestedOverlay = ({ parent, child }) => {
  const [Parent, ParentContent, ParentTrigger, ParentTitle] = parent === 'sheet'
    ? [Sheet, SheetContent, SheetTrigger, SheetTitle]
    : [Dialog, DialogContent, DialogTrigger, DialogTitle]
  const [Child, ChildContent, ChildTrigger, ChildTitle, ChildClose] = child === 'sheet'
    ? [Sheet, SheetContent, SheetTrigger, SheetTitle, SheetClose]
    : [Dialog, DialogContent, DialogTrigger, DialogTitle, DialogClose]
  const label = `${child} in ${parent}`
  return (
    <Parent>
      <ParentTrigger>{label}</ParentTrigger>
      <ParentContent {...(parent === 'sheet' && { side: 'right' })}>
        <ParentTitle>Parent {parent}</ParentTitle>
        <Child>
          <ChildTrigger>Open child</ChildTrigger>
          <ChildContent {...(child === 'sheet' ? { layer: 'dialog' } : { phone: 'center' })}>
            <ChildTitle>Child {child}</ChildTitle>
            <ChildClose>Accept</ChildClose>
          </ChildContent>
        </Child>
      </ParentContent>
    </Parent>
  )
}

const Scene = ({ initial, rtl }) => {
  const [id, setId] = useState(initial)
  useLayoutEffect(() => {
    window.setTheme = (next) => flushSync(() => setId(next))
  }, [])
  const theme = useMemo(() => themeOf(id, rtl), [id, rtl])
  return (
    <ThemeProvider theme={theme}>
      <Probe />
      <main style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 24, padding: 8 }}>
        <section style={row} aria-label='Chips'>
          <Chip data-probe='chip'>Pizza</Chip>
          <Chip data-probe='chip-selected' selected>Burgers</Chip>
          <Chip data-probe='chip-off' selected={false}>Sushi</Chip>
          <Chip data-probe='chip-static' interactive={false}>Open now</Chip>
          <Chip data-probe='chip-status' status='complete'>Address</Chip>
          <Chip data-probe='chip-disabled' disabled>Closed</Chip>
          <Chip data-probe='chip-link' render={<a href='#chip' />} nativeButton={false}>As a link</Chip>
        </section>
        <section style={row} aria-label='Avatars'>
          <Avatar data-probe='avatar' alt='Ana' />
          <Avatar data-probe='avatar-text' size='xl' fallback='AB' alt='Ana B' />
          <Avatar data-probe='avatar-photo' size='lg' src={PHOTO} alt='Photo' />
        </section>
        <section aria-label='Tabs'>
          <Bar probe='tabs-pill' variant='pill' />
          <Bar probe='tabs-underline' variant='underline' />
          <Bar probe='tabs-plain' variant='plain' layout='fill' />
          <Bar probe='tabs-scoped' group='header' />
        </section>
        <section style={row} aria-label='Popover, select and sheet'>
          <Popover>
            <PopoverTrigger data-probe='popover-trigger'>Popover</PopoverTrigger>
            <PopoverContent>
              <div style={{ padding: 12, display: 'grid', gap: 8 }}>
                <PopoverTitle>Delivery time</PopoverTitle>
                <PopoverDescription>Pick the moment.</PopoverDescription>
                <PopoverClose data-probe='popover-close'>Done</PopoverClose>
              </div>
            </PopoverContent>
          </Popover>
          <Select data-probe='select' aria-label='Order type' options={OPTIONS} defaultValue='pickup' />
          <Sheet>
            <SheetTrigger data-probe='sheet-trigger'>Sheet</SheetTrigger>
            <SheetContent aria-label='Your order'>
              <SheetHeader>
                <SheetTitle>Your order</SheetTitle>
                <SheetDescription>Two items</SheetDescription>
              </SheetHeader>
              <SheetFooter><SheetClose data-probe='sheet-done'>Done</SheetClose></SheetFooter>
            </SheetContent>
          </Sheet>
          <Sheet>
            <SheetTrigger data-probe='sheet-right-trigger'>Side sheet</SheetTrigger>
            <SheetContent side='right' aria-label='Filters'>
              <SheetTitle>Filters</SheetTitle>
            </SheetContent>
          </Sheet>
          <NestedOverlay parent='sheet' child='dialog' />
          <NestedOverlay parent='sheet' child='sheet' />
          <NestedOverlay parent='dialog' child='sheet' />
        </section>
        <section style={{ ...row, alignItems: 'start' }} aria-label='Fields'>
          <Textarea data-probe='textarea' aria-label='Notes' placeholder='Notes' />
          <textarea id='bare-textarea' data-probe='bare-textarea' aria-label='A bare textarea' defaultValue='legacy' />
          <a id='bare-a' data-probe='bare-a' href='#bare'>A bare link</a>
          <Button data-probe='button'>Order</Button>
        </section>
        <section style={{ ...row, columnGap: 32 }} aria-label='Checkbox and radio'>
          <Checkbox data-probe='checkbox' label='Add cutlery' />
          <Checkbox data-probe='checkbox-alone' aria-label='Alone' defaultChecked />
          <RadioGroup aria-label='Size' defaultValue='m' style={row}>
            <Radio data-probe='radio-s' value='s' label='Small' />
            <Radio data-probe='radio-m' value='m' label='Medium' />
            <Radio data-probe='radio-l' value='l' label='Large' />
          </RadioGroup>
        </section>
        <section style={{ display: 'grid', gap: 8 }} aria-label='Segmented radios'>
          {['pill', 'underline', 'plain'].map((variant) => (
            <RadioGroup key={variant} segmented variant={variant} aria-label={`seg-${variant}`} defaultValue='b'>
              <Radio appearance='segment' data-probe={`seg-${variant}-a`} value='a' label='Left' />
              <Radio appearance='segment' data-probe={`seg-${variant}-b`} value='b' label='Whole' />
              <Radio appearance='segment' data-probe={`seg-${variant}-c`} value='c' label='Right' />
            </RadioGroup>
          ))}
        </section>
        <section style={{ display: 'grid', gap: 8 }} aria-label='Choice'>
          <RadioGroup aria-label='Crust' defaultValue='thin' style={{ display: 'grid', gap: 8 }}>
            <Choice data-probe='choice-thin' value='thin' title='Thin' secondary='+ $1.00' />
            <Choice data-probe='choice-thick' value='thick' title='Thick' />
          </RadioGroup>
          <CheckboxGroup aria-label='Extras' defaultValue={['cheese']} style={{ display: 'grid', gap: 8 }}>
            <Choice data-probe='choice-cheese' type='check' value='cheese' title='Cheese' />
            <Choice data-probe='choice-bacon' type='check' value='bacon' title='Bacon' />
            {/* a small control of the caller's (inline size, as a legacy one sizes itself) in the `end` slot */}
            <Choice data-probe='choice-end' type='check' value='ham' title='Ham' end={<button type='button' data-probe='choice-end-button' aria-label='More' style={{ width: 20, height: 20, marginInlineStart: 'auto' }}>+</button>} />
          </CheckboxGroup>
        </section>
        <ComponentScope group='product_option'>
          <section style={row} aria-label='Scoped to the product option'>
            <Chip data-probe='scoped-chip'>Scoped</Chip>
            <Checkbox data-probe='scoped-checkbox' label='Scoped box' />
            <RadioGroup aria-label='Scoped crust' defaultValue='a' style={{ display: 'grid', gap: 8 }}>
              <Choice data-probe='scoped-choice' value='a' title='Scoped choice' />
            </RadioGroup>
          </section>
        </ComponentScope>
      </main>
    </ThemeProvider>
  )
}

// A store can choose different border widths for its field states.
const BorderStates = ({ themeId, rtl, bottom }) => {
  const base = themeOf(themeId, rtl)
  const border = (width, color) => ({ width, color, style: 'solid' })
  const sides = bottom ? 'bottom' : 'all'
  const field = { border_sides: sides, border: border(1, '#555555'), padding_x: 20 }
  const states = { hover: { border: border(3, '#006633') }, focus: { border: border(2, '#0055aa') } }
  const build = (name) => ({
    ...base.values.components[name],
    base: { ...base.values.components[name].base, ...field },
    variants: { default: { states } }
  })
  const theme = buildAppTheme(null, {
    version: 2,
    values: { ...base.values, components: { ...base.values.components, input: build('input'), search_bar: build('search_bar') } }
  }, { rtl })
  return (
    <ThemeProvider theme={{ ...theme, rtl }}>
      <Probe />
      <main style={{ maxWidth: 280, display: 'grid', gap: 20 }}>
        <button type='button' data-probe='outside'>Outside</button>
        <Input variant='search-bar' aria-label='Search reviews' data-probe='border-search' prefix={<Icon name='search' />} defaultValue='Pizza' />
        <Input variant='clear-textual' aria-label='Search stores' data-probe='border-clear' clear={{ label: 'Clear', onClick: () => {} }} defaultValue='Pizza' />
        <Input variant='clear-textual' aria-label='Search by name' data-probe='border-magnifier' />
        <Textarea variant='compact-resizable' aria-label='Optional comment' data-probe='border-textarea' defaultValue='Pizza' />
        <div>
          <Select presentation='mobile-sheet' aria-label='Delivery method' data-probe='border-select' options={OPTIONS} defaultValue='pickup' />
        </div>
      </main>
    </ThemeProvider>
  )
}

const ArrowVariant = ({ themeId, rtl }) => {
  const base = themeOf(themeId, rtl)
  const theme = buildAppTheme(null, {
    version: 2,
    values: { ...base.values, tokens: { ...base.values.tokens, space: { ...base.values.tokens.space, sm: 12 } } }
  })
  return <ThemeProvider theme={{ ...theme, rtl }}>
    <PopoverPanel variant='arrow' style={{ position: 'absolute', insetBlockStart: 32 }}>Categories</PopoverPanel>
  </ThemeProvider>
}

const MigratedVariants = ({ themeId, rtl }) => {
  const theme = themeOf(themeId, rtl)
  const [categories, setCategories] = useState(false)
  const [loading, setLoading] = useState(false)
  useLayoutEffect(() => {
    window.setMigrationLoading = (next) => flushSync(() => setLoading(next))
  }, [])
  return (
    <ThemeProvider theme={theme}>
      <Probe />
      <main style={{ display: 'grid', gap: 20, maxWidth: 300 }}>
        <div>
          <Select presentation='mobile-sheet' aria-label='Delivery method' data-probe='migrated-select' options={OPTIONS} defaultValue='pickup' disabled={loading} fullWidth />
        </div>
        <div id='category-lists'>
          <button type='button' className='category-popover-toggle' onClick={() => setCategories(!categories)}>Choose category</button>
        </div>
        <CategoriesPopover open={categories} onClose={() => setCategories(false)} CategoriesPopoverUI={({ onSelect }) => (
          <>
            <button type='button' onClick={onSelect}>Bowls</button>
            {Array.from({ length: 80 }, (_, index) => <div key={index}>Category {index + 1}</div>)}
          </>
        )} />
        <div>
          <Select presentation='mobile-sheet' aria-label='Student' data-probe='invalid-single' invalid options={[OPTIONS[0]]} />
        </div>
      </main>
    </ThemeProvider>
  )
}

let current = null
window.mountScene = (themeId, { rtl = false, borderStates = false, bottom = false, arrowVariant = false, migratedVariants = false } = {}) => {
  if (rtl) document.documentElement.setAttribute('dir', 'rtl')
  const root = document.createElement('div')
  document.body.append(root)
  current = createRoot(root)
  let scene = <Scene initial={themeId} rtl={rtl} />
  if (arrowVariant) scene = <ArrowVariant themeId={themeId} rtl={rtl} />
  if (borderStates) scene = <BorderStates themeId={themeId} rtl={rtl} bottom={bottom} />
  if (migratedVariants) scene = <MigratedVariants themeId={themeId} rtl={rtl} />
  flushSync(() => current.render(scene))
}

// What the pieces read: `componentVars` of the theme in scope, as the piece asks it.
const READ = {
  chip: (theme) => componentVars(theme, 'chip', { size: 'md', variant: 'default' }),
  checkbox: (theme) => checkboxVars(theme),
  radio: (theme) => radioVars(theme),
  avatar: (theme, selection) => componentVars(theme, 'avatar', selection),
  tabs: (theme, selection) => componentVars(theme, 'tabs', selection),
  menu: (theme) => componentVars(theme, 'menu', { radius: 'md' }),
  popover: (theme) => popoverVars(theme),
  input: (theme) => componentVars(theme, 'input', { variant: 'default', radius: 'md' }),
  modal: (theme) => modalVars(theme, { size: 'sm', closeButton: true }),
  // what SheetContent writes on its portal: the modal's, the screen's radius and the shadow of the bottom edge
  sheet: (theme) => ({
    ...modalVars(theme, { size: 'sm', closeButton: true }),
    ...screenRadius(theme),
    '--ui-modal-shadow': getThemeCss(theme, 'modal').base.shadow.up
  })
}
window.expected = (component, selection = {}, group) => {
  const outer = window.__theme
  const theme = group ? scopedTheme(outer, group) : outer
  return (READ[component] ?? ((t, s) => componentVars(t, component, s)))(theme, selection)
}

// Does each check's CSS (`{ name, prop, value, read? }`: the declaration `prop: value`, and the
// longhands to read, `prop` by default) paint the element as it paints a probe that
// has the declaration and the element's own font size (for the unitless line height)?
// `meaningful`: how many checks expect something other than what a bare element has,
// i.e. where a class that does nothing would be caught.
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
      // (a Tailwind shadow lists its own empty ring layers before the theme's)
      const same = longhand === 'box-shadow' ? got.endsWith(expectedValue) : got === expectedValue
      if (!same) mismatches.push({ name, property: longhand, expected: expectedValue, actual: got, css: value })
    }
    probe.remove()
  }
  bare.remove()
  return { mismatches, meaningful }
}

// What the global CSS and the theme's tokens say, for the elements that are not a piece's.
window.tokens = () => ({
  link: linkColor(window.__theme),
  focusRing: themeFocusRing(window.__theme),
  borderStrong: themeColor(window.__theme, 'border_strong'),
  thin: themeBorderWidth(window.__theme, 'thin', { fixed: true })
})
