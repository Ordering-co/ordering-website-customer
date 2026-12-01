import React from 'react'
import { createRoot } from 'react-dom/client'
import { BusinessStickyHeader } from '~ui/src/components/BusinessStickyHeader'
import { Button } from '~ui/src/design-system/components/Button'
import { OrderContextChip } from '~ui/src/components/Header/OrderContextChip'
import { Header, HeaderStoreSlot, InnerHeader, LeftHeader, LeftSide, Menu, RightHeader } from '~ui/src/components/Header/styles'
import { HEADER_STORE_SLOT_ATTRIBUTE } from '~ui/src/components/Header/behindHeader'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { buildAppTheme } from '~/utils/appTheme'
import { THEMES } from '~ui/src/design-system/preview/themes'

const name = 'Synthetic Market Kitchen'

window.mountStickyStore = (themeId) => {
  const { theme } = THEMES.find(({ id }) => id === themeId)
  const values = structuredClone(theme.values)
  values.components.header.base.scroll_behavior = 'fixed'
  createRoot(document.body.appendChild(document.createElement('main'))).render(
    <ThemeProvider theme={buildAppTheme(null, { version: 2, values })}>
      <Header data-app-header='' data-scroll-behavior='fixed'>
        <InnerHeader>
          <LeftSide>
            <LeftHeader id='left-side'>
              <Button shape='icon' aria-label='Menu' />
              <HeaderStoreSlot {...{ [HEADER_STORE_SLOT_ATTRIBUTE]: '' }} />
              <OrderContextChip icon='clockOutline' label='ASAP' />
            </LeftHeader>
            {window.innerWidth >= 769 && <Menu id='center-side' className='left-header'><Button>Pickup</Button></Menu>}
          </LeftSide>
          <RightHeader id='right-side'>
            <Button shape='icon' aria-label='Cart' />
            <Button shape='icon' aria-label='Language' />
          </RightHeader>
        </InnerHeader>
      </Header>
      <h1 id='business_name'>{name}</h1>
      <BusinessStickyHeader name={name} onBack={() => {}} />
      <div style={{ minHeight: '150dvh' }} />
    </ThemeProvider>
  )
}
