// The page of product-skeleton.spec.js: the app's real ThemeProvider around the product window (ProductModal around the
// real ProductForm and its controller, the preview's scene) with a product as the menu lists it (`load_type: 'lazy'`):
// the form asks the API for its options, and the spec holds that request. The API is the real SDK pointed at
// `api.fixture.test`, which the browser context answers. Nothing is sent: the order's `addProduct` only records.
//
// The spec drives it through `window`:
//  - `mountProduct(themeId, { layout, rtl, state })` draws the open window. `layout` is the value of
//    `components.product_modal.base.layout`, forced on a copy of the theme's values by the scene.
//  - `productJson(state)` is the API's answer for the product (the product the scene stands for).
//  - `window.__theme` is the theme the window really reads.
import React, { useLayoutEffect, useMemo } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { useTheme } from 'styled-components'
import { Ordering } from '~components/sdk/lib/index'
import { ApiContext } from '~components/contexts/ApiContext'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { THEMES } from '~ui/src/design-system/preview/themes'
import { ProductModalScene, previewProductTheme, productOf } from '~ui/src/design-system/preview/sections/1309-product-modal'

// A page with no origin (`setContent`) has no localStorage: the form reads one key of it.
try {
  window.localStorage.getItem('x')
} catch (error) {
  const store = {}
  Object.defineProperty(window, 'localStorage', {
    value: { getItem: (key) => store[key] ?? null, setItem: (key, value) => { store[key] = String(value) }, removeItem: (key) => { delete store[key] } }
  })
}

const Probe = ({ forced }) => {
  const theme = useTheme()
  useLayoutEffect(() => { window.__theme = previewProductTheme(theme, forced) })
  return null
}

const Scene = ({ themeId, rtl, forced }) => {
  const base = THEMES.find((entry) => entry.id === themeId).theme
  const theme = useMemo(() => (rtl ? { ...base, rtl: true } : base), [base, rtl])
  const ordering = useMemo(() => new Ordering({ url: 'https://api.fixture.test', version: 'v400', project: 'fixture', language: 'en', appId: 'fixture', appInternalName: 'website' }), [])
  const api = useMemo(() => [ordering, { setLanguage: () => {} }], [ordering])
  return (
    <ThemeProvider theme={theme}>
      <Probe forced={forced} />
      <ApiContext.Provider value={api}>
        <ProductModalScene {...forced} lazy open onClose={() => {}} onAdd={() => {}} />
      </ApiContext.Provider>
    </ThemeProvider>
  )
}

// no ingredients: a block most stores do not have, which the skeleton does not reserve
window.productJson = (state = 'choosing') => JSON.stringify({ error: false, result: { ...productOf(state), ingredients: [] } })

window.mountProduct = (themeId, { layout = 'card', rtl = false, state = 'choosing' } = {}) => {
  if (rtl) document.documentElement.setAttribute('dir', 'rtl')
  const root = document.createElement('div')
  document.body.append(root)
  flushSync(() => createRoot(root).render(<Scene themeId={themeId} rtl={rtl} forced={{ layout, missing: 'jump', state }} />))
}
