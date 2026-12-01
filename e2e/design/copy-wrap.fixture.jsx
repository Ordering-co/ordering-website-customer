import React from 'react'
import { createRoot } from 'react-dom/client'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { buildAppTheme } from '~/utils/appTheme'
import { THEME_ENVELOPES } from '~ui/src/design-system/preview/themes'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { HeroAddressLabel, WrapInput } from '~ui/src/components/HomeHero/styles'
import { Container, Content, ButtonWrapper } from '~ui/src/components/SingleOrderCard/styles'
import { BusinessInformation } from '~ui/src/components/OrdersOption/styles'

// implementation notes, B3: the real styled pieces of the home hero's destination field and of a past order's card (the same
// markup as HomeHero/index.js and SingleOrderCard/index.js), with the texts a language gives them.
const Scene = ({ themeId, kind, texts }) => {
  const theme = buildAppTheme(null, structuredClone(THEME_ENVELOPES[themeId]))
  return (
    <ThemeProvider theme={theme}>
      <div style={{ padding: '0 16px' }}>
        {kind === 'hero' && (
          <WrapInput $withIcon data-testid='field'>
            <Icon name='mapMarker' />
            <HeroAddressLabel data-testid='label'>{texts.help}</HeroAddressLabel>
          </WrapInput>
        )}
        {kind === 'order' && (
          <Container pastOrders>
            <Content>
              <BusinessInformation activeOrders>
                <h3>Synthetic Kitchen</h3>
                <div className='orders-detail'>
                  <p name='order_number' className='order-number' data-testid='facts'>
                    <span className='order-fact' data-testid='number'>{texts.number}</span>
                    {' • '}
                    <span className='order-fact' data-testid='date'>{texts.date}</span>
                  </p>
                </div>
              </BusinessInformation>
              <div className='buttons-wrapper' data-testid='actions'>
                <ButtonWrapper>
                  <Button shape='text' color='secondary'>{texts.review}</Button>
                  <Button shape='text' color='secondary'>{texts.reorder}</Button>
                </ButtonWrapper>
              </div>
            </Content>
          </Container>
        )}
      </div>
    </ThemeProvider>
  )
}

window.mountCopy = (options) => {
  const root = document.body.appendChild(document.createElement('div'))
  createRoot(root).render(<Scene {...options} />)
}
