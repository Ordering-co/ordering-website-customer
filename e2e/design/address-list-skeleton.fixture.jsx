// The page of address-list-skeleton.spec.js: the app's real ThemeProvider around the real saved addresses page (its two
// designs, components.address_list.base.template: `classic` and `map_list`) with the real AddressList controller of
// ordering-components. No server: the spec answers the list of addresses (GET /users/7/addresses) through the browser
// context's route and holds it back until it wants the content. Only what is outside the page is stood in for: the
// contexts it reads (session, config, order, event, utils, site, toast, customer, websocket, language) and the router.
//
// The spec drives it through `window`:
//  - `mountAddresses(themeId, { template, rtl, map })` draws the page. `template` is the value of
//    `components.address_list.base.template` forced on a copy of the theme's values; `map` gives the site a Google Maps
//    key (`configs.google_maps_api_key`), which `map_list` answers with the map beside the list.
//  - `window.__theme` is the theme the page really reads.
import React, { useLayoutEffect, useMemo } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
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
import { AddressList } from '~/pages/AddressList'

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

const svg = (fill) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'><rect width='200' height='200' fill='${fill}'/></svg>`)}`

const USER = {
  id: 7,
  name: 'Ana',
  lastname: 'Pérez',
  email: 'ana.perez@example.test',
  cellphone: '4155552671',
  country_phone_code: '1',
  photo: svg('#c9904a'),
  addresses: [{ id: 21, address: '350 5th Ave, New York, NY 10118' }, { id: 22, address: '30 Rockefeller Plaza, New York, NY 10112' }]
}

// the API's validation fields of a project that asks the name, the email and the phone (the birthday is optional and off)
const FIELD = (code, required) => ({ id: code, code, name: code, validate: 'checkout', enabled: true, required, rank: 1 })
const FIELDS = { checkout: { name: FIELD('name', true), lastname: FIELD('lastname', true), email: FIELD('email', true), cellphone: FIELD('cellphone', false) }, address: {}, card: {} }

const forceTheme = (theme, { template, rtl }) => {
  const values = JSON.parse(JSON.stringify(theme.values))
  values.components.address_list.base.template = template
  return { ...theme, values, ...(rtl ? { rtl: true } : {}) }
}

const language = [{ language: { code: 'en' }, dictionary: {} }, (key, fallback) => fallback || key]
const toast = [{}, { showToast: () => {}, hideToast: () => {} }]
const socket = { getId: () => null, on: () => {}, off: () => {}, join: () => {}, leave: () => {}, emit: () => {} }
const site = [{ site: {} }, async () => {}]
const customer = [{}, { setUserCustomer: () => {}, deleteUserCustomer: () => {} }]
const utils = [new Proxy({ parsePrice: (value) => `$${Number(value).toFixed(2)}`, optimizeImage: (url) => url }, { get: (target, key) => (key in target ? target[key] : (value) => String(value)) })]
// The functions of a context the page may call that this page does not care about answer and do nothing
const quiet = (known) => new Proxy(known, { get: (target, key) => (typeof key === 'string' && !(key in target) ? async () => ({}) : target[key]) })
const order = [{ loading: false, options: { type: 1, address: { id: 21, address: '350 5th Ave, New York, NY 10118', location: { lat: 40.7484, lng: -73.9857 } } }, carts: {} }, quiet({})]
const configOf = (map) => [{ configs: { order_types_allowed: { value: '1|2' }, default_country_code: { value: 'US' }, ...(map ? { google_maps_api_key: { value: 'fixture-key' } } : {}) } }]

const Page = () => {
  const theme = useTheme()
  useLayoutEffect(() => { window.__theme = theme })
  return <main style={{ minHeight: 0 }}><AddressList /></main>
}

const Scene = ({ themeId, settings }) => {
  const base = THEMES.find((entry) => entry.id === themeId).theme
  const theme = useMemo(() => forceTheme(base, settings), [base, settings.template, settings.rtl])
  const ordering = useMemo(() => new Ordering({ url: 'https://api.fixture.test', version: 'v400', project: 'fixture', language: 'en', appId: 'fixture', appInternalName: 'website' }), [])
  const api = useMemo(() => [ordering, { setLanguage: () => {} }], [ordering])
  const session = useMemo(() => [{ auth: true, loading: false, user: USER, token: 'fixture-token' }, quiet({ login: async () => {}, refreshUserInfo: async () => {}, changeUser: () => {} })], [])
  const events = useMemo(() => [{ emit: () => {}, on: () => {}, off: () => {} }], [])
  const config = useMemo(() => configOf(settings.map), [settings.map])
  const validation = useMemo(() => [{ loading: false, fields: FIELDS }, { loadOriginalValidationFields: async () => {} }], [])
  return (
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={['/profile']}>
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
                            <ValidationFieldsContext.Provider value={validation}>
                              <OrderContext.Provider value={order}>
                                <Page />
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
      </MemoryRouter>
    </ThemeProvider>
  )
}

window.mountAddresses = (themeId, { template = 'classic', rtl = false, map = false } = {}) => {
  if (rtl) document.documentElement.setAttribute('dir', 'rtl')
  const root = document.createElement('div')
  document.body.append(root)
  flushSync(() => createRoot(root).render(<Scene themeId={themeId} settings={{ template, rtl, map }} />))
}
