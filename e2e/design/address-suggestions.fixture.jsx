import React from 'react'
import { createRoot } from 'react-dom/client'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { AddressMapBoxList } from '~ui/src/components/AddressForm/AddressMapBoxList'
import { buildAppTheme } from '~/utils/appTheme'
import { THEME_ENVELOPES } from '~ui/src/design-system/preview/themes'

// The real list of Mapbox suggestions under a field, with a short address and a long one.
const suggests = [
  { mapbox_id: 'a', full_address: '1 Main St' },
  { mapbox_id: 'b', full_address: '1234 Boulevard of the Mountains and the Rivers, Springfield, Greater Region, Country' },
  { mapbox_id: 'c', full_address: 'Pier 9' }
]
const noop = () => {}

window.mountSuggestions = ({ themeId = 'defaults', rtl = false }) => {
  const theme = { ...buildAppTheme(null, structuredClone(THEME_ENVELOPES[themeId])), rtl }
  document.documentElement.setAttribute('dir', rtl ? 'rtl' : 'ltr')
  const root = document.body.appendChild(document.createElement('main'))
  root.style.cssText = 'position: relative; height: 40px; margin: 16px'
  createRoot(root).render(
    <ThemeProvider theme={theme}>
      <AddressMapBoxList mapBoxSuggests={suggests} retrieveSuggestResult={noop} handleChangeAddress={noop} handleChangeInput={noop} setAddressValue={noop} onBlurInput={noop} />
    </ThemeProvider>
  )
}
