import React from 'react'
import { useTheme } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { BusinessController as BusinessSingleCard } from '~components/components/BusinessController'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { ChevronIcon } from '~ui/src/styles/Chevron'
import { entityLogo } from '~/utils/siteBranding'
import {
  businessDistance,
  businessFee,
  businessMinutes,
  businessRating,
  businessReviewCount,
  businessTypes,
  formatMinutes,
  formatRating,
  isBusinessOpen
} from '../listModel'
import { StoreFavorite } from '../StoreFavorite'
import { closedStatusText, closingSoonMinutes, closingSoonText } from '../storeStatus'
import {
  Action,
  Actions,
  Arrow,
  Cell,
  DeskRow,
  Details,
  Initials,
  FeaturedTag,
  Fee,
  Figures,
  Free,
  Logo,
  Match,
  Mid,
  Name,
  NameLine,
  NameLink,
  Quiet,
  Rating,
  RibbonTag,
  Row,
  Soon,
  SrOnly,
  Status,
  StatusLine,
  Tags,
  Time,
  Types
} from './styles'

// The shapes a store's ribbon can take in the API (`ribbon.shape`)
const RIBBON_ROUNDED = 'rectangle_round'
const RIBBON_CAPSULE = 'capsule_shape'

export const initialsOf = (name) => String(name || '').replace(/[^\p{L}\p{N} ]/gu, '').split(' ').filter(Boolean).slice(0, 2).map((word) => word[0].toUpperCase()).join('')

// The dish a search matched, with the part of its name that matched marked
export const MarkedName = ({ name, term }) => {
  const at = term ? name.toLowerCase().indexOf(term) : -1
  if (at < 0) return name
  return <>{name.slice(0, at)}<mark>{name.slice(at, at + term.length)}</mark>{name.slice(at + term.length)}</>
}

const withValue = (text, key, value) => text.replace(`_${key}_`, value)

/**
 * What a store of the list shows, for a phone (`variant='row'`) and for a desktop (`variant='columns'`): a card that is
 * one link (its name, stretched over it) with an arrow at its end, as the card of `business_card` looks (its background,
 * radius, shadow and hover; the fine line of the theme's `border` when the card has no border of its own).
 * The controller (`BusinessController` of the submodule) brings the click and its tracking, and the closing of a
 * store while the page is open; this is its UIComponent. Props of the list design on top of the controller's:
 * `show` (which figures the theme shows: `useCardVisibility`), `delivery`, `dish` (the dish a search matched),
 * `searchTerm`, `showFeatured`, `columns` (the figures the desktop has a column for), `onSchedule` and `nameAs`. The heart
 * (`visibility.business_card.favorite`) is `StoreFavorite`, a button of its own beside the name and outside its link.
 */
const StoreRowUI = (props) => {
  const {
    business,
    variant,
    handleClick,
    isBusinessClose,
    businessUrlTemplate,
    onSchedule,
    nameAs,
    delivery,
    show,
    dish,
    searchTerm,
    showFeatured,
    columns,
    orderState,
    businessWillCloseSoonMinutes,
    businessState,
    handleFavoriteBusiness
  } = props
  const [, t] = useLanguage()
  const [{ parsePrice, parseDistance, is12Hours, optimizeImage }] = useUtils()
  const wide = variant === 'columns'
  const enabled = business.enabled !== false
  const open = !isBusinessClose && isBusinessOpen(business)
  const closed = !open
  const url = businessUrlTemplate?.replace(/:business_slug/g, business.slug)

  const minutes = businessMinutes(business, delivery)
  const fee = businessFee(business)
  const rating = show.rating ? businessRating(business) : null
  const reviews = businessReviewCount(business)
  const distance = show.distance ? businessDistance(business) : null
  const distanceText = distance !== null && parseDistance ? parseDistance(distance) : null
  const closing = show.closingSoon ? closingSoonMinutes({ open, moment: orderState?.options?.moment, minutes: businessWillCloseSoonMinutes }) : null
  const types = businessTypes(business).slice(0, 3).map((type) => type.name).join(', ')
  const ribbon = business.ribbon?.enabled && business.ribbon?.text ? business.ribbon : null

  // The link of a store the customer can enter: its name, stretched over the row
  const openStore = (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button) return
    event.preventDefault()
    handleClick()
  }
  const name = enabled
    ? <NameLink {...(url ? { href: url } : { as: 'button' })} onClick={openStore}>{business.name}</NameLink>
    : business.name

  const timeText = minutes ? formatMinutes(minutes, { min: t('TIME_MIN', 'min'), hour: t('TIME_HOUR', 'h') }) : null
  // Nothing is painted for a figure the store has not: only a pickup without a time says what it is
  const timeCell = !show.time
    ? null
    : timeText || (!delivery ? <Quiet>{t('LISTING_PICKUP_AT_STORE', 'Pickup at the store')}</Quiet> : null)
  const feeCell = !show.fee || !delivery || fee === null
    ? null
    : fee === 0
      ? <Free>{t('FREE_DELIVERY', 'Free delivery')}</Free>
      : withValue(t('LISTING_DELIVERY_FEE', 'Delivery _fee_'), 'fee', parsePrice(fee))

  const ratingCell = rating
    ? (
      <Rating>
        <SrOnly>{withValue(withValue(t('LISTING_RATING_LABEL', 'Rating _rating_ out of 5, _count_ reviews'), 'rating', formatRating(rating)), 'count', reviews)}</SrOnly>
        <span aria-hidden='true'><Icon name='starFilled' aria-hidden='true' /> <span className='score'>{formatRating(rating)}</span>{reviews > 0 && <> ({reviews})</>}</span>
      </Rating>
      )
    : null

  const tags = (
    (showFeatured && business.featured) || ribbon
      ? (
        <Tags>
          {showFeatured && business.featured && <FeaturedTag>{t('FEATURED', 'Featured')}</FeaturedTag>}
          {ribbon && <RibbonTag $color={ribbon.color} $rounded={ribbon.shape === RIBBON_ROUNDED} $capsule={ribbon.shape === RIBBON_CAPSULE}>{ribbon.text}</RibbonTag>}
        </Tags>
        )
      : null
  )

  // Closed: when it opens (or that it is closed, or disabled) and Schedule, which opens the preorder
  // (only a closed store works out its next opening)
  const status = closed ? <Status>{enabled && <Icon name='clock' aria-hidden='true' />}{closedStatusText(business, t, { enabled, is12Hours })}</Status> : null
  // An open store that is about to close says so
  const closingNotice = closing ? <Soon><Icon name='clock' aria-hidden='true' />{closingSoonText(t, closing)}</Soon> : null
  const schedule = closed && enabled && onSchedule
    ? (
      <Button size='sm' appearance='outline' color='neutral' aria-label={`${t('SCHEDULE', 'Schedule')} · ${business.name}`} onClick={() => onSchedule(business)}>
        <Icon name='calendar' aria-hidden='true' />
        {t('SCHEDULE', 'Schedule')}
      </Button>
      )
    : null

  const match = dish
    ? <Match>{t('LISTING_HAS_DISH', 'Has')}: <MarkedName name={dish.name} term={searchTerm} /> · {parsePrice(dish.price)}</Match>
    : null

  // The name and, beside it, the heart: a control of its own over the row's link
  const nameLine = (
    <NameLine>
      <Name as={nameAs} $compact>{name}</Name>
      {show.favorite && <StoreFavorite businessState={businessState} handleFavoriteBusiness={handleFavoriteBusiness} />}
    </NameLine>
  )
  const own = entityLogo(useTheme(), business)
  const logo = show.logo && (
    own.src
      ? <Logo $size='lg' $image={optimizeImage ? optimizeImage(own.src, 'h_200,c_limit') : own.src} data-logo-plate={own.plate || undefined} aria-hidden='true' />
      : <Initials $size='lg' aria-hidden='true'>{initialsOf(business.name)}</Initials>
  )

  // The arrow says the card opens: a store that is not enabled has none (its column stays, so the figures line up)
  const arrow = <Arrow>{enabled && <ChevronIcon kind='navigate' />}</Arrow>

  if (wide) {
    return (
      <DeskRow $columns={columns} $disabled={!enabled}>
        <Cell>
          {logo}
          <Mid>
            {nameLine}
            {(distanceText || types || tags) && <Details>{distanceText && <span>{distanceText}</span>}{types && <Types>{types}</Types>}{tags}</Details>}
            {closingNotice && <StatusLine>{closingNotice}</StatusLine>}
            {match}
          </Mid>
        </Cell>
        {columns.rating && <div>{ratingCell}</div>}
        {columns.time && <div><Time>{timeCell}</Time></div>}
        {columns.fee && <div><Fee>{feeCell}</Fee></div>}
        <Actions>{status}{schedule && <Action as='span'>{schedule}</Action>}</Actions>
        {arrow}
      </DeskRow>
    )
  }

  return (
    <Row $logo={!!logo} $closed={closed && enabled} $disabled={!enabled}>
      {logo}
      <Mid>
        {nameLine}
        {(ratingCell || distanceText || types || tags) && <Details>{ratingCell}{distanceText && <span>{distanceText}</span>}{types && <Types>{types}</Types>}{tags}</Details>}
        {match}
        {(status || closingNotice) && <StatusLine>{status || closingNotice}</StatusLine>}
      </Mid>
      {closed
        ? <Action>{schedule}</Action>
        : <Figures>{timeCell && <Time>{timeCell}</Time>}{feeCell && <Fee>{feeCell}</Fee>}</Figures>}
      {arrow}
    </Row>
  )
}

/**
 * One store of the list design, inside the submodule's `BusinessController` (it records the click and keeps the
 * store's closing time). Pass the props of `StoreRowUI`, plus `business`, `businessUrlTemplate` and
 * `handleCustomClick` (what a click on the store does).
 */
export const StoreRow = (props) => <BusinessSingleCard {...props} UIComponent={StoreRowUI} />
