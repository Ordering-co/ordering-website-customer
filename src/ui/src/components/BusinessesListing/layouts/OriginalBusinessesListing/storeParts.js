import React from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { useTheme } from 'styled-components'
import { themeVisible } from '~/utils/themeVisibility'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import {
  businessDistance,
  businessFee,
  businessMinutes,
  businessRating,
  businessReviewCount,
  formatMinutes,
  formatRating,
  isBusinessOpen
} from './listModel'
import { MarkedName } from './ListLayout/StoreRow'
import { Free, Match, Name, NameLink, Rating, SrOnly, Status } from './ListLayout/styles'
import { ClosedLine, ClosingSoon, Meta, MetaItem, ScheduleSlot } from './cardStyles'
import { closedStatusText, closingSoonMinutes, closingSoonText } from './storeStatus'

const withValue = (text, key, value) => text.replace(`_${key}_`, value)

/**
 * What the cards of the grid and of the showcase say of a store, from the props of the submodule's `BusinessController`
 * (`business`, `handleClick`, `isBusinessClose`) and the ones the design adds (`businessUrlTemplate`, `delivery`,
 * `show`: which figures the theme shows, `useCardVisibility`) and, from the controller, `orderState` and
 * `businessWillCloseSoonMinutes`. `null` for a figure the store has not: nothing is painted for it ("0 min" and "$0" are
 * no data), and a pickup has no fee.
 */
export const useStoreFacts = ({ business, handleClick, isBusinessClose, businessUrlTemplate, delivery, show, getBusinessOffer, orderState, businessWillCloseSoonMinutes }) => {
  const theme = useTheme()
  const [, t] = useLanguage()
  const [{ parsePrice, parseDistance, is12Hours }] = useUtils()
  const enabled = business.enabled !== false
  const open = !isBusinessClose && isBusinessOpen(business)
  const url = businessUrlTemplate?.replace(/:business_slug/g, business.slug)
  const minutes = show.time ? businessMinutes(business, delivery) : null
  const fee = businessFee(business)
  const rating = show.rating ? businessRating(business) : null
  const distance = show.distance ? businessDistance(business) : null
  const closingSoon = show.closingSoon ? closingSoonMinutes({ open, moment: orderState?.options?.moment, minutes: businessWillCloseSoonMinutes }) : null

  // The link of a store the customer can enter: its name, stretched over the card. With a key held the browser
  // opens it in its own tab.
  const openStore = (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button) return
    event.preventDefault()
    handleClick()
  }

  return {
    t,
    parsePrice,
    enabled,
    open,
    closed: !open,
    url,
    openStore,
    timeText: minutes ? formatMinutes(minutes, { min: t('TIME_MIN', 'min'), hour: t('TIME_HOUR', 'h') }) : null,
    free: show.fee && delivery && fee === 0,
    feeText: show.fee && delivery && fee > 0 ? withValue(t('LISTING_DELIVERY_FEE', 'Delivery _fee_'), 'fee', parsePrice(fee)) : null,
    rating,
    distanceText: distance !== null && parseDistance ? parseDistance(distance) : null,
    closingSoonText: closingSoon ? closingSoonText(t, closingSoon) : null,
    reviews: businessReviewCount(business),
    // the best discount the store has ("10%", "$2.00"), when the theme shows offers (business_card.offer)
    offer: themeVisible(theme, 'business_card.offer') ? getBusinessOffer?.(business.offers) || null : null,
    // When it opens (or that it is closed, or disabled): what a closed store says instead of a veil. An open store
    // does not work out its next opening.
    statusText: open ? null : closedStatusText(business, t, { enabled, is12Hours })
  }
}

// The store's name, the link that opens it (stretched over the card); a disabled store is only a name
export const StoreName = ({ facts, business, nameAs }) => (
  <Name as={nameAs}>
    {facts.enabled
      ? <NameLink {...(facts.url ? { href: facts.url } : { as: 'button' })} onClick={facts.openStore}>{business.name}</NameLink>
      : business.name}
  </Name>
)

// Rating, time, the fee ("Free delivery", "Delivery $5.00") and the distance of a store, and "N minutes to close" of an
// open one that is about to
export const StoreMeta = ({ facts }) => {
  const { t, rating, reviews, timeText, free, feeText, distanceText, closingSoonText } = facts
  if (!rating && !timeText && !free && !feeText && !distanceText && !closingSoonText) return null
  return (
    <Meta>
      {rating && (
        <MetaItem>
          <Rating>
            <SrOnly>{withValue(withValue(t('LISTING_RATING_LABEL', 'Rating _rating_ out of 5, _count_ reviews'), 'rating', formatRating(rating)), 'count', reviews)}</SrOnly>
            <span aria-hidden='true'><Icon name='starFilled' aria-hidden='true' /> <span className='score'>{formatRating(rating)}</span>{reviews > 0 && <> ({reviews})</>}</span>
          </Rating>
        </MetaItem>
      )}
      {timeText && <MetaItem><Icon name='clock' aria-hidden='true' />{timeText}</MetaItem>}
      {free && <Free>{t('FREE_DELIVERY', 'Free delivery')}</Free>}
      {feeText && <span>{feeText}</span>}
      {distanceText && <MetaItem><Icon name='mapMarker' aria-hidden='true' />{distanceText}</MetaItem>}
      {closingSoonText && <ClosingSoon><Icon name='clock' aria-hidden='true' />{closingSoonText}</ClosingSoon>}
    </Meta>
  )
}

// A closed store: when it opens and Schedule, which opens the preorder (not for a disabled one)
export const StoreClosed = ({ facts, business, onSchedule }) => {
  const { t, enabled, statusText } = facts
  return (
    <ClosedLine>
      <Status>{enabled && <Icon name='clock' aria-hidden='true' />}{statusText}</Status>
      {enabled && onSchedule && (
        <ScheduleSlot>
          <Button size='sm' appearance='outline' color='neutral' aria-label={`${t('SCHEDULE', 'Schedule')} · ${business.name}`} onClick={() => onSchedule(business)}>
            <Icon name='calendar' aria-hidden='true' />
            {t('SCHEDULE', 'Schedule')}
          </Button>
        </ScheduleSlot>
      )}
    </ClosedLine>
  )
}

// The dish a search matched, with the part of its name that matched marked
export const StoreMatch = ({ facts, dish, searchTerm }) => {
  if (!dish) return null
  return <Match>{facts.t('LISTING_HAS_DISH', 'Has')}: <MarkedName name={dish.name} term={searchTerm} /> · {facts.parsePrice(dish.price)}</Match>
}
