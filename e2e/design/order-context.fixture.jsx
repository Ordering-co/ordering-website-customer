import React from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { THEMES } from '~ui/src/design-system/preview/themes'
import { BusinessContext } from '~components/contexts/BusinessContext'
import { ConfigContext } from '~components/contexts/ConfigContext'
import { EventContext } from '~components/contexts/EventContext'
import { OrderContext } from '~components/contexts/OrderContext'
import { SessionContext } from '~components/contexts/SessionContext'
import { SiteContext } from '~components/contexts/SiteContext'
import { UtilsContext } from '~components/contexts/UtilsContext'
import { OrderContextUI } from '~ui/src/components/OrderContextUI'

// A page with no origin (`setContent`) has no localStorage: the bar reads one key of it.
try {
  window.localStorage.getItem('x')
} catch (error) {
  const store = {}
  Object.defineProperty(window, 'localStorage', {
    value: { getItem: (key) => store[key] ?? null, setItem: (key, value) => { store[key] = String(value) }, removeItem: (key) => { delete store[key] } }
  })
}

// implementation notes B1: the order context bar docked under the checkout's header (the real OrderContextUI, with its
// order types, moment and address), where it sits between 576 and 768px. Only what is outside it is stood in for.
const noop = async () => {}
window.mountOrderContext = ({ themeId = 'defaults', rtl = false, types = '1|2', address = true, moment = true, label = '', orderType = 1 }) => {
  const theme = { ...THEMES.find(({ id }) => id === themeId).theme, rtl }
  if (rtl) document.documentElement.setAttribute('dir', 'rtl')
  const order = { loading: false, options: { type: orderType, moment: null, address: address ? { address: label || 'Where do we delivery?', location: { lat: 1, lng: 1 } } : {} }, carts: {} }
  const config = { configs: { order_types_allowed: { value: types }, preorder_status_enabled: { value: moment ? '1' : '0' } } }
  const utils = { parseDate: String, timeFormat: 'HH:mm', preorderDateFormat: 'YYYY-MM-DD' }
  const root = document.body.appendChild(document.createElement('div'))
  createRoot(root).render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={['/checkout']}>
        <SessionContext.Provider value={[{ auth: true, user: { id: 1 } }, {}]}>
          <BusinessContext.Provider value={[{ business: {} }, {}]}>
            <SiteContext.Provider value={[{ site: {} }, {}]}>
              <UtilsContext.Provider value={[utils]}>
                <EventContext.Provider value={[{ emit () {}, on () {}, off () {} }]}>
                  <ConfigContext.Provider value={[config]}>
                    <OrderContext.Provider value={[order, { changeType: noop }]}>
                      <div style={{ width: '100%' }}><OrderContextUI isDocked /></div>
                    </OrderContext.Provider>
                  </ConfigContext.Provider>
                </EventContext.Provider>
              </UtilsContext.Provider>
            </SiteContext.Provider>
          </BusinessContext.Provider>
        </SessionContext.Provider>
      </MemoryRouter>
    </ThemeProvider>
  )
}
