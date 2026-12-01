import React from 'react'
import styled, { useTheme } from 'styled-components'
import Skeleton from 'react-loading-skeleton'
import 'react-loading-skeleton/dist/skeleton.css'

import { useWindowSize } from '~ui/hooks/useWindowSize'
import { Button } from '~ui/src/design-system/components/Button'
import { slotButtonOptions } from '~/utils/themeGroups'
import { CHECKOUT_COLUMNS_MIN } from './checkoutTheme'
import { CHECKOUT_TEMPLATE_SINGLE_PAGE, CHECKOUT_TEMPLATE_STEPS } from './checkoutTemplate'
import {
  Container,
  StepCard,
  StepCardBody,
  StepCardHeaderRow,
  StepNumberCircle,
  SummaryCard,
  WrapperLeftContainer,
  WrapperLeftContent,
  WrapperPlaceOrderButton,
  WrapperRightContainer
} from './styles'
import { PageBlock } from './singlePageStyles'
import { StepBlocks, StepScreen, StepsNav } from './stepsStyles'

/* The checkout while its cart is asked for (before the design can be drawn): the SAME structure as the design that is
   selected (components.checkout.base.template), with the pieces the design is drawn with: the two columns, the
   summary card with its button, and in the left column the title and the cards of `classic`, the blocks of `single_page`
   or the steps and the first question of `steps`. Once the cart is there the design draws itself and its sections wait
   for the store and the fields with their own placeholders. A control keeps the real one's box and only its content is a
   placeholder. Nothing in it can be focused. */
const Scope = styled(Container)`
  pointer-events: none;
  .react-loading-skeleton {
    line-height: inherit;
  }
`

const line = (key, width) => <div key={key}><Skeleton inline width={width} /></div>

const StepCardGhost = ({ number, lines = 2 }) => (
  <StepCard as='section' $current={number === 1}>
    <StepCardHeaderRow>
      <StepNumberCircle $state='current' aria-hidden='true'>{number}</StepNumberCircle>
      <h2><Skeleton inline width='8em' /></h2>
    </StepCardHeaderRow>
    <StepCardBody>{[...Array(lines).keys()].map((i) => line(i, i % 2 ? '60%' : '80%'))}</StepCardBody>
  </StepCard>
)

const ContextCardGhost = () => (
  <StepCard as='div'>
    <StepCardBody>{[0, 1].map((i) => line(i, i ? '40%' : '70%'))}</StepCardBody>
  </StepCard>
)

const ClassicLeft = () => (
  <WrapperLeftContent data-doc-section='checkout-details'>
    <h1 className='checkout-title'><Skeleton inline width='6em' /></h1>
    <ContextCardGhost />
    <StepCardGhost number={1} />
    <StepCardGhost number={2} lines={3} />
  </WrapperLeftContent>
)

const BlockGhost = ({ lines = 2 }) => (
  <PageBlock>
    <div className='block-head'><h2><Skeleton inline width='9em' /></h2></div>
    <div className='block-body'>{[...Array(lines).keys()].map((i) => line(i, i % 2 ? '60%' : '80%'))}</div>
  </PageBlock>
)

const SinglePageLeft = () => (
  <WrapperLeftContent data-doc-section='checkout-details'>
    <h1 className='checkout-title'><Skeleton inline width='6em' /></h1>
    <BlockGhost />
    <BlockGhost />
    <BlockGhost lines={3} />
  </WrapperLeftContent>
)

const StepsGhost = () => (
  <>
    <StepsNav $count={3}>
      <ol>
        {[0, 1, 2].map((i) => (
          <li key={i}>
            <div className='seg'><span className='seg-bar' /><span className='seg-label'><Skeleton inline width='4em' /></span></div>
          </li>
        ))}
      </ol>
    </StepsNav>
    <StepScreen>
      <header className='step-head'>
        <h1 className='step-title'><Skeleton inline width='70%' /></h1>
        <p className='step-sub'><Skeleton inline width='60%' /></p>
      </header>
      <StepBlocks><ContextCardGhost /></StepBlocks>
    </StepScreen>
  </>
)

const SummaryGhost = () => {
  const theme = useTheme()
  // the size of the real button (its slot's, never its shape)
  const { size } = slotButtonOptions(theme, 'checkout', 'place_order', { size: 'lg' })
  return (
    <WrapperRightContainer data-doc-section='checkout-review-and-submit'>
      <SummaryCard data-doc-section='checkout-summary'>
        {line('store', '50%')}
        {line('a', '90%')}
        {line('b', '90%')}
        {line('c', '80%')}
        {line('d', '80%')}
        {line('e', '90%')}
        <WrapperPlaceOrderButton>
          <div>
            <Button type='button' tabIndex={-1} cta fullWidth size={size} color='secondary'>
              <span style={{ display: 'block', width: '8em' }}><Skeleton /></span>
            </Button>
          </div>
        </WrapperPlaceOrderButton>
      </SummaryCard>
    </WrapperRightContainer>
  )
}

/** The checkout while its cart loads, in the design `template` (`classic`, `single_page` or `steps`). */
export const CheckoutSkeleton = ({ template }) => {
  const { width } = useWindowSize()
  const steps = template === CHECKOUT_TEMPLATE_STEPS
  return (
    <Scope data-doc-section='checkout' data-skeleton='' aria-busy='true'>
      {steps
        ? <WrapperLeftContainer data-doc-section='checkout-details'><StepsGhost /></WrapperLeftContainer>
        : <WrapperLeftContainer>{template === CHECKOUT_TEMPLATE_SINGLE_PAGE ? <SinglePageLeft /> : <ClassicLeft />}</WrapperLeftContainer>}
      {/* `steps` has the summary beside the question only when there is room; on a phone it is in the review */}
      {(!steps || width >= CHECKOUT_COLUMNS_MIN) && <SummaryGhost />}
    </Scope>
  )
}
