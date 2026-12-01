// The page of store-page.spec.js: the app's real ThemeProvider around the real RenderProductsLayout (the store page's
// direct menu, classic and visual showcase, implementation notes and the redraw of them) with a store, its categories and products, and no network. Only what is outside the page is stood in
// for: the contexts it reads (session, order, config, utils, toast, event) and the app's header, a sticky bar that
// carries what the page measures (`data-app-header`, its scroll behavior and state, maintained by the real
// `useHeaderScroll`).
//
// The spec drives it through `window`:
//  - `mountStore(themeId, { template, behavior, cover, closed, rtl, cart, featured, moment })` draws it. `template` is
//    the value of `components.store_page.base.template` (`menu_index_no_cart`, the schema's default, when it is not
//    given; `null` leaves the theme without one), forced on a copy of the theme's values, the way the product
//    window forces its layout; `cart` puts that product (id) in the cart, `featured` marks the first products as
//    featured, `moment` is the order's chosen moment, `manyCategories` a long menu (the bar scrolls sideways), `searchLayout` and `phoneSearchLayout`
//    the theme's `components.search_bar` layout for computers and phones, `searchValue` a product search already applied,
//    `copies` (featured dishes repeated under new ids), `bigMenu` (n products in one category), `productWindow` (a click on a
//    product opens the real ProductModal over what is open) and `quickAdd` (the "+" puts the product in the cart), `loading: true` draws the loading skeleton until
//    `window.finishLoading()` (`loading: false` draws the content with the footer that follows the page in the app, to
//    measure the skeleton against it). What the page asks of the store is recorded in `window.__added`
//    (the "+") and `window.__clicked` (a name), `window.__preorder` (the closed notice's button).
//  - `window.__theme` is the theme the page really reads; `expected()` is what the helpers say for it, as the
//    browser computes it (on a probe element), so the spec compares with the theme and never with a literal.
import React, { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { useTheme } from 'styled-components'
import { ConfigContext } from '~components/contexts/ConfigContext'
import { EventContext } from '~components/contexts/EventContext'
import { OrderContext } from '~components/contexts/OrderContext'
import { SessionContext } from '~components/contexts/SessionContext'
import { ToastContext } from '~components/contexts/ToastContext'
import { UtilsContext } from '~components/contexts/UtilsContext'
import { WebsocketContext } from '~components/contexts/WebsocketContext'
import { THEMES } from '~ui/src/design-system/preview/themes'
import { buildAppTheme } from '~/utils/appTheme'
import { getThemeCss } from '~/utils/themeCss'
import { themeFocusRing, themeMedia } from '~/utils/themeTokens'
import { SingleProductCard } from '~ui/src/components/SingleProductCard'
import { productImageCss } from '~ui/src/components/SingleProductCard/styles'
import { coverOverlayAlways } from '~ui/src/components/BusinessBasicInformation/styles'
import { themeColor } from '~/utils/themeColors'
import { RenderProductsLayout } from '~ui/src/components/RenderProductsLayout'
import { ProductModal } from '~ui/src/components/ProductForm/ProductModal'
import { PRODUCT_NAME_ID } from '~ui/src/components/ProductForm/productModalSettings'
import { storePageTemplate } from '~ui/src/components/RenderProductsLayout/storePageTemplate'
import { useHeaderScroll } from '~ui/src/components/Header/scrollBehavior'

// A page with no origin (`setContent`) has no localStorage: the store header reads one key of it.
try {
  window.localStorage.getItem('x')
} catch (error) {
  const store = {}
  Object.defineProperty(window, 'localStorage', {
    value: { getItem: (key) => store[key] ?? null, setItem: (key, value) => { store[key] = String(value) }, removeItem: (key) => { delete store[key] } }
  })
}

const svg = (fill) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='640' height='480'><rect width='640' height='480' fill='${fill}'/></svg>`)}`

const NAMES = ['Burgers', 'Sides', 'Drinks']
const PER_CATEGORY = 8

// `manyCategories`: a menu whose bar has to scroll sideways at any width (the search must stay in view beside it)
const MANY = ['Burgers', 'Sides', 'Drinks', 'Desserts', 'Breakfast all day', 'Salads and bowls', 'Kids menu', 'Pizzas', 'Pastas', 'Sandwiches', 'Vegetarian specials', 'Wine and beer', 'Coffee and tea', 'Seasonal specials']
const productsOf = (names) => names.flatMap((name, c) => Array.from({ length: PER_CATEGORY }, (_, i) => ({
  id: c * 100 + i + 1,
  name: `${name.slice(0, -1)} ${i + 1}`,
  description: 'Made to order',
  price: 5 + i,
  images: svg('#c9904a'),
  category_id: c + 1,
  inventoried: false
})))
const products = productsOf(NAMES)

// What the store's menu has: `manyCategories`, `copies` (the first two burgers repeated under new ids in a «Featured items» category,
// as a store that copies its featured dishes does) or `bigMenu` (that many products in one category)
const catalogOf = ({ manyCategories, copies, bigMenu }) => {
  if (bigMenu) {
    return {
      categories: [{ id: 1, name: 'Big menu', rank: 1 }],
      products: Array.from({ length: bigMenu }, (_, i) => ({ id: i + 1, name: `Dish ${i + 1} ${i % 2 ? 'spicy' : 'mild'}`, description: 'Made to order', price: 5 + (i % 9), images: svg('#c9904a'), category_id: 1, inventoried: false }))
    }
  }
  const names = manyCategories ? MANY : NAMES
  const base = manyCategories ? productsOf(MANY) : products
  const categories = names.map((name, i) => ({ id: i + 1, name, rank: i + 1 }))
  if (!copies) return { categories, products: base }
  return {
    categories: [{ id: 99, name: 'Featured items', rank: 0 }, ...categories],
    products: [...base.slice(0, 2).map((product, i) => ({ ...product, id: 900 + i, category_id: 99 })), ...base]
  }
}

const businessOf = ({ cover, closed, manyCategories, copies, bigMenu }) => ({
  // (the store's address, its type and what the header reads)
  id: 1,
  name: 'Demo Grill',
  slug: 'demo-grill',
  logo: svg('#e8c27a'),
  header: cover ? svg('#7aa0c9') : null,
  open: !closed,
  timezone: 'UTC',
  schedule: [],
  address: '12 Market Street',
  delivery_price: 2,
  delivery_time: '00:30:00',
  reviews: { total: 4.5, reviews: [] },
  categories: catalogOf({ manyCategories, copies, bigMenu }).categories
})

// What the page forces on the theme: the template (a key the compiled theme does not know yet) and, on the app's
// header, its scroll behavior. A copy of the values, as the product window's `forceTheme`.
const forceTheme = (theme, { template, behavior, rtl, categoryPopover, categoryUnderline, showAdd, searchLayout, phoneSearchLayout }) => {
  const values = JSON.parse(JSON.stringify(theme.values))
  if (categoryUnderline) {
    values.components.category_tabs.base.border = null
    values.components.category_tabs.base.padding = 0
    values.components.category_tabs.scope = {}
    values.components.category_tabs.slots.tabs = { component: 'tabs', size: 'md', variant: 'underline' }
    values.components.tabs.sizes.md.height = 40
    values.components.tabs.variants.underline.border = null
    values.components.tabs.variants.underline.baseline = { width: 4, style: 'solid', color: '#112233' }
    theme = buildAppTheme(null, { version: 2, values })
  }
  values.components.store_page = { base: { template } }
  if (categoryPopover) values.visibility['business.categories.menu'] = true
  if (showAdd) values.visibility['product.add_button'] = true
  if (searchLayout) values.components.search_bar.base.layout = searchLayout
  if (phoneSearchLayout) values.platforms.mobile_web.components.search_bar.base.layout = phoneSearchLayout
  values.components.header.base = { ...values.components.header.base, scroll_behavior: behavior }
  return { ...theme, values, ...(rtl ? { rtl: true } : {}) }
}

const toast = [{}, { showToast: () => {}, hideToast: () => {} }]
const socket = { getId: () => null }
const utils = [{ optimizeImage: (url) => url, parseDate: (value) => String(value), parsePrice: (value) => `$${Number(value).toFixed(2)}`, parseDistance: (value) => `${value} mi`, is12Hours: true }]
const config = [{ configs: { preorder_status_enabled: { value: '1' } } }]
const session = [{ auth: true, loading: false, user: {}, token: 't' }, { login: () => {} }]
const noEvents = [{ emit: () => {}, on: () => {}, off: () => {} }]
const orderOf = (moment) => [{ loading: false, options: { type: 1, moment }, carts: {} }, { addProduct: async () => true, updateProduct: async () => true }]

// The app's header: a sticky bar of the theme's height with what the page reads from it.
const AppHeader = ({ behavior }) => {
  const theme = useTheme()
  const ref = useRef(null)
  useHeaderScroll(ref, behavior)
  const { height } = getThemeCss(theme, 'header').base
  return (
    <header
      ref={ref}
      data-app-header=''
      data-scroll-behavior={behavior}
      data-scroll-state='top'
      style={{ position: 'sticky', top: 0, zIndex: 10002, boxSizing: 'border-box', height, background: themeColor(theme, 'surface'), borderBottom: '1px solid currentColor' }}
    >
      Header
    </header>
  )
}

const Page = ({ settings }) => {
  const theme = useTheme()
  useLayoutEffect(() => { window.__theme = theme; window.__template = storePageTemplate(theme) })
  // `loading` draws the loading skeleton (the real page's `isLoading`); `window.finishLoading()` swaps it for the content
  const [loading, setLoading] = useState(settings.loading === true)
  useLayoutEffect(() => { window.finishLoading = () => flushSync(() => setLoading(false)) }, [])
  const loaded = useMemo(() => businessOf(settings), [settings.cover, settings.closed, settings.manyCategories, settings.copies, settings.bigMenu])
  const catalog = useMemo(() => catalogOf(settings).products, [settings.manyCategories, settings.copies, settings.bigMenu])
  const business = loading ? {} : loaded
  const shown = useMemo(() => settings.featured ? catalog.map((product, i) => ({ ...product, featured: i < 3 })) : catalog, [settings.featured, catalog])
  // `productWindow`: a click on a product opens the real window piece (ProductModal) over whatever is open, as the store does;
  // `quickAdd`: the «+» puts the product in the cart (the cart the page and the search screen show)
  const [opened, setOpened] = useState(null)
  const [lines, setLines] = useState([])
  const baseCart = useMemo(() => settings.cart ? { uuid: 'u1', business_id: 1, subtotal: 18, total: 18, taxes: [], fees: [], offers: [], products: [{ id: settings.cart, name: 'Cart item', price: 9, total: 18, quantity: 2, code: 'c1', options: [], ingredients: [], extras: [] }] } : {}, [settings.cart])
  const currentCart = useMemo(() => {
    if (!lines.length) return baseCart
    const all = [...(baseCart.products || []), ...lines]
    return { ...baseCart, products: all, total: all.reduce((sum, line) => sum + line.price * line.quantity, 0) }
  }, [baseCart, lines])
  return (
    <>
      <AppHeader behavior={settings.behavior} />
      {opened && (
        <ProductModal open onClose={() => setOpened(null)} dataDocSection='product-window'>
          <h2 id={PRODUCT_NAME_ID}>{opened.name}</h2>
          <button type='button' data-test-product-add onClick={() => { window.__added.push(opened.id); setLines((previous) => [...previous, { id: opened.id, name: opened.name, price: opened.price, quantity: 1 }]); setOpened(null) }}>Add to cart</button>
        </ProductModal>
      )}
      <main style={{ padding: '0 16px', maxWidth: 1280, margin: '0 auto' }}>
        <RenderProductsLayout
          business={business}
          businessState={{ business, loading }}
          categoryState={{ products: loading ? [] : shown, loading, pagination: { nextPageItems: 4 } }}
          categorySelected={null}
          isLoading={loading}
          isError={false}
          currentCart={currentCart}
          featuredProducts={!!settings.featured}
          onClickCategory={() => {}}
          onProductClick={(product) => { window.__clicked.push(product.id); if (settings.productWindow) setOpened(product) }}
          onProductAdd={(product) => {
            window.__added.push(product.id)
            if (settings.quickAdd) setLines((previous) => [...previous, { id: product.id, name: product.name, price: product.price, quantity: 1 }])
          }}
          onViewCart={() => { window.__cartOpened = (window.__cartOpened || 0) + 1 }}
          setIsPreOrder={() => { window.__preorder = true }}
          handler={{}}
          errors={null}
          errorQuantityProducts={false}
          handleChangeSearch={(term) => { window.__searched.push(term) }}
          handleChangeSortBy={() => {}}
          handleUpdateProducts={() => {}}
          setOpenBusinessInformation={() => {}}
          sortByOptions={[]}
          searchValue={settings.searchValue || ''}
        />
      </main>
      {/* what follows the page in the app (its footer): it is what moves when the content is not as tall as the skeleton */}
      {settings.loading !== undefined && <footer data-test-footer='' style={{ height: 160, background: 'currentColor', opacity: 0.1 }} />}
    </>
  )
}

window.__added = []
window.__searched = []
window.__cartOpened = 0
window.__clicked = []
window.__preorder = false

const Scene = ({ themeId, settings, children }) => {
  const base = THEMES.find((entry) => entry.id === themeId).theme
  const theme = useMemo(() => forceTheme(base, settings), [base, settings.template, settings.behavior, settings.rtl, settings.categoryPopover, settings.categoryUnderline, settings.showAdd, settings.searchLayout, settings.phoneSearchLayout])
  return (
    <ThemeProvider theme={theme}>
      <SessionContext.Provider value={session}>
        <ConfigContext.Provider value={config}>
          <UtilsContext.Provider value={utils}>
            <ToastContext.Provider value={toast}>
              <WebsocketContext.Provider value={socket}>
                <EventContext.Provider value={noEvents}>
                  <OrderContext.Provider value={orderOf(settings.moment ?? null)}>
                    {children ?? <Page settings={settings} />}
                  </OrderContext.Provider>
                </EventContext.Provider>
              </WebsocketContext.Provider>
            </ToastContext.Provider>
          </UtilsContext.Provider>
        </ConfigContext.Provider>
      </SessionContext.Provider>
    </ThemeProvider>
  )
}

window.mountStore = (themeId, { template = 'menu_index_no_cart', behavior = 'fixed', cover = true, closed = false, rtl = false, categoryPopover = false, categoryUnderline = false, cart = 0, featured = false, moment = null, loading, manyCategories = false, searchLayout, phoneSearchLayout, searchValue = '', copies = false, bigMenu = 0, productWindow = false, quickAdd = false } = {}) => {
  if (rtl) document.documentElement.setAttribute('dir', 'rtl')
  // the page's stylesheet the tabs bar writes its fixed-on-scroll rules in
  const style = document.createElement('style')
  style.id = 'styles'
  document.head.append(style)
  // the app header's own rule for a revealing header out of view (Header/styles.js)
  const header = document.createElement('style')
  header.textContent = '[data-app-header][data-scroll-state=hidden] { transform: translateY(-100%); }'
  document.head.append(header)
  const root = document.createElement('div')
  document.body.append(root)
  flushSync(() => createRoot(root).render(<Scene themeId={themeId} settings={{ template, behavior, cover, closed, rtl, categoryPopover, categoryUnderline, cart, featured, moment, loading, manyCategories, searchLayout, phoneSearchLayout, searchValue, copies, bigMenu, productWindow, quickAdd }} />))
}

// SingleProductCard outside the store page, each with the props its real caller passes (FavoriteList,
// PreviousProductsOrdered, OrderItAgain, the featured row of RenderProductsLayout, TaxInformation), each in a
// full-width block of its own (`data-variant`).
const CARD_VARIANTS = {
  favorite: { isFavorite: true, onProductClick: () => {} },
  fromOrders: { fromOrders: true, isProductId: true, minHeight: '120px', onProductClick: () => {} },
  previously: { isPreviously: true, onProductClick: () => {} },
  featured: { isFeatured: true, onProductClick: () => {} },
  // TaxInformation: isModal (a prop the card does not read) and no onProductClick
  tax: { isModal: true }
}
const Cards = () => {
  const theme = useTheme()
  useLayoutEffect(() => { window.__theme = theme })
  return (
    <main style={{ padding: '0 16px' }}>
      {Object.entries(CARD_VARIANTS).map(([variant, props]) => (
        <div key={variant} data-variant={variant} style={{ display: 'block', width: '100%' }}>
          <SingleProductCard product={{ ...products[0], businesses: [{ id: 1, slug: 'demo-grill' }] }} businessId={1} {...props} />
        </div>
      ))}
    </main>
  )
}
window.mountCards = (themeId, showAdd) => {
  const root = document.createElement('div')
  document.body.append(root)
  flushSync(() => createRoot(root).render(<Scene themeId={themeId} settings={{ template: 'classic', behavior: 'fixed', showAdd }}><Cards /></Scene>))
}

// A CSS value as the browser computes it for `property` (a probe element), to compare with what the page paints.
const computed = (property, value) => {
  const probe = document.createElement('div')
  probe.style.setProperty(property, value)
  document.body.append(probe)
  const result = window.getComputedStyle(probe).getPropertyValue(property)
  probe.remove()
  return result
}

window.expected = () => {
  const theme = window.__theme
  return {
    menuBarBackground: computed('background-color', getThemeCss(theme, 'category_tabs').base.background),
    closedColor: computed('color', themeColor(theme, 'text')),
    pageBackground: computed('background-color', themeColor(theme, 'background')),
    media: Object.fromEntries(['md', 'lg', '2xl', '3xl', '4xl', '5xl'].map((level) => [level, computed('height', themeMedia(theme, level))])),
    warning: computed('background-color', getThemeCss(theme, 'alert').variants.warning.background),
    success: computed('background-color', getThemeCss(theme, 'alert').variants.success.background),
    overlayAlways: coverOverlayAlways(theme),
    focusRing: (({ width, color }) => ({ width: computed('padding-top', width), color: computed('color', color) }))(themeFocusRing(theme)),
    imageRow: Object.fromEntries(Object.entries(productImageCss(theme)).map(([key, value]) => [key, computed('height', value)]))
  }
}
