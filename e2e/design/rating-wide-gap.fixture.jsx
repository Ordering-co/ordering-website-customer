import React from 'react'
import { createRoot } from 'react-dom/client'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { buildAppTheme } from '~/utils/appTheme'
import { THEME_ENVELOPES } from '~ui/src/design-system/preview/themes'
import { SatisfactionSurvey } from '~ui/src/components/OrderDetails/layouts/Tracking/SatisfactionSurvey'

// The real survey (the consumer of the stars to vote) with a theme that sets the widest gap the schema allows
// (components.rating.base.gap, up to 96 px; 48 here) and 24 px stars, on a phone.
window.mountSurvey = ({ themeId = 'defaults', rtl = false, gap = 48, star = 24 }) => {
  const envelope = structuredClone(THEME_ENVELOPES[themeId])
  const sizes = Object.fromEntries(['sm', 'md', 'lg'].map((name) => [name, { icon_size: star }]))
  envelope.values.components = { ...envelope.values.components, rating: { ...envelope.values.components?.rating, base: { ...envelope.values.components?.rating?.base, gap }, sizes } }
  const theme = { ...buildAppTheme(null, envelope), rtl }
  document.documentElement.setAttribute('dir', rtl ? 'rtl' : 'ltr')
  const root = document.body.appendChild(document.createElement('div'))
  createRoot(root).render(<ThemeProvider theme={theme}><SatisfactionSurvey order={{ id: 1, business_id: 5 }} hashKey='abc' /></ThemeProvider>)
}
