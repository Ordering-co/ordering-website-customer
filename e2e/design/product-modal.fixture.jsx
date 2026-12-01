// The page of product-modal.spec.js: the app's real ThemeProvider around the preview's
// product window (ProductModal around the real ProductForm, preview/sections/
// 1309-product-modal.jsx) and its opener, a button of the page. Nothing is sent
// anywhere: the order's `addProduct` only records.
//
// The spec drives it through `window`:
//  - `mountScene(themeId, { rtl, layout, missing, state })` draws it; `setTheme(themeId)`
//    changes the theme through React state with no reload; `configure({ layout, missing, state })`
//    changes what the window forces.
//  - `expected()` is what the helpers say for the theme the window really reads, so the spec
//    compares the browser with the theme and never with a literal.
//  - `compare(selector, checks)` says whether the element's computed style is what a probe
//    element gets from the same CSS values.
import React, { useCallback, useLayoutEffect, useMemo, useState } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { ApiContext } from '~components/contexts/ApiContext'
import { LanguageContext } from '~components/contexts/LanguageContext'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { useTheme } from 'styled-components'
import { themeValue } from '~/utils/themeTokens'
import { themeColor } from '~/utils/themeColors'
import { buildAppTheme } from '~/utils/appTheme'
import { THEMES } from '~ui/src/design-system/preview/themes'
import { componentVars } from '~ui/src/design-system/lib/componentVars'
import { closeButtonProps } from '~ui/src/design-system/components/Dialog'
import { SheetOverlay } from '~ui/src/components/Overlay/overlays'
import { ProductModal } from '~ui/src/components/ProductForm/ProductModal'
import { ProductAlert } from '~ui/src/components/ProductForm/ProductDialogs'
import { PRODUCT_NAME_ID } from '~ui/src/components/ProductForm/productModalSettings'
import { ProductModalScene, previewProductTheme } from '~ui/src/design-system/preview/sections/1309-product-modal'
import { themeSlot } from '~/utils/themeGroups'

// A page with no origin (`setContent`) has no localStorage: the form reads one key of it.
try {
  window.localStorage.getItem('x')
} catch (error) {
  const store = {}
  Object.defineProperty(window, 'localStorage', {
    value: { getItem: (key) => store[key] ?? null, setItem: (key, value) => { store[key] = String(value) }, removeItem: (key) => { delete store[key] } }
  })
}

// None of the preview's themes changes the window's width, so this one does (the theme's own
// number, in px): a window that ignored it would pass on the others.
const NARROW = buildAppTheme(null, { version: 2, values: { components: { product_modal: { base: { width: 620 } } } } })
const THEME_LIST = [...THEMES, { id: 'narrow', theme: NARROW }]

const themeOf = (id, rtl) => {
  const theme = typeof id === 'object'
    ? buildAppTheme(null, { version: 2, values: id })
    : THEME_LIST.find((entry) => entry.id === id).theme
  return rtl ? { ...theme, rtl: true } : theme
}

// What the window really reads (the theme the form sees, with what the preview forces).
const Probe = ({ forced }) => {
  const theme = useTheme()
  useLayoutEffect(() => { window.__theme = previewProductTheme(theme, forced) })
  return null
}

const emptyAddressesApi = [{
  setAccessToken: () => ({
    users: () => ({
      addresses: () => ({
        get: async () => ({ content: { error: false, result: [] } })
      })
    })
  })
}]

const Scene = ({ initial, rtl, messages, config }) => {
  const [id, setId] = useState(initial)
  const [forced, setForced] = useState(config)
  const [open, setOpen] = useState(false)
  const [added, setAdded] = useState([])
  useLayoutEffect(() => {
    window.setTheme = (next) => flushSync(() => setId(next))
    window.configure = (next) => flushSync(() => setForced((previous) => ({ ...previous, ...next })))
    window.openProduct = () => flushSync(() => setOpen(true))
  }, [])
  useLayoutEffect(() => { window.__added = added })
  const theme = useMemo(() => themeOf(id, rtl), [id, rtl])
  const language = useMemo(() => messages ? [{}, (key, fallback) => messages[key] ?? fallback ?? key] : undefined, [messages])
  const onAdd = useCallback((product) => setAdded((previous) => [...previous, { quantity: product.quantity, total: product.total, options: Object.keys(product.options || {}) }]), [])
  return (
    <ThemeProvider theme={theme}>
      <Probe forced={forced} />
      <main style={{ padding: 8 }}>
        <button type='button' id='opener' data-probe='opener' onClick={() => setOpen(true)}>Open the product</button>
        <p data-probe='added'>{added.length}</p>
      </main>
      <ApiContext.Provider value={forced.state === 'no-address' ? emptyAddressesApi : undefined}>
        <LanguageContext.Provider value={language}>
          <ProductModalScene {...forced} open={open} onClose={() => setOpen(false)} onAdd={onAdd} />
        </LanguageContext.Provider>
      </ApiContext.Provider>
    </ThemeProvider>
  )
}

window.mountScene = (themeId, { rtl = false, locale, messages, layout = 'sheet', missing = 'jump', state = 'choosing' } = {}) => {
  if (rtl) document.documentElement.setAttribute('dir', 'rtl')
  if (locale) document.documentElement.lang = locale
  const root = document.createElement('div')
  document.body.append(root)
  flushSync(() => createRoot(root).render(<Scene initial={themeId} rtl={rtl} messages={messages} config={{ layout, missing, state }} />))
}

// Use the same two overlay components as the cart popover and its editor,
// including the Alert that ProductForm can open above the editor.
const CartDrawerScene = ({ layout }) => {
  const [drawerOpen, setDrawerOpen] = useState(true)
  const [editorOpen, setEditorOpen] = useState(false)
  const [alertOpen, setAlertOpen] = useState(false)
  const theme = useMemo(() => themeOf({ components: { product_modal: { base: { layout } } } }), [layout])
  return (
    <ThemeProvider theme={theme}>
      <SheetOverlay open={drawerOpen} side='right' title='Your cart' data-doc-section='cart-popover' onClose={() => setDrawerOpen(false)}>
        <button type='button' onClick={() => setEditorOpen(true)}>Edit product</button>
        {editorOpen && (
          <ProductModal dataDocSection='product-edit-dialog' onClose={() => setEditorOpen(false)}>
            <h2 id={PRODUCT_NAME_ID}>Cart product</h2>
            <button type='button' onClick={() => setAlertOpen(true)}>Update</button>
            <ProductAlert open={alertOpen} title='Quantity' content={['Quantity is above the maximum']} onClose={() => setAlertOpen(false)} />
          </ProductModal>
        )}
      </SheetOverlay>
    </ThemeProvider>
  )
}

window.mountCartDrawer = (layout) => {
  const root = document.createElement('div')
  document.body.append(root)
  flushSync(() => createRoot(root).render(<CartDrawerScene layout={layout} />))
}

// What the window's pieces read: the width and the slots of `product_modal`, and the chip of
// the option navigation (`size` is the slot's, `md` where the theme names none).
window.expected = () => {
  const theme = window.__theme
  const navigation = themeSlot(theme, 'product_modal', 'navigation')
  const modal = componentVars(theme, 'modal', { size: 'md' })
  const addSlot = themeSlot(theme, 'product_modal', 'add')
  return {
    width: themeValue(theme, 'product_modal', 'base.width'),
    modalBackground: modal['--ui-modal-background'],
    motion: modal['--ui-modal-motion-duration'],
    close: componentVars(theme, 'button', closeButtonProps(theme, 'product_modal')),
    // the add button's values as the theme resolves its slot (size lg and color primary where it names none)
    add: componentVars(theme, 'button', {
      size: addSlot?.size ?? 'lg',
      color: addSlot?.color ?? 'primary',
      ...(addSlot?.appearance && { appearance: addSlot.appearance })
    }),
    chip: componentVars(theme, 'chip', { size: ['sm', 'md', 'lg'].includes(navigation?.size) ? navigation.size : 'md', variant: 'default' }),
    background: themeColor(theme, 'surface')
  }
}

// Does each check's CSS (`{ name, prop, value, read? }`: the declaration `prop: value`, and the
// longhands to read, `prop` by default) paint the element as it paints a probe that has the
// declaration and the element's own font size? `meaningful` counts the checks that expect
// something other than a bare element has: where a class that does nothing would be caught.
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
      const same = longhand === 'box-shadow' ? got.endsWith(expectedValue) : got === expectedValue
      if (!same) mismatches.push({ name, property: longhand, expected: expectedValue, actual: got, css: value })
    }
    probe.remove()
  }
  bare.remove()
  return { mismatches, meaningful }
}
