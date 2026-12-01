// The page of home-designs.spec.js: the app's real ThemeProvider around the real HomePage (the home's three designs,
// components.home_hero.base.template: `hero` the refined banner, the schema's default, `nearby` the stores in view, and `explore`
// the types to explore by craving) with the real controllers of ordering-components (BusinessList,
// BusinessTypeFilter, OrderList, AddressList, AddressForm, OrderTypeControl) and the real Ordering SDK. There is no
// server: the spec answers every request of the page through the browser context's route (the stores, their types,
// the last order, the saved addresses, the page's own content), so the page asks the network exactly what it asks in
// the app and nothing leaves the machine. Only what is outside the page is stood in for: the contexts it reads
// (session, config, order, event, utils, site, toast, customer, websocket, language) and the router.
//
// The spec drives it through `window`:
//  - `mountHome(themeId, options)` draws the home. `options`:
//      template   the value of `components.home_hero.base.template` forced on a copy of the theme's values (`nearby` unless
//                 given: the stand-in says its design, it does not lean on the schema's default)
//      type       the order type (1 delivery, the default, 2 pickup)
//      address    the order's exact address (`{ id, address, location: { lat, lng } }`), or null for none
//      geo        what the Worker read from Cloudflare (`window.__GEO__`: `{ city, latitude, longitude }`), or null
//      auth       the visitor has a session (a customer named Ana); without it the visitor is a guest
//      ownHtml    the store's own HTML of the home (`site.home_html`), '' for none
//      ownTitle   the optional heading over it (`site.home_title`)
//      language   `en` (default) or any code of i18n/translations.json (`ar` for the right to left pass)
//      rtl        right to left (the theme's `rtl` and the document's `dir`)
//      grow       every text 40 % longer (the translation that is longer than its English)
//      search     the page's query string (`?lat=&lng=`)
//      siteName, siteDescription   the site's own name and description (`site.name`, `site.description`), none by default
//                 (the strip of the sparse `nearby` home reads them)
//      landing    draws the marketing page's hero (`MarketplaceHero`: the design's address field with "See stores") instead of the home
//  - `window.__theme` is the theme the page really reads; `window.expected()` is what the helpers say for it, as the
//    browser computes it (a probe element), so the spec compares with the theme and never with a literal.
//  - `window.__calls` is every action the page asked of the order (`changeType`, `changeAddress`, `reorder`),
//    `window.__events` every event emitted (`go_to_page`, the store a row opens) and `window.__history` every
//    navigation of the router (`push`, `replace`).
import React, { useLayoutEffect, useMemo, useState } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { MemoryRouter, useHistory } from 'react-router-dom'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { useTheme } from 'styled-components'
import { Ordering } from '~components/sdk/lib/index'
import { ApiContext } from '~components/contexts/ApiContext'
import { ConfigContext } from '~components/contexts/ConfigContext'
import { CustomerContext } from '~components/contexts/CustomerContext'
import { EventContext } from '~components/contexts/EventContext'
import { LanguageContext } from '~components/contexts/LanguageContext'
import { OrderContext } from '~components/contexts/OrderContext'
import { SessionContext } from '~components/contexts/SessionContext'
import { SiteContext } from '~components/contexts/SiteContext'
import { ToastContext } from '~components/contexts/ToastContext'
import { UtilsContext } from '~components/contexts/UtilsContext'
import { ValidationFieldsContext } from '~components/contexts/ValidationsFieldsContext'
import { WebsocketContext } from '~components/contexts/WebsocketContext'
import { THEMES } from '~ui/src/design-system/preview/themes'
import { getThemeCss } from '~/utils/themeCss'
import { themeColor } from '~/utils/themeColors'
import { themeFocusRing, themeMedia, themePart, themeText } from '~/utils/themeTokens'
import { HomePage } from '~/pages/Home'
import { MarketplaceHero } from '~/pages/Landing/sections/MarketplaceHero'
import TRANSLATIONS from '../../i18n/translations.json'

// A page with no origin (`setContent`) has no localStorage nor sessionStorage: the page reads keys of both (the lazy
// chunks' retry, the header, the consent).
for (const name of ['localStorage', 'sessionStorage']) {
  try {
    window[name].getItem('x')
  } catch (error) {
    const store = {}
    Object.defineProperty(window, name, {
      value: { getItem: (key) => store[key] ?? null, setItem: (key, value) => { store[key] = String(value) }, removeItem: (key) => { delete store[key] }, clear: () => {} }
    })
  }
}

window.__calls = []
window.__events = []
window.__history = []

const svg = (fill) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='1600' height='900'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='${fill}'/><stop offset='1' stop-color='#2b2118'/></linearGradient></defs><rect width='1600' height='900' fill='url(#g)'/></svg>`)}`

// What the page forces on the theme: the design, the store's own HTML and heading, the hero's photo and the direction.
const forceTheme = (theme, { template, ownHtml, ownTitle, rtl, siteName, siteDescription }) => {
  const values = JSON.parse(JSON.stringify(theme.values))
  values.components.home_hero.base.template = template
  values.site.home_html = ownHtml || ''
  values.site.home_title = ownTitle || ''
  if (siteName) values.site.name = siteName
  if (siteDescription) values.site.description = siteDescription
  values.images.home_hero = svg('#c9904a')
  values.images.home_hero_mobile = svg('#c9904a')
  return { ...theme, values, ...(rtl ? { rtl: true } : {}) }
}

// The words of a text, 40 % more of them (its own words, at its end, so what the page puts in `_NAME_` stays whole)
const grown = (text) => {
  // (the words of the text that are not the page's own tokens, `_COUNT_`: those stay where they are)
  const words = String(text).split(' ').filter((word) => !word.includes('_'))
  if (!words.length) return text
  const extra = Math.max(1, Math.ceil(String(text).length * 0.4))
  let more = ''
  for (let i = 0; more.length < extra; i += 1) more += ` ${words[i % words.length]}`
  return `${text}${more}`
}

const languageOf = (code, grow) => {
  const t = (key, fallback) => {
    const text = (code !== 'en' && TRANSLATIONS[key]?.[code]) || fallback || key
    return grow ? grown(text) : text
  }
  return [{ language: { code }, dictionary: {} }, t]
}

const toast = [{}, { showToast: () => {}, hideToast: () => {} }]
// (no connection: `socket` is empty, what subscribes to it finds methods that do nothing)
const socket = { getId: () => null, on: () => {}, off: () => {}, join: () => {}, leave: () => {}, emit: () => {} }
const site = [{ site: {} }, async () => {}]
const customer = [{}, { setUserCustomer: () => {}, deleteUserCustomer: () => {} }]
const validationFields = [{ loading: false, fields: {} }]
const utils = [new Proxy({
  parsePrice: (value) => `$${Number(value).toFixed(2)}`,
  optimizeImage: (url) => url,
  parseDistance: (value) => `${value} mi`,
  is12Hours: true
}, { get: (target, key) => (key in target ? target[key] : (value) => String(value)) })]

// The functions of a context the page may call that this page does not care about answer and do nothing
const quiet = (known) => new Proxy(known, { get: (target, key) => (typeof key === 'string' && !(key in target) ? async () => ({}) : target[key]) })

const CONFIGS = {
  order_types_allowed: { value: '1|2' },
  // the address sheet's search: Mapbox's (what the app uses when the project has no Google key)
  google_maps_api_key: { value: 'fixture-key' },
  use_alternative_to_google_maps: { value: '1' },
  map_box_token: { value: 'fixture-token' },
  location_default_latitude: { value: '40.7580' },
  location_default_longitude: { value: '-73.9855' }
}

// The order of the visit: its type and its address, kept as a customer would change them (the order type control and
// the address sheet ask `changeType` and `changeAddress`), so a pickup tap changes what the page draws and asks for.
const OrderStand = ({ settings, children }) => {
  const [options, setOptions] = useState(() => ({
    type: settings.type,
    address: settings.address || undefined,
    address_id: settings.address?.id,
    // (the real order context names the customer once there is a session: BusinessList waits for it)
    user_id: settings.auth ? 7 : undefined,
    moment: null
  }))
  const value = useMemo(() => [
    { loading: false, options, carts: {} },
    quiet({
      changeType: async (type) => {
        window.__calls.push({ name: 'changeType', arg: type })
        setOptions((current) => ({ ...current, type }))
      },
      // (the saved address is chosen by its id, as the AddressList controller does; `window.__addresses` are the ones saved)
      changeAddress: async (chosen) => {
        const address = typeof chosen === 'object' ? chosen : window.__addresses?.find((saved) => saved.id === chosen)
        window.__calls.push({ name: 'changeAddress', arg: address || chosen })
        setOptions((current) => ({ ...current, address, address_id: address?.id }))
      },
      reorder: async (orderId) => {
        window.__calls.push({ name: 'reorder', arg: orderId })
        return { result: { uuid: 'cart-1' } }
      },
      clearCart: async () => {}
    })
  ], [options])
  return <OrderContext.Provider value={value}>{children}</OrderContext.Provider>
}

// The router's history, recorded
const Spy = ({ children }) => {
  const history = useHistory()
  useLayoutEffect(() => {
    window.__routerHistory = history
    return history.listen((location, action) => window.__history.push({ action, path: `${location.pathname}${location.search}`, state: location.state }))
  }, [history])
  return children
}

const Page = ({ props, landing }) => {
  const theme = useTheme()
  useLayoutEffect(() => { window.__theme = theme })
  return (
    <main style={{ minHeight: '100vh' }}>
      {landing ? <MarketplaceHero /> : <HomePage {...props} />}
    </main>
  )
}

const Scene = ({ themeId, settings }) => {
  const base = THEMES.find((entry) => entry.id === themeId).theme
  const theme = useMemo(() => forceTheme(base, settings), [base, settings.template, settings.ownHtml, settings.ownTitle, settings.rtl, settings.siteName, settings.siteDescription])
  const ordering = useMemo(() => new Ordering({ url: 'https://api.fixture.test', version: 'v400', project: 'fixture', language: settings.language, appId: 'fixture', appInternalName: 'website' }), [settings.language])
  const api = useMemo(() => [ordering, { setLanguage: () => {} }], [ordering])
  const user = { id: 7, name: 'Ana', lastname: 'Pérez', email: 'ana.perez@example.test' }
  const session = useMemo(() => [
    settings.auth ? { auth: true, loading: false, user, token: 'fixture-token' } : { auth: false, loading: false, user: null, token: null },
    quiet({ login: async () => {}, refreshUserInfo: async () => {} })
  ], [settings.auth])
  const events = useMemo(() => [{ emit: (name, data) => window.__events.push({ name, data }), on: () => {}, off: () => {} }], [])
  const config = useMemo(() => [{ configs: CONFIGS }], [])
  const language = useMemo(() => languageOf(settings.language, settings.grow), [settings.language, settings.grow])
  return (
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={[`/${settings.search || ''}`]}>
        <Spy>
          <ApiContext.Provider value={api}>
            <SessionContext.Provider value={session}>
              <ConfigContext.Provider value={config}>
                <LanguageContext.Provider value={language}>
                  <UtilsContext.Provider value={utils}>
                    <ToastContext.Provider value={toast}>
                      <WebsocketContext.Provider value={socket}>
                        <EventContext.Provider value={events}>
                          <SiteContext.Provider value={site}>
                            <CustomerContext.Provider value={customer}>
                              <ValidationFieldsContext.Provider value={validationFields}>
                                <OrderStand settings={settings}>
                                  <Page props={{ notificationState: {} }} landing={settings.landing} />
                                </OrderStand>
                              </ValidationFieldsContext.Provider>
                            </CustomerContext.Provider>
                          </SiteContext.Provider>
                        </EventContext.Provider>
                      </WebsocketContext.Provider>
                    </ToastContext.Provider>
                  </UtilsContext.Provider>
                </LanguageContext.Provider>
              </ConfigContext.Provider>
            </SessionContext.Provider>
          </ApiContext.Provider>
        </Spy>
      </MemoryRouter>
    </ThemeProvider>
  )
}

window.mountHome = (themeId, {
  template = 'nearby', type = 1, address = null, geo = null, auth = false, ownHtml = '', ownTitle = '', language = 'en', rtl = false, grow = false, search = '', siteName = '', siteDescription = '', landing = false
} = {}) => {
  if (rtl) document.documentElement.setAttribute('dir', 'rtl')
  if (language !== 'en') document.documentElement.setAttribute('lang', language)
  window.__GEO__ = geo || undefined
  const root = document.createElement('div')
  document.body.append(root)
  flushSync(() => createRoot(root).render(<Scene themeId={themeId} settings={{ template, type, address, auth, ownHtml, ownTitle, language, rtl, grow, search, siteName, siteDescription, landing }} />))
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

// The declarations of a text style (`font-size: 16px;\n...`) as a map of what the browser computes for each
const textOf = (theme, style) => {
  const probe = document.createElement('div')
  probe.style.cssText = themeText(theme, style)
  document.body.append(probe)
  const computedStyle = window.getComputedStyle(probe)
  const result = { size: computedStyle.fontSize, line: computedStyle.lineHeight, family: computedStyle.fontFamily }
  probe.remove()
  return result
}

window.expected = () => {
  const theme = window.__theme
  return {
    text: computed('color', themeColor(theme, 'text')),
    background: computed('background-color', themeColor(theme, 'background')),
    body: textOf(theme, 'body'),
    h2: textOf(theme, 'h2'),
    media: Object.fromEntries(['3xs', 'xs', '4xl'].map((level) => [level, computed('height', themeMedia(theme, level))])),
    focusRing: (({ width, color }) => ({ width: computed('padding-top', width), color: computed('color', color) }))(themeFocusRing(theme)),
    gutter: theme.values.tokens.layout.page_gutter,
    // the banner's title color (the strip of the sparse nearby home reads it) as the browser computes it
    heroTitleColor: computed('color', (themePart(theme, 'home_hero', { color: 'base.title_color' }).match(/color:\s*([^;]+);/) || [])[1]),
    primary: computed('background-color', themeColor(theme, 'primary')),
    onPrimary: computed('color', themeColor(theme, 'on_primary')),
    css: Object.keys(getThemeCss(theme, 'media').base).length
  }
}
