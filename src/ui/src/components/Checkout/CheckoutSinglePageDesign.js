import React from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Icon as BaseIcon } from '~ui/src/design-system/components/Icon'
import { BOTTOM_NAV_DOCKED } from '~ui/src/components/NavigationBar/styles'
import { Container, WrapperLeftContainer, WrapperLeftContent, WrapperRightContainer, SummaryCard, WrapperPlaceOrderButton, CheckoutBottomRoom, MobileWrapperPlaceOrderButton } from './styles'
import { PageBlock } from './singlePageStyles'
import { CHECKOUT_BLOCKS, missingInBlock } from './checkoutView'

// One block of the sheet: its heading (with its state, "Done" or "Missing", when it has one) and what it holds. A
// block with nothing to show is not drawn.
const Block = ({ block, title, state, actions, children, t }) => {
  const nodes = React.Children.toArray(children).filter(Boolean)
  if (!nodes.length) return null
  return (
    <PageBlock data-doc-section={`checkout-block-${block}`} aria-labelledby={title ? `checkout-block-${block}-title` : undefined}>
      {title && (
        <div className='block-head'>
          <h2 id={`checkout-block-${block}-title`}>{title}</h2>
          {state === 'ok' && <span className='block-state' data-state='ok'><BaseIcon name='check' aria-hidden='true' />{t('CHECKOUT_BLOCK_DONE', 'Done')}</span>}
          {state === 'missing' && <span className='block-state' data-state='missing'><BaseIcon name='warning' aria-hidden='true' />{t('CHECKOUT_BLOCK_MISSING', 'Missing')}</span>}
          {actions}
        </div>
      )}
      <div className='block-body'>{nodes}</div>
    </PageBlock>
  )
}

/**
 * `single_page` (One page): when, who the order is for and how to pay are blocks of one sheet, edited where they
 * are; the place order button with its amount is always in view (the summary card beside the sheet, the fixed bar on
 * a phone). It only composes `view` (checkoutView.js): the logic is CheckoutUI's, and the button saves the guest's
 * details before it places the order.
 */
export const CheckoutSinglePageDesign = ({ view }) => {
  const [, t] = useLanguage()
  const { data, parts, refs } = view
  const missing = (block) => missingInBlock(data.missing, block)

  const when = parts.contextCard()
  const customer = parts.customerForm()
  const extras = parts.customerExtras()
  const askedFor = parts.willAskFor({ always: true })
  const payment = parts.payment({ plain: true })
  const tips = parts.driverTips()

  return (
    <Container data-doc-section='checkout' data-checkout-design='single_page'>
      {parts.dockedContext()}
      <WrapperLeftContainer>
        <WrapperLeftContent data-doc-section='checkout-details'>
          {parts.header()}
          {parts.pendingNotice()}
          <h1 className='checkout-title'>{t('CHECKOUT', 'Checkout')}</h1>
          <Block block='when' title={t('CHECKOUT_WHEN_AND_WHERE', 'When and where')} state={missing(CHECKOUT_BLOCKS.WHEN).length ? 'missing' : 'ok'} t={t}>
            {when}
          </Block>
          <Block
            block='details'
            title={t('CHECKOUT_ORDER_FOR', 'Who the order is for')}
            state={data.customer.detailsDone && data.progress.fieldsReady ? 'ok' : undefined}
            actions={customer ? parts.customerActions() : null}
            t={t}
          >
            {customer}
            {askedFor}
            {extras}
          </Block>
          <Block block='payment' t={t}>{payment}</Block>
          <Block block='tip' t={t}>{tips}</Block>
        </WrapperLeftContent>
      </WrapperLeftContainer>
      <WrapperRightContainer data-doc-section='checkout-review-and-submit'>
        <SummaryCard data-doc-section='checkout-summary' aria-label={t('SUMMARY', 'Summary')}>
          {parts.storeRow()}
          {parts.orderSummary()}
          {parts.totals()}
          {parts.rewards()}
          {parts.warnings()}
          {!data.bottomBar.show && !data.cartLoading && data.cart && !data.cartPending && (
            <WrapperPlaceOrderButton>
              <div>
                {parts.placeOrderError()}
                {parts.placeOrderButton({ slot: 'place_order', size: 'lg' })}
                {parts.slowNotice()}
                {parts.missingList()}
              </div>
            </WrapperPlaceOrderButton>
          )}
        </SummaryCard>
      </WrapperRightContainer>
      {data.bottomBar.room > 0 && <CheckoutBottomRoom $room={data.bottomBar.room} />}
      {data.bottomBar.show && (
        <MobileWrapperPlaceOrderButton className={BOTTOM_NAV_DOCKED} ref={refs.placeOrderBar}>
          {parts.missingList()}
          {parts.placeOrderError()}
          {parts.placeOrderButton({ slot: 'place_order_mobile', size: 'md' })}
          {parts.slowNotice()}
        </MobileWrapperPlaceOrderButton>
      )}
      {parts.modals()}
    </Container>
  )
}
