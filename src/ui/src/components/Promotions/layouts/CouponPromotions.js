import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Chip } from '~ui/src/design-system/components/Chip'
import { Icon } from '~ui/src/design-system/components/Icon'
import { Select } from '~ui/src/design-system/components/Select'
import { NotFoundSource } from '~ui/src/components/NotFoundSource'
import { useWindowSize } from '~ui/hooks/useWindowSize'
import { CartOffers, offerCartStatus } from '../CartOffers'
import { OFFER_FILTERS, businessesOf, endsIn, filterByKind, kindCounts, offerCode } from '../offerFacts'
import { useCopyCode } from '../useCopyCode'
import { CopyAnnouncer, EndsLine, OfferDetail, OfferValue, PromotionsSearch, PromotionsState, ResultsCount, StoreAvatar, StoresLine } from '../parts'
import { Notice } from '../partsStyles'
import { CartAction } from './CartAction'
import {
  CartHead,
  CartRow,
  CartRows,
  CartSection,
  Chevron,
  Chips,
  Columns,
  Coupon,
  CouponList,
  CouponName,
  Expanded,
  Face,
  Info,
  Panel,
  Root,
  SIDE_BY_SIDE_WIDTH,
  Section,
  Stub,
  StoreFilter,
  Tag,
  Tags,
  Tools,
  ToolsSearch
} from './couponStyles'

/* "Coupons" (`coupon`, the default): each offer is a coupon with its stub. Chips split the ones that apply by themselves
   from the ones with a code (with how many each has), the detail opens in place on a phone and in a panel beside the list
   on a computer, and a customer with a cart sees first what serves that cart, how far it is from each minimum, and can
   apply an offer to it (one offer with a code at a time: the others say "Replace"). */

const DAY_RANGE = 7
const sameId = (a, b) => a != null && b != null && String(a) === String(b)

// Ending within the week first, the rest after, as sections only when there are both
const splitByEnd = (offers, now) => {
  const soon = []
  const rest = []
  offers.forEach((offer) => {
    const ends = endsIn(offer.end, now)
    if (ends && ends.kind !== 'ended' && ends.days <= DAY_RANGE) soon.push({ offer, time: ends.date.getTime() })
    else rest.push(offer)
  })
  soon.sort((a, b) => a.time - b.time)
  return { soon: soon.map((item) => item.offer), rest }
}

const CouponCard = ({ offer, view, now, chosen, expanded, wide, applied, onPick, children }) => {
  const [, t] = useLanguage()
  const code = offerCode(offer)
  const detailId = `promotion-detail-${offer.id}`
  return (
    <Coupon $chosen={chosen} data-doc-section='promotion-card'>
      <h3>
        <Button
          type='button'
          appearance='plain'
          data-doc-control='promotion-open'
          aria-controls={wide ? 'promotion-panel' : expanded ? detailId : undefined}
          {...(wide ? { 'aria-current': chosen ? 'true' : 'false' } : { 'aria-expanded': expanded })}
          onClick={() => onPick(offer)}
        >
          <Face>
            <Stub><OfferValue offer={offer} /></Stub>
            <Info>
              <CouponName data-doc-text='promotion-name'>{offer.name}</CouponName>
              {view.show.stores && !view.singleStore && <StoresLine as='span' offer={offer} />}
              {view.show.expires && <EndsLine as='span' offer={offer} now={now} />}
              <Tags>
                {code
                  ? <Tag $code>{code}</Tag>
                  : <Tag $tone='success'><Icon name='check' aria-hidden='true' /> {t('PROMO_AUTOMATIC', 'Applied automatically')}</Tag>}
                {applied && <Tag $tone='success'><Icon name='check' aria-hidden='true' /> {t('PROMO_IN_YOUR_CART', 'In your cart')}</Tag>}
              </Tags>
            </Info>
            {!wide && <Chevron aria-hidden='true'><Icon name={expanded ? 'chevronUp' : 'chevronDown'} /></Chevron>}
          </Face>
        </Button>
      </h3>
      {children}
    </Coupon>
  )
}

const CartPanel = ({ cartApi, rows, onRemoved }) => {
  const [, t] = useLanguage()
  const [{ parsePrice }] = useUtils()
  const business = cartApi.cart.business
  return (
    <CartSection aria-labelledby='promotions-cart-heading' data-doc-section='promotion-cart'>
      <CartHead>
        {business && <StoreAvatar business={business} />}
        <h2 id='promotions-cart-heading'>
          {t('PROMO_FOR_YOUR_CART', 'For your cart at _store_ · _amount_').replace('_store_', business?.name || '').replace('_amount_', parsePrice(cartApi.cart.subtotal))}
        </h2>
      </CartHead>
      {cartApi.error && (
        <Notice $tone='danger' role='alert'>
          <Icon name='warning' aria-hidden='true' />
          <span>{t('PROMO_CART_OFFERS_ERROR', "We couldn't check which offers your cart can use.")}</span>
          <Button type='button' appearance='ghost' size='sm' onClick={cartApi.reload}>{t('RETRY', 'Retry')}</Button>
        </Notice>
      )}
      <CartRows>
        {rows.map((offer) => (
          <CartRow key={offer.id}>
            <strong>{offer.name}</strong>
            <CartAction offer={offer} cartApi={cartApi} onRemoved={onRemoved} />
          </CartRow>
        ))}
      </CartRows>
    </CartSection>
  )
}

const CouponView = ({ view, cartApi }) => {
  const [, t] = useLanguage()
  const { width } = useWindowSize()
  const wide = typeof width === 'number' && width >= SIDE_BY_SIDE_WIDTH
  const copyApi = useCopyCode()
  const now = useMemo(() => new Date(), [])
  const root = useRef(null)
  const [filter, setFilter] = useState('all')
  const [store, setStore] = useState('all')
  const [pickedId, setPickedId] = useState(null)
  const [refocus, setRefocus] = useState(null)

  // after "Remove" the button is gone: the focus goes to the offer's "Apply" button, which takes its place. It is not there
  // until the cart's offers are read again ("Checking your cart…"), so this looks at every render until it is; if the offer
  // can no longer be applied, the focus goes to the offer's own control, never to <body>
  useEffect(() => {
    if (refocus == null) return
    const apply = root.current?.querySelector(`[data-doc-control="promotion-apply"][data-offer="${refocus}"]`)
    const offer = view.offers.find((item) => sameId(item.id, refocus))
    if (!apply && offer && cartApi && offerCartStatus(offer, cartApi)?.kind === 'checking') return
    const target = apply || root.current?.querySelector(`li[data-id="${refocus}"] [data-doc-control="promotion-open"]`)
    target?.focus()
    setRefocus(null)
  })

  // the store menu is for a computer and for a page of several stores
  const stores = useMemo(() => {
    const seen = new Map()
    view.offers.forEach((offer) => businessesOf(offer).forEach((business) => seen.set(business.slug, business)))
    return [...seen.values()].sort((a, b) => String(a.name).localeCompare(String(b.name)))
  }, [view.offers])
  const showStores = wide && !view.singleStore && stores.length > 1
  const base = showStores && store !== 'all' ? view.offers.filter((offer) => businessesOf(offer).some((business) => business.slug === store)) : view.offers
  const counts = kindCounts(base)
  const list = filterByKind(base, filter)
  const { soon, rest } = splitByEnd(list, now)
  const flat = [...soon, ...rest]
  const selected = wide ? flat.find((offer) => sameId(offer.id, pickedId)) || flat[0] || null : null
  const openOne = !wide ? flat.find((offer) => sameId(offer.id, pickedId)) || null : null

  const forCart = cartApi
    ? view.offers
      .map((offer) => ({ offer, status: offerCartStatus(offer, cartApi) }))
      .filter((item) => item.status && item.status.kind !== 'other_store')
      .sort((a, b) => ['applied', 'ok', 'short'].indexOf(b.status.kind) - ['applied', 'ok', 'short'].indexOf(a.status.kind))
      .map((item) => item.offer)
    : []

  const announce = copyApi.message || (
    cartApi?.feedback?.ok
      ? (cartApi.feedback.action === 'apply' ? t('PROMO_APPLIED_ANNOUNCE', 'Offer applied to your cart') : t('PROMO_REMOVED_ANNOUNCE', 'Offer removed from your cart'))
      : ''
  )

  const pick = (offer) => setPickedId((current) => (!wide && sameId(current, offer.id) ? null : offer.id))
  const detail = (offer, headingLevel) => (
    <OfferDetail offer={offer} view={view} copyApi={copyApi} now={now} headingLevel={headingLevel}>
      {/* an offer in the cart's section has its control there: one control and one alert for each offer */}
      {cartApi && !forCart.some((item) => sameId(item.id, offer.id)) && <CartAction offer={offer} cartApi={cartApi} onRemoved={(item) => setRefocus(item.id)} />}
    </OfferDetail>
  )

  const filterLabels = {
    all: t('PROMO_FILTER_ALL', 'All'),
    auto: t('PROMO_FILTER_AUTO', 'Applied automatically'),
    code: t('PROMO_FILTER_CODE', 'With code')
  }

  const renderItems = (items) => (
    <CouponList>
      {items.map((offer) => (
        <li key={offer.id} data-id={offer.id}>
          <CouponCard
            offer={offer}
            view={view}
            now={now}
            wide={wide}
            chosen={wide ? sameId(selected?.id, offer.id) : sameId(openOne?.id, offer.id)}
            expanded={!wide && sameId(openOne?.id, offer.id)}
            applied={Boolean(cartApi) && offerCartStatus(offer, cartApi)?.kind === 'applied'}
            onPick={pick}
          >
            {!wide && sameId(openOne?.id, offer.id) && (
              <Expanded id={`promotion-detail-${offer.id}`} role='region' aria-label={t('PROMO_DETAILS_OF', 'Details of _offer_').replace('_offer_', offer.name)}>
                {detail(offer, 'h4')}
              </Expanded>
            )}
          </CouponCard>
        </li>
      ))}
    </CouponList>
  )

  return (
    <Root ref={root}>
      {cartApi && forCart.length > 0 && <CartPanel cartApi={cartApi} rows={forCart} onRemoved={(item) => setRefocus(item.id)} />}
      {view.total > 0 && !view.loading && (
        <Tools>
          <PromotionsSearch view={view} Container={ToolsSearch} />
          <Chips role='group' aria-label={t('PROMO_FILTER_LABEL', 'Filter offers')}>
            {OFFER_FILTERS.map((kind) => (
              <Chip
                key={kind}
                data-doc-control={`promotions-filter-${kind}`}
                selected={filter === kind}
                disabled={counts[kind] === 0 && filter !== kind}
                onClick={() => setFilter(kind)}
              >
                {`${filterLabels[kind]} (${counts[kind]})`}
              </Chip>
            ))}
          </Chips>
          {showStores && (
            <StoreFilter>
              <Select
                fullWidth
                aria-label={t('PROMO_STORE', 'Store')}
                value={store}
                onChange={setStore}
                options={[
                  { value: 'all', content: t('PROMO_ALL_STORES', 'All stores'), showOnSelected: `${t('PROMO_STORE', 'Store')}: ${t('PROMO_ALL_STORES', 'All stores')}` },
                  ...stores.map((business) => ({ value: business.slug, content: business.name, showOnSelected: `${t('PROMO_STORE', 'Store')}: ${business.name}` }))
                ]}
              />
            </StoreFilter>
          )}
        </Tools>
      )}
      <CopyAnnouncer message={announce} />
      {(view.searching || filter !== 'all' || store !== 'all') && flat.length > 0 && <ResultsCount count={flat.length} />}
      {view.results === 0
        ? <PromotionsState view={view} />
        : flat.length === 0
          ? (
            <NotFoundSource
              headingLevel='h2'
              variant='empty'
              icon='ticket'
              content={filter === 'auto' ? t('PROMO_NONE_AUTO', 'No offer applies by itself right now') : filter === 'code' ? t('PROMO_NONE_CODE', 'No offer has a code right now') : t('PROMO_NONE_IN_STORE', 'No offers at that store')}
              subtitle={t('PROMO_SEE_ALL_HELP', 'See all the offers that are available now.')}
              btnTitle={t('PROMO_SEE_ALL', 'See all')}
              onClickButton={() => { setFilter('all'); setStore('all') }}
            />
            )
          : (
            <Columns>
              <div>
                {soon.length > 0 && rest.length > 0
                  ? (
                    <>
                      <Section aria-labelledby='promotions-soon'>
                        <h2 id='promotions-soon'>{t('PROMO_ENDING_SOON', 'Ending this week')}</h2>
                        {renderItems(soon)}
                      </Section>
                      <Section aria-labelledby='promotions-more'>
                        <h2 id='promotions-more'>{t('PROMO_MORE_OFFERS', 'More offers')}</h2>
                        {renderItems(rest)}
                      </Section>
                    </>
                    )
                  : renderItems(flat)}
              </div>
              {wide && selected && (
                <Panel id='promotion-panel' aria-labelledby='promotion-panel-title'>
                  <h2 id='promotion-panel-title'>{selected.name}</h2>
                  {detail(selected, 'h3')}
                </Panel>
              )}
            </Columns>
            )}
    </Root>
  )
}

const CouponPromotions = ({ view }) => (
  <CartOffers businessSlug={view.businessSlug}>
    {(cartApi) => <CouponView view={view} cartApi={cartApi} />}
  </CartOffers>
)

export default CouponPromotions
