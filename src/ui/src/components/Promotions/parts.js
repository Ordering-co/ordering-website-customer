import React from 'react'
import { useTheme } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { Avatar } from '~ui/src/design-system/components/Avatar'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { NotFoundSource } from '~ui/src/components/NotFoundSource'
import { SearchField as ScreenSearch } from '~ui/src/components/SearchScreen'
import { matchesTerm } from '~ui/src/components/SearchScreen/match'
import { getTraduction } from '~ui/utils'
import { businessLogoPlaceholder } from '~/utils/themeTokens'
import {
  businessesOf,
  conditionLines,
  endsIn,
  endsText,
  filterOffers,
  isUrgent,
  offerCode,
  offerValue,
  storesText,
  validityText
} from './offerFacts'
import { SearchBarContainer } from './styles'
import {
  CodeRow,
  CodeText,
  Description,
  Detail,
  DetailHeading,
  DetailImage,
  EndLine,
  Facts,
  Hint,
  LiveRegion,
  Phrase,
  Stack,
  StackItem,
  StoreList,
  StoreName,
  StoreRow,
  StoresRow,
  TouchSearch,
  Value,
  ValueNote
} from './partsStyles'

// The logo of a store, or the theme's placeholder (visibility business.dummy_logo), or its first letter
const storeLogo = (theme, business) => business?.logo || businessLogoPlaceholder(theme) || undefined

export const StoreAvatar = ({ business, size = 'sm' }) => {
  const theme = useTheme()
  return <Avatar src={storeLogo(theme, business)} size={size} fallback={String(business?.name || '?').trim().charAt(0).toUpperCase()} />
}

// Up to three logos and where the offer works in one line ("Fast Bite and 9 more stores"); `as='span'` inside a button
export const StoresLine = ({ offer, as }) => {
  const [, t] = useLanguage()
  const stores = businessesOf(offer)
  if (!stores.length) return null
  return (
    <StoresRow as={as} data-doc-section='promotion-stores'>
      <Stack aria-hidden='true'>
        {stores.slice(0, 3).map((business) => <StackItem key={business.id}><StoreAvatar business={business} /></StackItem>)}
      </Stack>
      <span>{storesText(offer, { t })}</span>
    </StoresRow>
  )
}

// "Ends in 6 days" (red when it is today or tomorrow), or nothing for an offer with no end date
export const EndsLine = ({ offer, now, as }) => {
  const [, t] = useLanguage()
  const [{ parseDate }] = useUtils()
  const ends = endsIn(offer?.end, now)
  if (!ends) return null
  return (
    <EndLine as={as} $urgent={isUrgent(ends)} data-doc-section='promotion-ends'>
      <Icon name='clock' aria-hidden='true' />
      <span>{endsText(ends, { t, parseDate, end: offer.end })}</span>
    </EndLine>
  )
}

// The offer's value first, and what it comes off of
export const OfferValue = ({ offer, size }) => {
  const [, t] = useLanguage()
  const [{ parsePrice }] = useUtils()
  const value = offerValue(offer, { t, parsePrice })
  return (
    <span data-doc-section='promotion-value'>
      <Value $size={size}>{value.text}</Value>
      {value.note && <ValueNote>{value.note}</ValueNote>}
    </span>
  )
}

// Copy the code: it says "Copied" for a moment, and a live region says it to a screen reader (LiveRegion, in the page)
export const CopyButton = ({ code, copyApi, appearance = 'outline', size = 'sm', fullWidth }) => {
  const [, t] = useLanguage()
  const copied = copyApi.copied === code
  const failed = copyApi.failed === code
  return (
    <Button
      type='button'
      data-doc-control='promotion-copy'
      color='primary'
      appearance={appearance}
      size={size}
      fullWidth={fullWidth}
      aria-label={copied ? t('PROMO_CODE_COPIED', 'Code _code_ copied').replace('_code_', code) : t('PROMO_COPY_CODE', 'Copy code _code_').replace('_code_', code)}
      onClick={() => copyApi.copy(code)}
    >
      {copied && <Icon name='check' aria-hidden='true' />}
      <span>{copied ? t('PROMO_COPIED', 'Copied') : failed ? t('PROMO_COPY_FAILED', "Couldn't copy") : t('PROMO_COPY', 'Copy')}</span>
    </Button>
  )
}

export const CodeBlock = ({ code, copyApi, ...props }) => (
  <CodeRow data-doc-section='promotion-code'>
    <CodeText>{code}</CodeText>
    <CopyButton code={code} copyApi={copyApi} {...props} />
  </CodeRow>
)

export const CopyAnnouncer = ({ message }) => <LiveRegion role='status'>{message}</LiveRegion>

// The offer's own page: what it is worth, its code, its conditions, when it ends and the stores that honor it. `children`
// go after the conditions (the coupon design puts the cart's button there). The page's visibility keys cut it
// (image, description, expiry) and a page of one store has no list of stores.
export const OfferDetail = ({ offer, view, copyApi, now, headingLevel = 'h3', children }) => {
  const [, t] = useLanguage()
  const [{ parsePrice, parseDate }] = useUtils()
  const code = offerCode(offer)
  const value = offerValue(offer, { t, parsePrice })
  const validity = view.show.expires ? validityText(offer, { t, parseDate, now }) : ''
  const stores = view.singleStore ? [] : businessesOf(offer)
  return (
    <Detail data-doc-section='promotion-details'>
      {view.show.image && offer.image && <DetailImage aria-hidden='true' style={{ backgroundImage: `url("${offer.image}")` }} />}
      <Phrase>
        <Value as='strong' $size='lg'>{value.text}</Value>
        {value.note && <span>{value.note}</span>}
      </Phrase>
      {view.show.description && offer.description && <Description>{offer.description}</Description>}
      {code
        ? <CodeBlock code={code} copyApi={copyApi} size='md' />
        : (
          <Hint>
            <Icon name='check' aria-hidden='true' /> {t('PROMO_AUTO_NOTE', 'Applied automatically at checkout when your order meets the conditions.')}
          </Hint>
          )}
      <DetailHeading as={headingLevel}>{t('PROMO_CONDITIONS', 'Conditions')}</DetailHeading>
      <Facts>
        {conditionLines(offer, { t, parsePrice }).map((line) => <li key={line.key}>{line.text}</li>)}
      </Facts>
      {validity && (
        <EndLine>
          <Icon name='clock' aria-hidden='true' />
          <span>{validity}</span>
        </EndLine>
      )}
      {children}
      {stores.length > 0 && (
        <>
          <DetailHeading as={headingLevel}>{t('PROMO_WHERE_TO_USE', 'Where to use it')}</DetailHeading>
          <StoreList>
            {stores.map((business) => (
              <StoreRow key={business.id}>
                <StoreAvatar business={business} size='md' />
                <StoreName>{business.name}</StoreName>
                <Button
                  type='button'
                  data-doc-control='promotion-open-business'
                  appearance='outline'
                  color='primary'
                  size='sm'
                  aria-label={t('PROMO_ORDER_HERE_AT', 'Order here at _store_').replace('_store_', business.name)}
                  onClick={() => view.orderHere(offer, business, copyApi)}
                >
                  {t('PROMO_ORDER_HERE', 'Order here')}
                </Button>
              </StoreRow>
            ))}
          </StoreList>
        </>
      )}
    </Detail>
  )
}

// The page when there is nothing to list: it failed (retry in place), it has no offers (a way out) or the search found none
export const PromotionsState = ({ view }) => {
  const [, t] = useLanguage()
  // what the server said, in the customer's language (the first message), under our own words
  const said = [].concat(view.error ?? []).find((message) => typeof message === 'string' && message)
  const reason = getTraduction(said)
  if (view.error) {
    return (
      <NotFoundSource
        headingLevel='h2'
        icon='ticket'
        content={t('PROMO_LOAD_ERROR', "We couldn't load the offers")}
        statusMessage={reason || said || t('PROMO_LOAD_ERROR_HELP', 'Check your connection and try again.')}
        btnTitle={t('RETRY', 'Retry')}
        onClickButton={view.retry}
      />
    )
  }
  if (view.searching && !view.results) {
    return (
      <NotFoundSource
        headingLevel='h2'
        variant='empty'
        icon='search'
        content={t('NO_PROMOTIONS_MATCH_SEARCH', 'No promotions match your search')}
        subtitle={view.singleStore
          ? t('PROMO_TRY_OTHER_NAME', 'Try another offer name.')
          : t('PROMO_TRY_OTHER_NAME_OR_STORE', 'Try another offer or store name.')}
        btnTitle={t('PROMO_CLEAR_SEARCH', 'Clear search')}
        onClickButton={view.clearSearch}
      />
    )
  }
  if (!view.total) {
    return (
      <NotFoundSource
        headingLevel='h2'
        variant='empty'
        icon='ticket'
        content={t('NO_PROMOTIONS_AVAILABLE', 'No promotions available right now')}
        subtitle={t('NO_PROMOTIONS_AVAILABLE_DESC', 'Check back later for new offers in your area.')}
        btnTitle={view.singleStore ? undefined : t('PROMO_BROWSE_STORES', 'Browse stores')}
        onClickButton={view.singleStore ? undefined : view.browseStores}
      />
    )
  }
  return null
}

// The search field of the page (pages.promotions section `search`): by offer name or store name. It opens the search screen
// : the offers and stores that match are its suggestions, and the page's offers narrow when the customer
// searches. `view.searchValue` is the search applied; its X (and "Clear search") take it away.
const SearchField = ({ view, placeholder }) => {
  const [, t] = useLanguage()
  const offers = view.allOffers || []
  const suggest = (term) => {
    const stores = view.singleStore ? [] : offers.flatMap(businessesOf).filter((store, at, all) => all.findIndex((other) => other.id === store.id) === at && matchesTerm(store.name, term))
    return [
      { title: t('OFFERS', 'Offers'), items: offers.filter((offer) => matchesTerm(offer?.name, term)).map((offer) => ({ key: `offer-${offer.id}`, label: offer.name, icon: 'ticket', term: offer.name })) },
      { title: t('SEARCH_GROUP_STORES', 'Stores'), items: stores.map((store) => ({ key: `store-${store.id}`, label: store.name, image: store.logo, imageDark: store.logo_dark, storeLogo: true, icon: 'store', term: store.name })) }
    ]
  }
  return (
    <TouchSearch>
      <ScreenSearch
        scope={view.singleStore ? `promotions:${view.businessSlug}` : 'promotions'}
        dataDocControl='promotions-search-field'
        search={view.searchValue}
        onSearch={view.onSearch}
        placeholder={placeholder}
        suggest={suggest}
        count={(term) => filterOffers(offers, term, { withStores: !view.singleStore }).length}
      />
    </TouchSearch>
  )
}

export const PromotionsSearch = ({ view, Container = SearchBarContainer }) => {
  const [, t] = useLanguage()
  if (view.loading || !view.total || !view.show.search) return null
  return (
    <Container data-doc-control='promotions-search'>
      <SearchField view={view} placeholder={view.singleStore ? t('SEARCH_PROMOTION', 'Search promotion') : t('PROMO_SEARCH_BY_STORE', 'Search by offer or store')} />
    </Container>
  )
}

// How many offers show now, said to a screen reader when the search or a filter changes them
export const ResultsCount = ({ count }) => {
  const [, t] = useLanguage()
  return (
    <LiveRegion role='status'>
      {count === 1 ? t('PROMO_RESULTS_ONE', '1 offer') : t('PROMO_RESULTS_MANY', '_count_ offers').replace('_count_', String(count))}
    </LiveRegion>
  )
}
