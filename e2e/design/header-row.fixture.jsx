import React from 'react'
import { createRoot } from 'react-dom/client'
import { Button } from '~ui/src/design-system/components/Button'
import { HeaderCartButton } from '~ui/src/components/HeaderOption/HeaderCartButton'
import { Header, InnerHeader, LeftHeader, LeftSide, LogoHeader, LogoHeaderName, Menu, RightHeader, LanguageSelectorWrapper } from '~ui/src/components/Header/styles'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { buildAppTheme } from '~/utils/appTheme'
import { pageGutter } from '~/utils/themeTokens'
import { THEMES } from '~ui/src/design-system/preview/themes'

// implementation notes / the app header's row as Header/index.js composes it (the menu button, the brand, the
// cart with its count and, optionally, a language select), over the real styled parts and the real cart button.
window.mountHeaderRow = ({ themeId = 'defaults', count = 3, language = false, safeTop = 0 } = {}) => {
  const { theme } = THEMES.find(({ id }) => id === themeId)
  document.body.style.margin = '0'
  const appTheme = buildAppTheme(null, { version: 2, values: structuredClone(theme.values) })
  // the language select, as Header/index.js places it narrow: before the cart, which is the row's last control
  const languageSelect = language ? <LanguageSelectorWrapper><Button aria-label='Language' data-test='language'>EN</Button></LanguageSelectorWrapper> : null
  createRoot(document.body.appendChild(document.createElement('main'))).render(
    <ThemeProvider theme={appTheme}>
      <Header data-app-header='' data-scroll-behavior='fixed'>
        <InnerHeader>
          <LeftSide>
            <LeftHeader id='left-side'>
              {/* the menu's own side space (SidebarMenu's container): the page's gutter */}
              <div style={{ paddingLeft: `${pageGutter(appTheme)}px` }}><Button shape='icon' aria-label='Menu' data-test='menu' /></div>
              <LogoHeader><LogoHeaderName>Cha Sha</LogoHeaderName></LogoHeader>
            </LeftHeader>
          </LeftSide>
          <RightHeader id='right-side'>
            <Menu>
              {languageSelect}
              <HeaderCartButton data-doc-control='cart-open' count={count || null} />
            </Menu>
          </RightHeader>
        </InnerHeader>
      </Header>
      <div style={{ minHeight: '150dvh' }} data-safe-top={safeTop} />
    </ThemeProvider>
  )
}
