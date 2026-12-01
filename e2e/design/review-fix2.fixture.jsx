import React from 'react'
import { createRoot } from 'react-dom/client'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { BulletMark, Metadata } from '~ui/src/components/BusinessListingSearch/styles'
import { Dot } from '~ui/src/design-system/components/Dot'
import { buildAppTheme } from '~/utils/appTheme'
import { THEME_ENVELOPES } from '~ui/src/design-system/preview/themes'

// implementation notes review fixes (B2 and B3) in a real Chromium: the cascade is what jsdom cannot say.
window.mountReview = ({ themeId, rtl = false, noBorders = false, zeroThin = false }) => {
  const envelope = structuredClone(THEME_ENVELOPES[themeId])
  if (noBorders) envelope.values.tokens = { ...envelope.values.tokens, border_style: { ...envelope.values.tokens?.border_style, width: 'none' } }
  if (zeroThin) envelope.values.tokens = { ...envelope.values.tokens, border: { ...envelope.values.tokens?.border, thin: 0 } }
  const theme = { ...buildAppTheme(null, envelope), rtl }
  if (rtl) document.documentElement.setAttribute('dir', 'rtl')
  const root = document.body.appendChild(document.createElement('main'))
  const bullet = (text) => <p className='bullet'><BulletMark><Dot size='xs' /></BulletMark>{text}</p>
  createRoot(root).render(
    <ThemeProvider theme={theme}>
      {/* pickup: no fee, the time is the first detail */}
      <Metadata data-testid='pickup'>{bullet('25 min')}{bullet('1 km')}</Metadata>
      {/* delivery: the fee first, then the time */}
      <Metadata data-testid='delivery'><p><span data-testid='fee'>Delivery fee</span>$2</p>{bullet('25 min')}</Metadata>
      <div data-testid='ring-box' style={{ padding: 8 }}><Dot outline size='md' color='primary' data-testid='ring' /></div>
    </ThemeProvider>
  )
}
