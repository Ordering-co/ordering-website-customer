import React from 'react'
import { useTheme } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { CardButton } from '~ui/src/design-system/components/ButtonAppearances'
import { Icon } from '~ui/src/design-system/components/Icon'
import { Rating } from '~ui/src/design-system/components/Rating'
import { ORDER_DETAILS } from '~/utils/orderTheme'
import { slotButtonOptions } from '~/utils/themeGroups'
import { themeValue } from '~/utils/themeTokens'
import { minutesText } from './orderView'
import {
  ActionRow,
  BigTime,
  Caption,
  FinishBox,
  NoticeBox,
  EstimateWrap,
  Pill,
  Segment,
  SegmentLabel,
  Segments,
  Timeline,
  TimelineDot,
  TimelineRow,
  TimelineStep
} from './designStyles'

/** The four steps as segments with their names: the step that goes is filled halfway. Without `labels` they are thin bars that keep their names for assistive technology (the title says the step). */
export const StepSegments = ({ view, labels = true, ...props }) => {
  const theme = useTheme()
  const [, t] = useLanguage()
  if (!view.steps.length) return null
  const size = themeValue(theme, ORDER_DETAILS, 'base.progress_size')
  return (
    <Segments aria-label={t('ORDER_VIEW_STEPS', 'Order steps')} {...props}>
      {view.steps.map((step) => (
        <Segment key={step.key} $state={step.state} $size={size} aria-current={step.state === 'now' ? 'step' : undefined} aria-label={labels ? undefined : step.label}>
          {labels && <SegmentLabel $state={step.state}>{step.label}</SegmentLabel>}
        </Segment>
      ))}
    </Segments>
  )
}

/** The steps in a column, each with the time it happened (the ones to come have none to promise). */
export const StepTimeline = ({ view, ...props }) => {
  const [, t] = useLanguage()
  if (!view.steps.length) return null
  return (
    <Timeline aria-label={t('ORDER_VIEW_STEPS', 'Order steps')} {...props}>
      {view.steps.map((step) => (
        <TimelineStep key={step.key} $state={step.state} aria-current={step.state === 'now' ? 'step' : undefined}>
          <TimelineDot $state={step.state} aria-hidden='true'>
            {step.state === 'done' && <Icon name='check' />}
          </TimelineDot>
          <TimelineRow $state={step.state}>
            <b>{step.label}</b>
            {step.time && <time dateTime={step.iso || undefined}>{step.time}</time>}
          </TimelineRow>
        </TimelineStep>
      ))}
    </Timeline>
  )
}

/**
 * `13:00` and, beside it, `in 13 min`: the estimate, or the time a finished order was done. `plain`: the text
 * alone (the classic cards give it their own look); `hideDate`: the date of an estimate that is not today is
 * left out (the theme hides it).
 */
export const EstimateText = ({ view, tone, plain, hideDate, ...props }) => {
  const [, t] = useLanguage()
  const minutes = minutesText(view.estimate, t)
  const estimate = view.estimate
  const time = estimate
    ? (estimate.isToday || hideDate ? estimate.time : `${estimate.date}, ${estimate.time}`)
    : (view.done ? view.doneTime : '')
  if (!time) return null
  return (
    <EstimateWrap {...props}>
      {plain ? <span>{time}</span> : <BigTime $tone={tone}>{time}</BigTime>}
      {minutes && <Pill $variant='primary'>{minutes}</Pill>}
    </EstimateWrap>
  )
}

/**
 * What the order says besides its status, as the classic cards do: it was cloned, the driver has another order
 * first, and for a catering order when it was made and for when. Each with the words the classic cards use.
 */
export const OrderNotices = ({ d }) => {
  const [, t] = useLanguage()
  const { notices, view } = d
  const placedTo = notices.catering && view.estimate && !d.show.hideDate
    ? `${view.estimate.isToday ? '' : `${view.estimate.date}, `}${view.estimate.time}`
    : ''
  if (!notices.cloned && !notices.attending && !notices.createdAt && !placedTo) return null
  return (
    <div data-doc-section='order-notices'>
      {notices.cloned && (
        <NoticeBox>{t('ORDER_CLONNED_INFORMATION', 'Your order has been cloned due a missing item, no extra charges will be made, for more information, please contact the store')}</NoticeBox>
      )}
      {notices.attending && <NoticeBox>{t('DRIVER_ATTENDING_ANOTHER_ORDER', 'Driver is attending another order')}</NoticeBox>}
      {notices.createdAt && <Caption>{t('CREATED_AT', 'Created at')}: {notices.createdAt}</Caption>}
      {placedTo && <Caption>{t('PLACED_TO', 'Placed to')}: {placedTo}</Caption>}
    </div>
  )
}

/**
 * What follows an order that is done: the stars that open the review, "Order again" first and "Review". Each one
 * is what the store's theme and the order allow (`showReview`, `showReorder`).
 */
export const FinishActions = ({ theme, showReview, showReorder, reorderLoading, onReview, onReorder, ratingSize }) => {
  const [, t] = useLanguage()
  if (!showReview && !showReorder) return null
  return (
    <FinishBox data-doc-section='order-finish'>
      {showReview && (
        <CardButton type='button' cardLayout='row' onClick={onReview} aria-label={t('REVIEW_YOUR_ORDER', 'Review your order')}>
          <span>{t('ORDER_VIEW_RATE', 'How was it?')}</span>
          <Rating value={0} size={ratingSize} aria-hidden='true' />
        </CardButton>
      )}
      <ActionRow>
        {showReorder && (
          <div>
            <Button
              data-doc-control='order-again'
              {...slotButtonOptions(theme, ORDER_DETAILS, 'reorder', { color: 'primary', size: 'md' })}
              onClick={onReorder}
              disabled={reorderLoading}
            >
              <Icon name='bag' aria-hidden='true' />
              {reorderLoading ? t('LOADING', 'Loading...') : t('ORDER_AGAIN', 'Order again')}
            </Button>
          </div>
        )}
        {showReview && (
          <div>
            <Button
              data-doc-control='order-review-open'
              {...slotButtonOptions(theme, ORDER_DETAILS, 'review', { color: 'neutral', appearance: 'outline', size: 'md' })}
              onClick={onReview}
            >
              {t('REVIEW', 'Review')}
            </Button>
          </div>
        )}
      </ActionRow>
    </FinishBox>
  )
}
