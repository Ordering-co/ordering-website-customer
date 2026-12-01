import React, { useEffect, useRef, useState } from 'react'
import { labelFromApi } from '~ui/utils/labelFromApi'
import { useTheme } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon as BaseIcon } from '~ui/src/design-system/components/Icon'
import { ChevronIcon } from '~ui/src/styles/Chevron'
import { BOTTOM_NAV_DOCKED } from '~ui/src/components/NavigationBar/styles'
import { slotButtonOptions } from '~/utils/themeGroups'
import { scrollBehavior } from '~/utils/themeMotion'
import { orderPayment } from '../OrderDetails/customerInfo'
import { CHECKOUT_BLOCKS, missingInBlock } from './checkoutView'
import { CHECKOUT_COLUMNS_MIN } from './checkoutTheme'
import {
  CheckoutBottomRoom,
  Container,
  MissingItemsHint,
  MobileWrapperPlaceOrderButton,
  SummaryCard,
  WrapperLeftContainer,
  WrapperRightContainer
} from './styles'
import {
  ArrowLabel,
  DetailsActions,
  ReviewList,
  ReviewOrder,
  StepActions,
  StepActionsWide,
  StepBlocks,
  StepScreen,
  StepsNav,
  TotalReadout
} from './stepsStyles'

// `steps` (implementation notes, design C): one question per screen (When, Who is it for, How are you paying) and a review
// with Change on every line. It only composes `view` (checkoutView.js): the controller, the guest form, the
// payment and the place order guards stay in CheckoutUI. The main button at the end is `parts.placeOrderButton`;
// this design never calls the API.

const WHEN = 'when'
const DETAILS = 'details'
const PAY = 'pay'
const REVIEW = 'review'

const { WHEN: B_WHEN, DETAILS: B_DETAILS, SPOT: B_SPOT, PAYMENT: B_PAYMENT, TIP: B_TIP, TOTALS: B_TOTALS } = CHECKOUT_BLOCKS

// What each question stands in the way with (the blocks of `view.data.missing`); the review has none of its own
const BLOCKS_OF = {
  [WHEN]: [B_WHEN],
  [DETAILS]: [B_DETAILS, B_SPOT],
  [PAY]: [B_PAYMENT, B_TIP, B_TOTALS],
  [REVIEW]: []
}

const stepOfBlock = (block) => Object.keys(BLOCKS_OF).find((key) => BLOCKS_OF[key].includes(block)) ?? DETAILS

const capitalize = (text) => (text ? text.charAt(0).toUpperCase() + text.slice(1) : '')

export const CheckoutStepsDesign = ({ view }) => (
  // the kiosk has no questions to ask: its name field and its flow are the classic's
  view.data.order.isKiosk ? view.renderClassic() : <StepsCheckout view={view} />
)

const StepsCheckout = ({ view }) => {
  const { data, parts, actions, refs } = view
  const { customer, progress, missing } = data
  const [, t] = useLanguage()
  const theme = useTheme()

  // the questions this order has: the time is only one when the context card (where and when) is on the page
  const hasWhen = !!parts.contextCard()
  const keys = [...(hasWhen ? [WHEN] : []), DETAILS, PAY, REVIEW]

  // a failed payment returns to the payment question, where its notice and the methods are
  const [step, setStep] = useState(() => (data.cart?.status === 4 && data.customer.detailsDone ? PAY : null))
  const current = keys.includes(step) ? step : keys[0]
  const index = keys.indexOf(current)
  const isReview = current === REVIEW
  // the review's Change took the customer back to one question: its Next goes straight back to the review
  const [fromReview, setFromReview] = useState(false)
  // the customer pressed the way on and something stood in the way: say what
  const [tried, setTried] = useState(false)
  // the details were sent from the button (the form validates and saves them): go on when they are saved
  const [awaitSave, setAwaitSave] = useState(false)

  const titles = useRef({})
  const navRef = useRef(null)
  const moved = useRef(null)
  const wide = data.width >= CHECKOUT_COLUMNS_MIN
  const bar = !!data.bottomBar.show

  const gapsOf = (key) => BLOCKS_OF[key].flatMap((block) => missingInBlock(missing, block))

  const go = (key, { review = false, selector = null } = {}) => {
    moved.current = { selector }
    setAwaitSave(false)
    setTried(false)
    setFromReview(review)
    setStep(key)
  }

  // the title of the question takes the focus when the question changes (and the page goes back to its top)
  useEffect(() => {
    const pending = moved.current
    if (!pending) return
    moved.current = null
    titles.current[current]?.focus?.({ preventScroll: true })
    const nav = navRef.current
    if (nav && nav.getBoundingClientRect().top < 0) nav.scrollIntoView?.({ block: 'start', behavior: scrollBehavior(theme) })
    if (pending.selector) window.setTimeout(() => actions.focusAndScrollTo(pending.selector), 0)
  }, [current])

  const advance = () => go(fromReview ? REVIEW : keys[index + 1], { review: false })

  // what stands in the way of the question in view, or false (and on its way to the first gap)
  const blocked = () => {
    const gaps = gapsOf(current)
    if (!gaps.length) return false
    setTried(true)
    actions.goToMissing(gaps[0])
    return true
  }

  const nextFromDetails = () => {
    // payment waits for the details (paymentLocked): the same click as "Continue to payment" of the two steps design
    // saves a guest's form (its own validation runs) or opens a signed-in customer's. While they are not done that
    // click never places the order
    if (progress.paymentLocked) {
      setTried(true)
      setAwaitSave(true)
      actions.placeOrder()
      return
    }
    // details typed over saved ones: save them before leaving
    if (customer.formDirty && actions.submitGuestForm(true)) {
      setTried(true)
      setAwaitSave(true)
      return
    }
    if (!blocked()) advance()
  }

  const onNext = () => {
    if (current === DETAILS) return nextFromDetails()
    if (!blocked()) advance()
  }

  // the details went through the form: the next question once they are saved
  const afterSave = useRef(null)
  afterSave.current = () => {
    if (!awaitSave || current !== DETAILS) return
    if (!customer.detailsDone || progress.paymentLocked || customer.saving || customer.formDirty || data.submit.saving) return
    setAwaitSave(false)
    if (!blocked()) advance()
  }
  useEffect(() => { afterSave.current() }, [awaitSave, current, customer.detailsDone, customer.saving, customer.formDirty, progress.paymentLocked, data.submit.saving])

  // ---- what is said about the order ----

  const noTime = missingInBlock(missing, B_WHEN).some((item) => item.key === 'time')
  const whenLine = [data.order.label, data.business.name].filter(Boolean).join(' · ')
  const paymentLabel = () => {
    if (data.order.isFree) return t('NO_PAYMENT_METHOD_NEEDED', 'No payment needed for this order.')
    if (!progress.step2Done) return t('CHECKOUT_STEPS_PAYMENT_NOT_CHOSEN', 'No payment method yet')
    if (data.payment?.label) return data.payment.label
    const { brand, last4, label, key } = orderPayment(data.cart)
    const name = brand ? capitalize(brand) : (label ? labelFromApi(t, label, key) : '')
    const text = [name, last4 && `•••• ${last4}`].filter(Boolean).join(' ')
    return text || t('CHECKOUT_STEPS_PAYMENT_CHOSEN', 'Payment method chosen')
  }

  // a gap the review finds (the card was removed, the time stopped being valid): its step, and its own control
  const reviewGaps = isReview ? missing : []
  const goToGap = (item) => {
    const target = stepOfBlock(item.block)
    // no question for it on this page (the time, when the theme hides where the order goes): the page's own way to
    // ask for it (the time dialog), not a trip to a question that is not there
    if (!keys.includes(target)) {
      actions.goToMissing(item)
      return
    }
    go(target, { review: true, selector: item.selector })
  }

  // ---- the way on ----

  const triedItems = (() => {
    if (!tried || isReview) return []
    const gaps = gapsOf(current)
    if (gaps.length) return gaps
    // details not saved and nothing the cart lists: the guest form says what, the notice says there is something
    if (current === DETAILS && !customer.detailsDone) return [{ key: 'customer_details', label: t('MISSING_YOUR_DETAILS', 'your details'), selector: null }]
    return []
  })()
  const neededItems = isReview ? reviewGaps : triedItems
  const needed = neededItems.length > 0 && (
    <MissingItemsHint role='alert' data-doc-section='checkout-steps-needed'>
      {t('CHECKOUT_STILL_NEEDED', 'Still needed:')}{' '}
      {neededItems.map((item, position) => (
        <React.Fragment key={`${item.key}-${position}`}>
          {position > 0 && (position === neededItems.length - 1 ? ` ${t('AND', 'and')} ` : ', ')}
          {item.selector
            ? <Button type='button' appearance='link' size='sm' onClick={() => (isReview ? goToGap(item) : actions.goToMissing(item))}>{item.label}</Button>
            : item.label}
        </React.Fragment>
      ))}
    </MissingItemsHint>
  )

  // The same button, in the same slot, as the place order button of the other designs: the next question wears the
  // size and the color the store chose for its main action
  const slot = bar ? 'place_order_mobile' : 'place_order'
  const nextButton = () => {
    const { color, appearance, shape, ...sized } = slotButtonOptions(theme, 'checkout', slot, { size: bar ? 'md' : 'lg' })
    return (
      <Button
        {...sized}
        cta
        fullWidth
        type='button'
        color={color ?? 'primary'}
        {...(appearance && { appearance })}
        data-doc-control='checkout-steps-next'
        onClick={onNext}
      >
        <ArrowLabel>
          {fromReview ? t('CHECKOUT_STEPS_BACK_TO_REVIEW', 'Back to review') : t('NEXT', 'Next')}
          <ChevronIcon kind='navigate' direction='forward' />
        </ArrowLabel>
      </Button>
    )
  }

  // the main button is the real one; with a gap in the review a click leads to it instead of doing nothing (the
  // control it needs is on another question)
  const guardPlace = (event) => {
    if (!reviewGaps.length) return
    event.preventDefault()
    event.stopPropagation()
    goToGap(reviewGaps[0])
  }

  const primary = isReview
    ? (
      <div onClickCapture={guardPlace}>
        {parts.placeOrderButton({ slot, size: bar ? 'md' : 'lg' })}
      </div>
      )
    : nextButton()

  const total = (
    <TotalReadout data-doc-section='checkout-steps-total'>
      <span className='total-label'>{data.total.toPay ? t('TOTAL_TO_PAY', 'Total to pay') : t('TOTAL', 'Total')}</span>
      <span className='total-amount'>{data.total.label}</span>
    </TotalReadout>
  )

  const back = index > 0 && !bar && (
    <Button type='button' appearance='link' data-doc-control='checkout-steps-back' onClick={() => go(keys[index - 1])}>
      <ArrowLabel>
        <ChevronIcon kind='navigate' direction='back' />
        {t('BACK', 'Back')}
      </ArrowLabel>
    </Button>
  )

  const actionsBody = (
    <>
      {isReview && parts.placeOrderError()}
      {needed}
      <div className='actions-row'>
        {back}
        {!wide && total}
        <div className='actions-go'>{primary}</div>
      </div>
      {isReview && parts.slowNotice()}
    </>
  )

  // ---- the questions ----

  const screen = (key, title, sub, body) => (
    <StepScreen
      key={key}
      hidden={current !== key}
      aria-labelledby={`checkout-steps-${key}-title`}
      data-doc-section={`checkout-steps-${key}`}
    >
      <header className='step-head'>
        <h1
          className='step-title'
          id={`checkout-steps-${key}-title`}
          tabIndex={-1}
          data-step-title=''
          ref={(element) => { titles.current[key] = element }}
        >
          {title}
        </h1>
        {sub && <p className='step-sub'>{sub}</p>}
      </header>
      {body}
    </StepScreen>
  )

  const reviewRow = (key, label, value) => (
    <div className='review-row' key={key} data-doc-section={`checkout-steps-review-${key}`}>
      <dt>{label}</dt>
      <dd className='review-value'>{value}</dd>
      <dd className='review-change'>
        <Button
          type='button'
          appearance='link'
          size='sm'
          data-doc-control={`checkout-steps-change-${key}`}
          aria-label={`${t('CHANGE', 'Change')}: ${label}`}
          onClick={() => go(key, { review: true })}
        >
          {t('CHANGE', 'Change')}
        </Button>
      </dd>
    </div>
  )

  const stepLabel = {
    [WHEN]: t('CHECKOUT_STEPS_WHEN', 'When'),
    [DETAILS]: t('CHECKOUT_YOUR_DETAILS', 'Your details'),
    [PAY]: t('CHECKOUT_PAYMENT', 'Payment'),
    [REVIEW]: t('CHECKOUT_STEPS_REVIEW', 'Review')
  }

  const orderLines = (
    <>
      {parts.orderSummary()}
      {parts.totals()}
      {parts.rewards()}
    </>
  )

  // the order on a page with no column beside it, and the pending payment's page: the summary column
  const summaryColumn = (
    <WrapperRightContainer data-doc-section='checkout-review-and-submit'>
      <SummaryCard data-doc-section='checkout-summary' aria-label={t('SUMMARY', 'Summary')}>
        {parts.storeRow()}
        {orderLines}
      </SummaryCard>
    </WrapperRightContainer>
  )

  if (data.cartPending) {
    // the payment is being confirmed: no question to ask, only what is pending and the order
    return (
      <Container data-doc-section='checkout' data-checkout-design='steps'>
        {parts.dockedContext()}
        <WrapperLeftContainer data-doc-section='checkout-details'>
          {parts.header()}
          {parts.pendingNotice()}
        </WrapperLeftContainer>
        {summaryColumn}
        {parts.modals()}
      </Container>
    )
  }

  return (
    <Container data-doc-section='checkout' data-checkout-design='steps'>
      {parts.dockedContext()}
      <WrapperLeftContainer data-doc-section='checkout-details'>
        {parts.header()}
        {parts.pendingNotice()}
        <StepsNav ref={navRef} $count={keys.length} aria-label={t('CHECKOUT_STEPS_PROGRESS', 'Order progress')} data-doc-section='checkout-steps-nav'>
          <span className='vh'>
            {t('CHECKOUT_STEP_OF', 'Step :current: of :total:').replace(':current:', String(index + 1)).replace(':total:', String(keys.length))}
          </span>
          <ol>
            {keys.map((key, position) => {
              const state = position < index ? 'done' : position === index ? 'current' : 'pending'
              const label = (
                <>
                  <span className='seg-bar' />
                  <span className='seg-label'>
                    {state === 'done' && <BaseIcon name='check' />}
                    <span>{stepLabel[key]}</span>
                    {state === 'done' && <span className='vh'>{`(${t('CHECKOUT_STEPS_DONE', 'done')})`}</span>}
                  </span>
                </>
              )
              return (
                <li key={key}>
                  {state === 'done'
                    ? <Button type='button' appearance='plain' className='seg' data-state={state} data-doc-control={`checkout-steps-go-${key}`} onClick={() => go(key)}>{label}</Button>
                    : <div className='seg' data-state={state} aria-current={state === 'current' ? 'step' : undefined}>{label}</div>}
                </li>
              )
            })}
          </ol>
        </StepsNav>

        {hasWhen && screen(
          WHEN,
          t('CHECKOUT_STEPS_WHEN_TITLE', 'When do you want it?'),
          data.moment.canChange ? t('CHECKOUT_STEPS_WHEN_SUB', 'As soon as possible, or at a time you choose.') : null,
          <StepBlocks>{parts.contextCard()}</StepBlocks>
        )}

        {/* every question stays on the page, the ones not in view hidden: the details form, the payment and the
            totals keep the state and the effects they have in the two steps design (the payment preselects, the
            form keeps what was typed) */}
        {screen(
          DETAILS,
          t('CHECKOUT_STEPS_WHO_TITLE', 'Who is the order for?'),
          t('CHECKOUT_STEPS_WHO_SUB', 'The store will use this name for your order.'),
          <StepBlocks>
            <DetailsActions>{parts.customerActions()}</DetailsActions>
            {parts.customerForm()}
            {parts.willAskFor()}
            {parts.customerExtras()}
          </StepBlocks>
        )}

        {screen(
          PAY,
          t('CHECKOUT_STEPS_PAY_TITLE', 'How are you paying?'),
          null,
          <StepBlocks>
            {parts.payment({ plain: true, bare: true })}
            {parts.driverTips()}
            {/* the bill is here only while this question is on: the review (below) has its own, and it is mounted once */}
            {!wide && current === PAY && parts.totals()}
          </StepBlocks>
        )}

        {isReview && screen(
          REVIEW,
          t('CHECKOUT_STEPS_REVIEW_TITLE', 'Review and place your order'),
          t('CHECKOUT_STEPS_REVIEW_SUB', 'Check everything before you order.'),
          <StepBlocks>
            {data.cart?.status === 4 && parts.paymentNotices()}
            <ReviewList data-doc-section='checkout-steps-review'>
              {hasWhen && reviewRow(
                WHEN,
                t('CHECKOUT_STEPS_WHEN', 'When'),
                <>
                  <b>{noTime ? t('CHECKOUT_NO_TIME_CHOSEN', 'No time chosen') : data.moment.label}</b>
                  {whenLine && <span>{whenLine}</span>}
                  {data.order.address && <span>{data.order.address}</span>}
                </>
              )}
              {reviewRow(
                DETAILS,
                t('CHECKOUT_STEPS_ORDER_FOR', 'Order for'),
                <>
                  <b>{customer.name || t('CHECKOUT_STEPS_NOT_SET', 'Not set yet')}</b>
                  {customer.phone && <span className='review-phone'><bdi dir='ltr'>{customer.phone}</bdi></span>}
                  {customer.email && <span>{customer.email}</span>}
                </>
              )}
              {reviewRow(PAY, t('CHECKOUT_PAYMENT', 'Payment'), <b>{paymentLabel()}</b>)}
            </ReviewList>
            {!wide && (
              <ReviewOrder aria-label={t('CHECKOUT_YOUR_ORDER', 'Your order')} data-doc-section='checkout-steps-order'>
                {orderLines}
              </ReviewOrder>
            )}
            {parts.warnings()}
          </StepBlocks>
        )}

        {!bar && <StepActionsWide>{actionsBody}</StepActionsWide>}
      </WrapperLeftContainer>

      {wide && summaryColumn}

      {data.bottomBar.room > 0 && <CheckoutBottomRoom $room={data.bottomBar.room} />}
      {bar && (
        <MobileWrapperPlaceOrderButton className={BOTTOM_NAV_DOCKED} ref={refs.placeOrderBar}>
          <StepActions>{actionsBody}</StepActions>
        </MobileWrapperPlaceOrderButton>
      )}
      {parts.modals()}
    </Container>
  )
}
