// The page of the store-list spec: the app's real ThemeProvider around the real OriginalBusinessesListing (the store
// list's three designs, components.business_listing_page.base.layout: `list`, `grid`, `showcase`) and its real controller
// of ordering-components (BusinessList), which asks the API for the stores with `fetch`. Only what is outside the page is
// stood in: the contexts it reads (order, session, config, utils, event, toast, language, websocket and the API's root)
// and the app's header (a sticky bar of the theme's height that publishes `--header-height`, as the real one does). The
// API itself is answered by the spec (business-listing.api.js) from the browser context: the page runs the same
// requests it makes in production.
//
// The spec drives it through `window`:
//  - `mountListing(themeId, options)` draws the page. `options`:
//      layout        the value of `components.business_listing_page.base.layout` forced on a copy of the theme's values
//                    (`list` unless given, `grid`, `showcase`; `none` leaves the key out, any other string is passed as it is)
//      orderType     1 delivery (default), 2 pickup
//      closedStores  `components.business_listing_page.base.closed_stores`: `last` (default) or `mixed`
//      filters       `components.business_listing_page.base.filters`: `inline` (default) or `sheet`
//      searchLayout  `components.search_bar.base.layout` forced on a copy of the theme's values (what a search field opens on
//                    computers: `grouped` unless given, so the specs of the full screen keep their screen at every width; `list`,
//                    `dropdown`, or `default` for the schema's own default, the dropdown); `phoneSearchLayout` is the phone's own
//                    (`platforms.mobile_web`: `grouped` unless given, `list`, `default`, or `dropdown`, which the theme refuses)
//      rtl           right to left
//      long          the texts 40% longer (every word of what `t` says is lengthened, and the root font is 140%)
//      advanced      the project's `advanced_business_search_enabled`
//      categories    the page's section of store types (`categories`) is visible (default) or hidden by the theme. The designs
//                    draw its types as chips of their own (they ask `/business_types`); the page's own `BusinessTypes` shows
//                    only where the design has no chips (a list too short for controls)
//  - `window.__theme` is the theme the page really reads; `window.__layout` the design the page paints with it.
//  - `window.__events` is every event the page emitted (`go_to_page` of an open store, a redirect to the search page).
import React, { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { useTheme } from 'styled-components'
import { ApiContext } from '~components/contexts/ApiContext'
import { ConfigContext } from '~components/contexts/ConfigContext'
import { EventContext } from '~components/contexts/EventContext'
import { LanguageContext } from '~components/contexts/LanguageContext'
import { OrderContext } from '~components/contexts/OrderContext'
import { SessionContext } from '~components/contexts/SessionContext'
import { ToastContext } from '~components/contexts/ToastContext'
import { UtilsContext } from '~components/contexts/UtilsContext'
import { WebsocketContext } from '~components/contexts/WebsocketContext'
import { THEMES } from '~ui/src/design-system/preview/themes'
import { getThemeCss } from '~/utils/themeCss'
import { themeColor } from '~/utils/themeColors'
import { businessListingLayout } from '~ui/src/components/BusinessesListing/layouts/OriginalBusinessesListing/listingLayout'
import { OriginalBusinessesListing } from '~ui/src/components/BusinessesListing/layouts/OriginalBusinessesListing'

window.__events = []

const ROOT = 'https://app.fixture.test/api'
const ADDRESS = { address: 'Times Square, New York', location: { lat: 40.758, lng: -73.9855 } }

// The sections of the page that are not the list (their own pieces have their own specs and ask for the API for
// things this stand-in does not have). The types (`categories`) are the list's own: the designs' chips.
const SECTIONS = ['order_progress', 'custom_order_banner', 'categories', 'promo_banners', 'highest_rated', 'featured']

const forceTheme = (theme, { layout, closedStores, filters, rtl, categories, searchLayout, phoneSearchLayout }) => {
  const values = JSON.parse(JSON.stringify(theme.values))
  const page = values.components.business_listing_page.base
  if (layout === 'none') delete page.layout
  else page.layout = layout
  // `default` leaves the schema's own default (dropdown on computers, grouped on a phone)
  if (searchLayout !== 'default') values.components.search_bar.base.layout = searchLayout
  if (phoneSearchLayout !== 'default') values.platforms.mobile_web.components.search_bar.base.layout = phoneSearchLayout
  page.closed_stores = closedStores
  page.filters = filters
  values.pages = { ...values.pages, business_listing: { sections: SECTIONS.map((key) => ({ key, visible: key === 'categories' && !!categories })) } }
  return { ...theme, values, ...(rtl ? { rtl: true } : {}) }
}

// The app's `t` with a fallback: the key's text is the code's own English. `long` lengthens every word (not the
// `_value_` placeholders) by 40%, the way a longer language does.
const lengthen = (text) => String(text).replace(/[^\s_]{3,}/g, (word) => word + word.slice(-Math.ceil(word.length * 0.4)))
const languageOf = (long) => [{ language: { code: 'en' }, dictionary: {} }, (key, fallback) => (long ? lengthen(fallback || key) : (fallback || key))]

const utils = [{
  optimizeImage: (url) => url,
  parseDate: (value) => String(value),
  parsePrice: (value) => `$${Number(value).toFixed(2)}`,
  parseNumber: (value) => Number(value).toFixed(2),
  parseDistance: (value) => `${value} mi`,
  timeFormat: 'HH:mm:ss',
  is12Hours: false,
  getMaxPreorderDays: () => 7
}]
const toast = [{}, { showToast: () => {}, hideToast: () => {} }]
const socket = { getId: () => null, on: () => {}, off: () => {}, join: () => {}, leave: () => {}, emit: () => {} }
const ordering = { project: 'fixture', root: ROOT, appId: 'fixture', appInternalName: 'website', setAccessToken: () => ordering }
const api = [ordering, { setLanguage: () => {} }]
// a visitor that is not signed in (no token: nothing the page does is a write, a click on a store records no tracking event)
const session = [{ auth: false, loading: false, user: null, token: null }, { login: async () => {}, refreshUserInfo: () => {} }]
const configOf = (advanced) => [{
  configs: {
    filter_search_options: { value: 'price_range|brands|max_delivery_fee|max_delivery_time|max_distance|business_categories' },
    order_types_allowed: { value: '1|2' },
    preorder_status_enabled: { value: '1' },
    ...(advanced ? { advanced_business_search_enabled: { value: '1' } } : {})
  },
  loading: false
}]

// The order: its type and address, which the list asks the stores for. `changeType` is the real one's effect.
const OrderProvider = ({ initialType, children }) => {
  const [options, setOptions] = useState({ type: initialType, moment: null, city_id: null, address: ADDRESS })
  const value = useMemo(() => [
    { loading: false, options, carts: {} },
    {
      changeType: async (type) => { setOptions((previous) => ({ ...previous, type })) },
      changeCityFilter: (cityId) => { setOptions((previous) => ({ ...previous, city_id: cityId })) },
      refreshOrderOptions: () => {}
    }
  ], [options])
  return <OrderContext.Provider value={value}>{children}</OrderContext.Provider>
}

// The app's header: a sticky bar of the theme's height, over the page, that publishes its height
const AppHeader = () => {
  const theme = useTheme()
  const ref = useRef(null)
  const { height } = getThemeCss(theme, 'header').base
  useLayoutEffect(() => { document.documentElement.style.setProperty('--header-height', `${ref.current.getBoundingClientRect().height}px`) })
  return (
    <header
      ref={ref}
      data-app-header=''
      style={{ position: 'sticky', top: 0, zIndex: 10002, boxSizing: 'border-box', height, background: themeColor(theme, 'surface'), borderBottom: '1px solid currentColor' }}
    >
      Header
    </header>
  )
}

// The props the store-list page gives the listing (src/pages/BusinessesList): the same ones, with the events in `window.__events`
const Page = () => {
  const theme = useTheme()
  useLayoutEffect(() => { window.__theme = theme; window.__layout = businessListingLayout(theme) })
  const businessUrlTemplate = '/store/:business_slug'
  return (
    <>
      <AppHeader />
      <main>
        <OriginalBusinessesListing
          isSearchByName
          isSearchByDescription
          avoidRefreshUserInfo
          businessUrlTemplate={businessUrlTemplate}
          currentPageParam={0}
          propsToFetch={['id', 'name', 'description', 'header', 'logo', 'types', 'location', 'address', 'ribbon', 'timezone', 'schedule', 'open', 'delivery_price', 'distance', 'delivery_time', 'pickup_time', 'reviews', 'featured', 'offers', 'slug', 'city', 'city_id', 'configs', 'today', 'enabled', 'disabled_reason']}
          onBusinessClick={(business) => window.__events.push({ name: 'go_to_page', data: { page: 'business', params: { business_slug: business.slug } } })}
          onRedirectPage={(data) => window.__events.push({ name: 'go_to_page', data })}
        />
      </main>
    </>
  )
}

const Scene = ({ themeId, settings }) => {
  const base = THEMES.find((entry) => entry.id === themeId).theme
  const theme = useMemo(() => forceTheme(base, settings), [base, settings.layout, settings.closedStores, settings.filters, settings.rtl, settings.categories, settings.searchLayout, settings.phoneSearchLayout])
  const language = useMemo(() => languageOf(settings.long), [settings.long])
  const config = useMemo(() => configOf(settings.advanced), [settings.advanced])
  const events = useMemo(() => [{ emit: (name, data) => window.__events.push({ name, data }), on: () => {}, off: () => {} }], [])
  return (
    <ThemeProvider theme={theme}>
      <MemoryRouter>
        <ApiContext.Provider value={api}>
          <SessionContext.Provider value={session}>
            <ConfigContext.Provider value={config}>
              <LanguageContext.Provider value={language}>
                <UtilsContext.Provider value={utils}>
                  <ToastContext.Provider value={toast}>
                    <WebsocketContext.Provider value={socket}>
                      <EventContext.Provider value={events}>
                        <OrderProvider initialType={settings.orderType}>
                          <Page />
                        </OrderProvider>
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

window.mountListing = (themeId, { layout = 'list', orderType = 1, closedStores = 'last', filters = 'inline', rtl = false, long = false, advanced = false, categories = true, searchLayout = 'grouped', phoneSearchLayout = 'grouped' } = {}) => {
  if (rtl) document.documentElement.setAttribute('dir', 'rtl')
  if (long) document.documentElement.style.fontSize = '140%'
  const root = document.createElement('div')
  document.body.append(root)
  flushSync(() => createRoot(root).render(<Scene themeId={themeId} settings={{ layout, orderType, closedStores, filters, rtl, long, advanced, categories, searchLayout, phoneSearchLayout }} />))
}
