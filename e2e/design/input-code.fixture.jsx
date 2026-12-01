import React from 'react'
import { createRoot } from 'react-dom/client'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { THEMES } from '~ui/src/design-system/preview/themes'
import { InputCode } from '~ui/src/design-system/components/InputCode'
import { ComponentScope } from '~ui/src/styles/ComponentScope'
import { AUTH_FORM } from '~/utils/authForm'
import { Container } from '~ui/src/components/UserVerification/styles'
import { Column, CodeBlock } from '~ui/src/components/UserVerification/layouts/classicStyles'

// implementation notes M5: the verification code in the page that holds it (the classic /verify's own Container, Column and
// CodeBlock around the real InputCode), at the narrowest width.
window.mountCode = ({ themeId, rtl = false, length = 6 }) => {
  const theme = { ...THEMES.find(({ id }) => id === themeId).theme, rtl }
  if (rtl) document.documentElement.setAttribute('dir', 'rtl')
  const root = document.body.appendChild(document.createElement('div'))
  createRoot(root).render(
    <ThemeProvider theme={theme}>
      <Container>
        <ComponentScope group={AUTH_FORM}>
          <Column>
            <CodeBlock><div><InputCode length={length} autoFocus /></div></CodeBlock>
          </Column>
        </ComponentScope>
      </Container>
    </ThemeProvider>
  )
}
