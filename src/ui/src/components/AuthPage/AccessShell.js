import React from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { BrandRow, Lead, LogoTile, Main, Order, Page, Panel, Strip, TopBar, Wrap } from './styles'

const Logo = ({ context, small }) => (
  <LogoTile $small={small} aria-hidden='true'>
    {context.logo ? <img src={context.logo} data-logo-plate={context.logoPlate || undefined} alt='' width='96' height='96' /> : <Icon name='store' />}
  </LogoTile>
)

const Backdrop = ({ context }) => context.cover
  ? (
    <>
      <img className='bg' src={context.cover} alt='' decoding='async' />
      <span className='veil' aria-hidden='true' />
    </>
    )
  : null

const OrderSummary = ({ cart }) => {
  const [, t] = useLanguage()
  return (
    <Order aria-label={t('ACCESS_YOUR_ORDER', 'Your order')}>
      <p className='ttl'>{t('ACCESS_YOUR_ORDER', 'Your order')}</p>
      <ul>
        {cart.items.map((item) => (
          <li key={item.id}>
            {item.image && <span className='ph'><img src={item.image} alt='' width='56' height='56' decoding='async' /></span>}
            <span className='nm'>{item.quantity} × {item.name}</span>
            <span className='pr'>{item.price}</span>
          </li>
        ))}
      </ul>
      <div className='tot'><span>{t('TOTAL', 'Total')}</span><span>{cart.total}</span></div>
    </Order>
  )
}

/**
 * The frame of the access page: the step on the left (a column with a back action), and the store and the order the
 * customer comes from beside it on a wide screen (a strip over the step on a phone). Nothing here is a step.
 */
export const AccessShell = ({ context, backLabel, onBack, children }) => {
  const [, t] = useLanguage()
  const photo = !!context.cover
  const lead = context.cart
    ? t('ACCESS_LEAD_ORDER', 'Sign in to finish your order.')
    : t('ACCESS_LEAD_ORDER_AGAIN', 'Order again in one tap and keep your addresses.')
  const subtitle = context.cart
    ? `${context.cart.count} × ${context.cart.total}`
    : t('ACCESS_STRIP_SUB', 'Order again in one tap')
  return (
    <Page data-doc-section='access-page'>
      <Main>
        <Wrap>
          <TopBar>
            <Button type='button' appearance='ghost' color='neutral' size='sm' onClick={onBack} data-access-back>
              <Icon name='arrowLeft' className='flip' />
              <span>{backLabel}</span>
            </Button>
          </TopBar>
          <Strip $photo={photo} data-access-strip>
            <Backdrop context={context} />
            <Logo context={context} small />
            <div className='tx'>
              <p className='nm'>{context.name}</p>
              <p className='sub'>{subtitle}</p>
            </div>
          </Strip>
          {children}
        </Wrap>
      </Main>
      <Panel $photo={photo} data-access-panel>
        <Backdrop context={context} />
        <BrandRow>
          <Logo context={context} />
          <p className='nm'>{context.name}</p>
        </BrandRow>
        <Lead>{lead}</Lead>
        {context.cart && <OrderSummary cart={context.cart} />}
      </Panel>
    </Page>
  )
}
