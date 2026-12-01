// the real SidebarMenu (its panel, its backdrop, its inert page), mounted without the app.
import React from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { SidebarMenu } from '~ui/src/components/SidebarMenu'
import { primeEnabledLanguages } from '~ui/src/hooks/useEnabledLanguages'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { THEMES } from '~ui/src/design-system/preview/themes'
import { SessionContext } from '~components/contexts/SessionContext'
import { ConfigContext } from '~components/contexts/ConfigContext'
import { EventContext } from '~components/contexts/EventContext'
import { SiteContext } from '~components/contexts/SiteContext'

const noop = () => {}

window.mountSidebar = (themeId) => {
  primeEnabledLanguages([])
  const theme = THEMES.find(({ id }) => id === themeId).theme
  createRoot(document.body.appendChild(document.createElement('main'))).render(
    <ThemeProvider theme={theme}>
      <MemoryRouter>
        <SessionContext.Provider value={[{ user: null, auth: false }, { login: noop }]}>
          <ConfigContext.Provider value={[{ configs: {} }, {}]}>
            <EventContext.Provider value={[{ on: noop, off: noop, emit: noop }]}>
              <SiteContext.Provider value={[{ site: {} }, {}]}>
                <button type='button' id='before'>Previous</button>
                <SidebarMenu auth={false} />
                <button type='button' id='after'>Next</button>
              </SiteContext.Provider>
            </EventContext.Provider>
          </ConfigContext.Provider>
        </SessionContext.Provider>
      </MemoryRouter>
    </ThemeProvider>
  )
}
