// The page of store-selector-skeleton.spec.js: the app's real ThemeProvider around the real StoreSelector (the franchise's
// four designs, components.store_selector.base.layout) with the real controllers of ordering-components for the pieces it
// draws (the order type control) and the real read of the franchise's stores. There is no server: the spec answers every
// request through the browser context's route, so the page asks the network exactly what it asks in the app. Only what is
// outside the page is stood in for: the contexts it reads (session, config, order, event, utils, site, toast, language)
// and the router.
//
// The spec drives it through `window`:
//  - `mountSelector(themeId, options)` draws the selector. `options`: `layout` (the value forced on a copy of the theme's
//    values), `type` (the order type, 2 pickup by default: it needs no address), `rtl`.
//  - `window.__events` is every event emitted (`go_to_page`) and `window.__history` every navigation of the router.
import React, { useLayoutEffect, useMemo } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { MemoryRouter, useHistory } from 'react-router-dom'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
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
import { StoreSelector } from '~ui/src/components/StoreSelector'

// A page with no origin (`setContent`) has no localStorage nor sessionStorage: the page reads keys of both.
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

window.__events = []
window.__history = []

// What the page forces on the theme: the franchise, the design and the direction.
const forceTheme = (theme, { layout, rtl }) => {
  const values = JSON.parse(JSON.stringify(theme.values))
  values.site = { ...values.site, mode: 'franchise', franchise_id: 7, name: 'Fixture Pizza' }
  values.components.store_selector.base.layout = layout
  return { ...theme, values, ...(rtl ? { rtl: true } : {}) }
}

const toast = [{}, { showToast: () => {}, hideToast: () => {} }]
const socket = { getId: () => null, on: () => {}, off: () => {}, join: () => {}, leave: () => {}, emit: () => {} }
const site = [{ site: { business_url_template: '/store/:business_slug' } }, async () => {}]
const customer = [{}, { setUserCustomer: () => {}, deleteUserCustomer: () => {} }]
const validationFields = [{ loading: false, fields: {} }]
const language = [{ language: { code: 'en' }, dictionary: {} }, (key, fallback) => fallback || key]
const utils = [new Proxy({
  parsePrice: (value) => `$${Number(value).toFixed(2)}`,
  optimizeImage: (url) => url,
  parseDistance: (value) => `${Number(value).toFixed(1)} mi`,
  is12Hours: true
}, { get: (target, key) => (key in target ? target[key] : (value) => String(value)) })]

// The functions of a context the page may call that this page does not care about answer and do nothing
const quiet = (known) => new Proxy(known, { get: (target, key) => (typeof key === 'string' && !(key in target) ? async () => ({}) : target[key]) })

const CONFIGS = {
  order_types_allowed: { value: '1|2' },
  // the map: Google's static map (the spec answers it with a picture)
  google_maps_api_key: { value: 'fixture-key' },
  location_default_latitude: { value: '40.7580' },
  location_default_longitude: { value: '-73.9855' }
}

const Spy = ({ children }) => {
  const history = useHistory()
  useLayoutEffect(() => history.listen((location, action) => window.__history.push({ action, path: `${location.pathname}${location.search}` })), [history])
  return children
}

const Scene = ({ themeId, settings }) => {
  const base = THEMES.find((entry) => entry.id === themeId).theme
  const theme = useMemo(() => forceTheme(base, settings), [base, settings.layout, settings.rtl])
  const ordering = useMemo(() => new Ordering({ url: 'https://api.fixture.test', version: 'v400', project: 'fixture', language: 'en', appId: 'fixture', appInternalName: 'website' }), [])
  const api = useMemo(() => [ordering, { setLanguage: () => {} }], [ordering])
  const session = useMemo(() => [{ auth: false, loading: false, user: null, token: null }, quiet({ login: async () => {}, refreshUserInfo: async () => {} })], [])
  const events = useMemo(() => [{ emit: (name, data) => window.__events.push({ name, data }), on: () => {}, off: () => {} }], [])
  const config = useMemo(() => [{ configs: CONFIGS }], [])
  const order = useMemo(() => [{ loading: false, options: { type: settings.type, moment: null }, carts: {} }, quiet({ changeType: async () => {} })], [settings.type])
  return (
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={['/']}>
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
                                <OrderContext.Provider value={order}>
                                  <main style={{ minHeight: '100vh' }}>
                                    <StoreSelector />
                                  </main>
                                </OrderContext.Provider>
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

window.mountSelector = (themeId, { layout = 'cards', type = 2, rtl = false, geo = { latitude: 40.75, longitude: -73.98 } } = {}) => {
  if (rtl) document.documentElement.setAttribute('dir', 'rtl')
  // what the Worker read from Cloudflare: the point the stores are measured from
  window.__GEO__ = geo || undefined
  const root = document.createElement('div')
  document.body.append(root)
  flushSync(() => createRoot(root).render(<Scene themeId={themeId} settings={{ layout, type, rtl }} />))
}
