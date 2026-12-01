import React, { useState } from 'react'
import { useTheme } from 'styled-components'
import Skeleton from 'react-loading-skeleton'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useSession } from '~components/contexts/SessionContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { SingleProductCard as SingleProductCardController } from '~components/components/SingleProductCard'
import { Button } from '~ui/src/design-system/components/Button'
import { Chip } from '~ui/src/design-system/components/Chip'
import { Choice } from '~ui/src/design-system/components/Choice'
import { Icon } from '~ui/src/design-system/components/Icon'
import { Popover, PopoverContent, PopoverTrigger } from '~ui/src/design-system/components/Popover'
import { Radio, RadioGroup } from '~ui/src/design-system/components/Radio'
import { DialogOverlay } from '~ui/src/components/Overlay/overlays'
import { LoginForm } from '~ui/src/components/LoginForm'
import { useAuthEntry } from '~ui/src/components/AuthPage/authAccess'
import { AUTH_WINDOW_WIDTH } from '~ui/src/components/LoginForm/authWindow'
import { themeHidden, themeVisible } from '~/utils/themeVisibility'
import { entityLogo } from '~/utils/siteBranding'
import { StoreRow } from '~ui/src/components/BusinessesListing/layouts/OriginalBusinessesListing/ListLayout/StoreRow'
import { useDishLink } from '~ui/src/components/BusinessesListing/layouts/OriginalBusinessesListing/dishLink'
import { LoadMore } from '~ui/src/components/BusinessesListing/layouts/OriginalBusinessesListing/LoadMore'
import { Rows, RowItem } from '~ui/src/components/BusinessesListing/layouts/OriginalBusinessesListing/ListLayout/styles'
import { businessFee, businessMinutes, formatMinutes } from '~ui/src/components/BusinessesListing/layouts/OriginalBusinessesListing/listModel'
import { Marked } from './SearchField'
import { DishBox, DishHeart, DishStrip, MenuLabel, Section, SectionHead, SrOnly, State, StoreBlock, TypeGrid } from '../searchStyles'
import { cssUrl, withValue } from '../searchModel'

/* ---------- a dish ---------- */

// The heart of a dish: the submodule's product controller does the request (`handleFavoriteProduct`); a guest gets the login
const DishHeartUI = ({ product, handleFavoriteProduct, label }) => {
  const [, t] = useLanguage()
  const [{ auth }] = useSession()
  const { openAuth } = useAuthEntry()
  const [login, setLogin] = useState(false)
  return (
    <>
      <Button
        favorite
        aria-pressed={!!product.favorite}
        aria-label={`${t('FAVORITE', 'Favorite')}: ${label}`}
        onClick={() => (auth ? handleFavoriteProduct(!product.favorite) : (openAuth('login') || setLogin(true)))}
      >
        <Icon name={product.favorite ? 'heartFilled' : 'heartOutline'} aria-hidden='true' />
      </Button>
      {login && (
        <DialogOverlay open onClose={() => setLogin(false)} width={AUTH_WINDOW_WIDTH}>
          <LoginForm handleSuccessLogin={(user) => user && setLogin(false)} useLoginByCellphone isPopup />
        </DialogOverlay>
      )}
    </>
  )
}

const DishFavorite = ({ m, business, dish }) => {
  const theme = useTheme()
  if (themeHidden(theme, 'product.favorite')) return null
  return (
    <DishHeart>
      <SingleProductCardController
        product={{ id: dish.id, favorite: dish.favorite }}
        handleUpdateProducts={(productId, changes) => m.handleUpdateProducts?.(productId, dish.categoryId, business.id, changes)}
        label={dish.name}
        UIComponent={DishHeartUI}
      />
    </DishHeart>
  )
}

// What a customer wants to know of the store that sells a dish: how long and how much to bring it
const storeFigures = (m, business, parsePrice) => {
  const { t, delivery, show } = m
  const minutes = show.time ? businessMinutes(business, delivery) : null
  const fee = show.fee && delivery ? businessFee(business) : null
  return [
    minutes ? formatMinutes(minutes, { min: t('TIME_MIN', 'min'), hour: t('TIME_HOUR', 'h') }) : null,
    fee === 0 ? t('FREE_DELIVERY', 'Free delivery') : fee > 0 ? withValue(t('LISTING_DELIVERY_FEE', 'Delivery _fee_'), 'fee', parsePrice(fee)) : null
  ].filter(Boolean)
}

/**
 * A dish: photo, name, price and, in the grid, the store that sells it. The name is the link of the whole card and opens
 * the store at that dish (the site's product address). The heart is the product's (`product.favorite` of the theme).
 */
export const DishCard = ({ m, business, dish, term, showStore }) => {
  const theme = useTheme()
  const [, t] = useLanguage()
  const [{ parsePrice, optimizeImage }] = useUtils()
  const link = useDishLink()
  const figures = showStore ? storeFigures(m, business, parsePrice) : []
  const storeLogo = entityLogo(theme, business)
  const open = (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button) return
    event.preventDefault()
    if (dish.categoryId == null) m.onBusinessClick(business)
    else link.open(business, dish)
  }
  return (
    <DishBox $soldOut={dish.soldOut} data-doc-section='business-search-dish'>
      {dish.image
        ? <span className='photo' style={{ backgroundImage: cssUrl(optimizeImage ? optimizeImage(dish.image, 'h_300,c_limit') : dish.image) }} aria-hidden='true' />
        : <span className='photo' aria-hidden='true' />}
      <DishFavorite m={m} business={business} dish={dish} />
      <div className='body'>
        <h3>
          <a href={dish.categoryId == null ? undefined : link.href(business, dish)} onClick={open}>
            <Marked text={dish.name} term={term} />
          </a>
        </h3>
        {dish.price !== null && (
          <p className='price'>
            {parsePrice(dish.price)}
            {dish.regularPrice !== null && <s>{parsePrice(dish.regularPrice)}</s>}
          </p>
        )}
        {dish.soldOut && <p className='shop'>{t('SOLD_OUT', 'Sold out')}</p>}
        {showStore && (
          <p className='shop'>
            {storeLogo.src && themeVisible(theme, 'product_search.logo') && <span className='logo' data-logo-plate={storeLogo.plate || undefined} style={{ backgroundImage: cssUrl(optimizeImage ? optimizeImage(storeLogo.src, 'h_100,c_limit') : storeLogo.src) }} aria-hidden='true' />}
            <span>{business.name}</span>
            {figures.length > 0 && <span>{figures.join(' · ')}</span>}
          </p>
        )}
      </div>
    </DishBox>
  )
}

/* ---------- a store (the row of the store list) ---------- */

export const Store = ({ m, business, nameAs = 'h3' }) => {
  const theme = useTheme()
  return (
    <StoreRow
      business={business}
      variant='row'
      nameAs={nameAs}
      delivery={m.delivery}
      show={m.show}
      showFeatured={themeVisible(theme, 'business_card.featured')}
      businessUrlTemplate={m.businessUrlTemplate}
      handleCustomClick={m.onBusinessClick}
      onSchedule={m.onPreorder}
      handleUpdateBusinessList={m.handleUpdateBusinessList}
    />
  )
}

/**
 * The stores of the results in rows: each one once, the open ones first and, after them, the closed ones under their own
 * title. With `withDishes` (design `classic`) the dishes that matched go under their store: three to see and "See all N in
 * the store"; a store that matched by its name or type and has no such dish shows three of its menu, said so.
 */
export const StoreList = ({ m, entries, withDishes = false, nameAs = 'h3' }) => {
  const { t, term, full } = m
  const open = entries.filter((entry) => m.view.open.includes(entry))
  const closed = entries.filter((entry) => m.view.closed.includes(entry))
  const block = (entry) => {
    const dishes = withDishes && full ? (entry.direct.length ? entry.direct : entry.menu) : []
    const visible = dishes.slice(0, 3)
    return (
      <StoreBlock key={entry.business.id}>
        <Store m={m} business={entry.business} nameAs={nameAs} />
        {visible.length > 0 && (
          <>
            {!entry.direct.length && <MenuLabel>{t('SEARCH_PAGE_FROM_MENU', 'From the menu')}</MenuLabel>}
            <DishStrip role='group' aria-label={withValue(t('SEARCH_PAGE_DISHES_IN', 'Dishes in _store_'), 'store', entry.business.name)}>
              {visible.map((dish) => <DishCard key={dish.id} m={m} business={entry.business} dish={dish} term={entry.direct.length ? term : ''} />)}
              {entry.direct.length > visible.length && (
                <Button appearance='outline' color='neutral' onClick={() => m.onBusinessClick(entry.business)}>
                  {withValue(t('SEARCH_PAGE_SEE_ALL_IN_STORE', 'See all _count_ in the store'), 'count', entry.direct.length)}
                </Button>
              )}
            </DishStrip>
          </>
        )}
      </StoreBlock>
    )
  }
  const plain = (entry) => <RowItem key={entry.business.id}><Store m={m} business={entry.business} nameAs={nameAs} /></RowItem>
  return (
    <>
      {open.length > 0 && (withDishes ? <div>{open.map(block)}</div> : <Rows data-doc-section='business-search-results'>{open.map(plain)}</Rows>)}
      {closed.length > 0 && (
        <Section>
          <SectionHead>
            <h3>{`${t('LISTING_CLOSED_NOW', 'Closed now')} · ${closed.length}`}</h3>
            <p>{t('ORDER_FOR_LATER_DESC', 'Closed right now. Schedule your order for when they open.')}</p>
          </SectionHead>
          {withDishes ? <div>{closed.map(block)}</div> : <Rows>{closed.map(plain)}</Rows>}
        </Section>
      )}
    </>
  )
}

export const MoreStores = ({ m }) => (
  <LoadMore shown={m.view.entries.length} total={m.paginationProps?.totalItems} hasMore={m.hasMore} loading={m.isLoadingMore} onLoadMore={m.loadMore} />
)

/* ---------- states ---------- */

const TypeButtons = ({ m }) => (
  <TypeGrid>
    {m.popular.slice(0, 4).map((type) => (
      <Chip key={type.id} onClick={() => m.pickType(type)}>{typeLabel(m.t, type)}</Chip>
    ))}
  </TypeGrid>
)

export const typeLabel = (t, type) => t(`BUSINESS_TYPE_${String(type.name).replace(/\s/g, '_').toUpperCase()}`, type.name)

/**
 * Nothing for this search or these filters: what was searched, and the way out. The address is blamed only when there is no
 * term and no filter at all (the last branch), the one case where it can be the reason; a term or a filter never says it.
 */
export const EmptyState = ({ m }) => {
  const { t, full, inputTerm, anyFilter, clearSearch, clearFilters, popular } = m
  const word = inputTerm.trim()
  return (
    <State data-doc-state='empty'>
      <Icon name='searchOutline' aria-hidden='true' />
      {full || word
        ? (
          <>
            <h2>{withValue(t('SEARCH_PAGE_NOT_FOUND_TITLE', 'We couldn’t find “_term_”'), 'term', word)}</h2>
            <p>{t('SEARCH_PAGE_NOT_FOUND_TEXT', 'Check the spelling, try another word or remove the filters.')}</p>
          </>
          )
        : anyFilter
          ? (
            <>
              <h2>{t('SEARCH_PAGE_NO_FILTER_MATCH_TITLE', 'No store matches these filters')}</h2>
              <p>{t('SEARCH_PAGE_NO_FILTER_MATCH_TEXT', 'Try fewer filters.')}</p>
            </>
            )
          : (
            <>
              <h2>{t('NO_BUSINESSES_AVAILABLE', 'No businesses available at this address')}</h2>
              <p>{t('NO_BUSINESSES_AVAILABLE_DESC', 'Try changing your address or filters.')}</p>
            </>
            )}
      <div className='actions'>
        {word && <Button onClick={clearSearch}>{t('SEARCH_PAGE_CLEAR_SEARCH', 'Clear search')}</Button>}
        {anyFilter && <Button appearance='outline' color='neutral' onClick={clearFilters}>{t('CLEAR_FILTERS', 'Clear filters')}</Button>}
      </div>
      {popular.length > 0 && (
        <>
          <h3>{t('SEARCH_PAGE_TRY_TYPES', 'Try a popular type')}</h3>
          <TypeButtons m={m} />
        </>
      )}
    </State>
  )
}

/** The search failed: what happened in plain words (never the API's text) and a way to try again in place */
export const ErrorState = ({ m }) => (
  <State role='alert' data-doc-state='error'>
    <Icon name='wifiOff' aria-hidden='true' />
    <h2>{m.t('SEARCH_PAGE_ERROR_TITLE', 'We couldn’t load the results')}</h2>
    <p>{m.t('SEARCH_PAGE_ERROR_TEXT', 'Check your connection and try again.')}</p>
    <div className='actions'><Button onClick={m.retry}>{m.t('RETRY', 'Retry')}</Button></div>
  </State>
)

/** Rows of the final layout while the first answer comes; a dish grid too when the design has one */
export const ListSkeleton = ({ m, grid = false }) => (
  <div aria-busy='true' data-doc-state='loading'>
    <SrOnly role='status'>{m.t('LOADING', 'Loading')}</SrOnly>
    {grid && <Skeleton height='8em' count={2} style={{ marginBottom: '0.75em' }} />}
    <Skeleton height='4em' count={4} style={{ marginBottom: '0.75em' }} />
  </div>
)

/* ---------- controls ---------- */

/** List or map: one choice, said by both words (a segmented control, arrows move over it) */
export const ViewToggle = ({ m }) => (
  <RadioGroup segmented size='sm' aria-label={m.t('SEARCH_PAGE_VIEW_LABEL', 'View')} value={m.isShowMap ? 'map' : 'list'} onValueChange={m.setView}>
    <Radio appearance='segment' value='list' label={m.t('SEARCH_PAGE_VIEW_LIST', 'List')} />
    <Radio appearance='segment' value='map' label={m.t('SEARCH_PAGE_VIEW_MAP', 'Map')} />
  </RadioGroup>
)

export const sortLabels = (t, delivery) => ({
  rec: t('LISTING_SORT_RECOMMENDED', 'Recommended'),
  fast: delivery ? t('DELIVERY_TIME', 'Delivery time') : t('PICKUP_TIME', 'Pickup time'),
  near: t('SEARCH_PAGE_SORT_NEAR', 'Nearest'),
  price: t('SEARCH_PAGE_SORT_PRICE', 'Price: low to high')
})

/** The order as a menu: the chip says the current one; the options are a radio list */
export const SortMenu = ({ m, withPrice = false }) => {
  const [open, setOpen] = useState(false)
  const labels = sortLabels(m.t, m.delivery)
  const keys = withPrice ? ['rec', 'price', 'fast', 'near'] : ['rec', 'fast', 'near']
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={(
          <Chip variant='content' selected={m.sort !== 'rec'} suffix={<Icon name='chevronDown' aria-hidden='true' />} data-doc-control='business-search-sort'>
            {withValue(m.t('SEARCH_PAGE_SORT_VALUE', 'Sort: _value_'), 'value', labels[m.sort] || labels.rec)}
          </Chip>
        )}
      />
      <PopoverContent align='start' aria-label={m.t('SORT_BY', 'Sort By')}>
        <RadioGroup aria-label={m.t('SORT_BY', 'Sort By')} value={keys.includes(m.sort) ? m.sort : 'rec'} onValueChange={(value) => { m.changeSort(value); setOpen(false) }}>
          {keys.map((key) => <Choice key={key} type='radio' value={key} title={labels[key]} />)}
        </RadioGroup>
      </PopoverContent>
    </Popover>
  )
}
