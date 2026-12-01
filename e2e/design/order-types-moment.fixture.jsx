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

// implementation notes / the real OrderContextUI (so the real AddressOrderType and its moment control) with the
// site's own settings: `order_types_allowed` and `preorder_status_enabled`. Under 1024px the bar is docked under the
// header (`surface: 'docked'`); from 1024px the header's row has those controls and the docked bar renders nothing,
// so there the same bar is the one the header chip opens (`surface: 'sheet'`: every control the theme shows). Only
// what is outside the bar is stood in for.
const noop = async () => {}
window.mountOrderTypesMoment = ({ themeId = 'defaults', types = '1|2', moment = false, orderType = 1, surface = 'docked' }) => {
  const theme = { ...THEMES.find(({ id }) => id === themeId).theme }
  const order = { loading: false, options: { type: orderType, moment: null, address: {} }, carts: {} }
  // `moment` is the setting `preorder_status_enabled`: '1' on, '0' off
  const config = { configs: { order_types_allowed: { value: types }, preorder_status_enabled: { value: moment ? '1' : '0' } } }
  const utils = { parseDate: String, timeFormat: 'HH:mm', preorderDateFormat: 'YYYY-MM-DD' }
  const root = document.body.appendChild(document.createElement('div'))
  root.id = 'bar-root'
  const barProps = surface === 'sheet' ? { isSheet: true } : { isDocked: true }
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
                      <div style={{ width: '100%' }}><OrderContextUI {...barProps} /></div>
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
