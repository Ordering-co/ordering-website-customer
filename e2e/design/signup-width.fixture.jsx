import React from 'react'
import { createRoot } from 'react-dom/client'
import { ConfigContext } from '~components/contexts/ConfigContext'
import { ValidationFieldsContext } from '~components/contexts/ValidationsFieldsContext'
import { SignUpForm } from '~ui/src/components/SignUpForm'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { THEMES } from '~ui/src/design-system/preview/themes'

window.mountSignup = (themeId) => {
  const { theme } = THEMES.find(({ id }) => id === themeId)
  createRoot(document.body.appendChild(document.createElement('main'))).render(
    <ThemeProvider theme={theme}>
      <ConfigContext.Provider value={[{ configs: {} }]}>
        <ValidationFieldsContext.Provider value={[{ fields: { checkout: { email: { id: 1, code: 'email', enabled: true } } } }]}>
          <SignUpForm useChekoutFileds />
        </ValidationFieldsContext.Provider>
      </ConfigContext.Provider>
    </ThemeProvider>
  )
}
