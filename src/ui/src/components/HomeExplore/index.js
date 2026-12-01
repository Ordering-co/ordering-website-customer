import React, { useEffect, useRef, useState } from 'react'
import Skeleton from 'react-loading-skeleton'
import 'react-loading-skeleton/dist/skeleton.css'
import { useTheme } from 'styled-components'

import { BusinessTypeFilter as BusinessTypeFilterController } from '~components/components/BusinessTypeFilter'
import { BusinessList as BusinessListController } from '~components/components/BusinessList'
import { useApi } from '~components/contexts/ApiContext'
import { useEvent } from '~components/contexts/EventContext'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useOrder } from '~components/contexts/OrderContext'
import { useSession } from '~components/contexts/SessionContext'
import { useSite } from '~components/contexts/SiteContext'
import { useUtils } from '~components/contexts/UtilsContext'

import { Button } from '~ui/src/design-system/components/Button'
import { BusinessTypeTileButton } from '~ui/src/design-system/components/ButtonAppearances'
import { businessTypeImage, typeInitials } from '~ui/src/components/BusinessTypes'
import { HomeReorder, lastOrder, orderFacts } from '~ui/src/components/HomeReorder'
import { LazyAddressSheet } from '~ui/src/components/AddressSheet/LazyAddressSheet'
import { useAddressGate } from '~ui/src/components/AddressSheet/useAddressGate'
import { AuthDialog } from '~ui/src/components/HomeHero/AuthDialog'
import { useAuthEntry } from '~ui/src/components/AuthPage/authAccess'
import { useWindowSize } from '~ui/hooks/useWindowSize'
import { usePageSections } from '~ui/hooks/usePageSections'
import { entityLogo } from '~/utils/siteBranding'
import { franchiseSlug } from '~/utils/siteSettings'
import { themeControlHeight } from '~/utils/themeTokens'
import settings from '../../../../config'
import { checkSiteUrl } from '~ui/utils'
import { labelFromApi } from '~ui/utils/labelFromApi'

import { ExploreHeader } from './ExploreHeader'
import {
  ExploreRoot, Wrap, TypesBlock, TypeGrid, TileFace, TilePicture, TileName, MoreRow,
  Block, BlockHead, ReorderCard, ReorderError, Logo, StoreCards, StoreCard, StoreCover, StoreBody, StoreHead, Dishes, DishFace
} from './styles'

// a phone shows the first six types (3 x 2) and a button for the rest; from this width all of them
const WIDE_FROM = 768
const PHONE_TYPES = 6
// stores with dishes: three on a phone, four from a wide screen
const PHONE_STORES = 3
const WIDE_STORES = 4
const DISHES_PER_STORE = 3
const DEFAULT_STORE_URL = '/store/:business_slug'
const DEFAULT_PRODUCT_URL = '/store/:business_slug?category=:category_id&product=:product_id'
const FEATURED_FIELDS = ['id', 'name', 'header', 'logo', 'logo_dark', 'types', 'slug', 'open', 'featured', 'reviews', 'delivery_price', 'delivery_time', 'pickup_time', 'enabled', 'disabled_reason', 'schedule', 'timezone', 'today', 'location', 'distance']

// ---------------------------------------------------------------------------
// The mosaic of store types
// ---------------------------------------------------------------------------
const TypePicture = ({ type, label }) => {
  const src = businessTypeImage(type)
  const [failed, setFailed] = useState(null)
  return (
    <TilePicture aria-hidden='true'>
      {src && failed !== src
        ? <img src={src} alt='' loading='lazy' decoding='async' draggable={false} onError={() => setFailed(src)} />
        : typeInitials(label)}
    </TilePicture>
  )
}

// A placeholder that fills the box of what it stands for (a picture, a logo, a cover): the box keeps its own size
const FILL = { position: 'absolute', inset: 0, width: '100%', height: '100%', borderRadius: 0 }

// The mosaic while the types load: the tiles of the real one (a picture and two lines of name) and, on a phone, the
// button for the rest
const TypesSkeleton = ({ wide }) => {
  const theme = useTheme()
  return (
    <TypesBlock aria-busy='true' data-doc-section='website-home-explore-types'>
      <TypeGrid aria-hidden='true'>
        {Array.from({ length: wide ? 16 : PHONE_TYPES }, (_, i) => (
          <li key={i}>
            <TileFace>
              <TilePicture><Skeleton inline style={FILL} /></TilePicture>
              <TileName><Skeleton inline width='80%' count={1.6} style={{ marginInline: 'auto' }} /></TileName>
            </TileFace>
          </li>
        ))}
      </TypeGrid>
      {!wide && <MoreRow aria-hidden='true'><Skeleton inline height={themeControlHeight(theme, 'button', 'md')} /></MoreRow>}
    </TypesBlock>
  )
}

const TypesMosaicUI = ({ typesState, onPick }) => {
  const [, t] = useLanguage()
  const { width } = useWindowSize()
  const [all, setAll] = useState(false)
  const wide = width >= WIDE_FROM
  const types = (typesState.types || []).filter((type) => type.enabled)

  if (typesState.loading) return <TypesSkeleton wide={wide} />
  // with no type to offer (none at the address, or the request failed) the mosaic draws nothing: the address and the stores below remain
  if (typesState.error || types.length === 0) return null

  const shown = wide || all ? types : types.slice(0, PHONE_TYPES)
  return (
    <TypesBlock aria-label={t('HOME_EXPLORE_TYPES_LABEL', 'Store types')} data-doc-section='website-home-explore-types'>
      <TypeGrid>
        {shown.map((type) => {
          const label = labelFromApi(t, type.name, `BUSINESS_TYPE_${type.name}`)
          return (
            <li key={type.id}>
              <BusinessTypeTileButton onClick={() => onPick(type.id)}>
                <TileFace>
                  <TypePicture type={type} label={label} />
                  <TileName>{label}</TileName>
                </TileFace>
              </BusinessTypeTileButton>
            </li>
          )
        })}
      </TypeGrid>
      {!wide && types.length > PHONE_TYPES && (
        <MoreRow>
          <Button appearance='outline' color='neutral' aria-expanded={all} onClick={() => setAll(!all)}>
            {all
              ? t('HOME_EXPLORE_FEWER_TYPES', 'Show fewer')
              : t('HOME_EXPLORE_ALL_TYPES', 'See all _N_ types').replace('_N_', String(types.length))}
          </Button>
        </MoreRow>
      )}
    </TypesBlock>
  )
}

// The store's logo for the surface it is on (logo_dark, or logo on its plate), else its initials
const StoreLogoImage = ({ store }) => {
  const [{ optimizeImage }] = useUtils()
  const logo = entityLogo(useTheme(), store)
  return logo.src
    ? <img src={optimizeImage(logo.src, 'h_80,c_limit')} data-logo-plate={logo.plate || undefined} alt='' loading='lazy' />
    : typeInitials(store.name)
}

// ---------------------------------------------------------------------------
// Order again: the last completed order, repeated with one press
// ---------------------------------------------------------------------------
const ReorderUI = ({ orderList, handleReorder, reorderState }) => {
  const [, t] = useLanguage()
  const [{ parsePrice }] = useUtils()
  const order = lastOrder(orderList)
  if (!order) return null
  const business = order.business || {}
  const { items, total } = orderFacts(order)
  const facts = [
    items ? t('HOME_EXPLORE_REORDER_ITEMS', '_N_ items').replace('_N_', String(items)) : null,
    total != null ? parsePrice(total) : null
  ].filter(Boolean).join(' · ')

  return (
    <Block aria-label={t('HOME_EXPLORE_REORDER_TITLE', 'Order again')} data-doc-section='website-home-explore-reorder'>
      <BlockHead><h2>{t('HOME_EXPLORE_REORDER_TITLE', 'Order again')}</h2></BlockHead>
      <ReorderCard>
        <Logo aria-hidden='true'>
          <StoreLogoImage store={business} />
        </Logo>
        <span className='reorder-text'>
          <b>{business.name}</b>
          {facts && <span>{facts}</span>}
        </span>
        <Button size='md' disabled={!!reorderState?.loading} loading={!!reorderState?.loading} onClick={() => handleReorder(order.id)}>
          {t('HOME_EXPLORE_REORDER_BUTTON', 'Repeat')}
        </Button>
      </ReorderCard>
      {reorderState?.error && !reorderState?.loading && (
        <ReorderError role='alert'>{t('HOME_NEARBY_REORDER_ERROR', 'We couldn’t repeat that order. Try again or choose a store below.')}</ReorderError>
      )}
    </Block>
  )
}

const Reorder = () => <HomeReorder UIComponent={ReorderUI} />

// ---------------------------------------------------------------------------
// Dishes of the featured stores: the stores the listing marks as featured (BusinessList controller) and, of each,
// its featured products (the store page's own query), else its first ones with a photo
// ---------------------------------------------------------------------------
const withPhoto = (products) => (Array.isArray(products) ? products.filter((product) => product?.images) : [])

const fetchDishes = async (ordering, storeId, type) => {
  const ask = async (where) => {
    let query = ordering.businesses(storeId).products().parameters({ type, page: 1, page_size: 12 })
    if (where) query = query.where(where)
    const { content } = await query.get()
    return content?.error ? [] : withPhoto(content?.result)
  }
  const featured = await ask({ conditions: [{ attribute: 'featured', value: { condition: '=', value: true } }], conector: 'AND' })
  return (featured.length ? featured : await ask()).slice(0, DISHES_PER_STORE)
}

const useDishes = (stores) => {
  const [ordering] = useApi()
  const [orderState] = useOrder()
  const [dishes, setDishes] = useState({})
  const asked = useRef(new Set())
  // only unmounting discards an answer: the list of stores changing while one is on its way must not lose it
  const mounted = useRef(true)
  const type = orderState?.options?.type || 1

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  useEffect(() => {
    stores.forEach((store) => {
      const key = `${type}:${store.id}`
      if (asked.current.has(key)) return
      asked.current.add(key)
      fetchDishes(ordering, store.id, type)
        .catch(() => [])
        .then((list) => mounted.current && setDishes((prev) => ({ ...prev, [store.id]: list })))
    })
  }, [type, stores.map((store) => store.id).join(',')])

  return dishes
}

const useStoreLinks = () => {
  const [events] = useEvent()
  const [{ site }] = useSite()
  return (store, dish) => {
    const storeUrl = checkSiteUrl(site?.business_url_template, DEFAULT_STORE_URL)
    const productUrl = checkSiteUrl(site?.product_url_template, DEFAULT_PRODUCT_URL)
    // a dish opens its product when the site uses the default addresses; otherwise its store
    if (dish?.category_id && storeUrl === DEFAULT_STORE_URL && productUrl === DEFAULT_PRODUCT_URL) {
      return events.emit('go_to_page', { page: 'product', params: { business_slug: store.slug }, search: `?category=${dish.category_id}&product=${dish.id}` })
    }
    if (storeUrl === DEFAULT_STORE_URL || storeUrl === '/:business_slug') {
      return events.emit('go_to_page', { page: 'business', params: { business_slug: store.slug } })
    }
    return events.emit('go_to_page', { page: 'business', search: `?${storeUrl.split('?')[1].replace(':business_slug', '')}${store.slug}` })
  }
}

// A featured store's card while its dishes load: the cover, the head and the three dishes of the real one
const StoreCardSkeleton = ({ wide }) => {
  const theme = useTheme()
  return (
    <StoreCard aria-hidden='true'>
      <StoreCover><Skeleton inline style={FILL} /></StoreCover>
      <StoreBody>
        <StoreHead>
          <Logo><Skeleton inline style={FILL} /></Logo>
          <span className='store-text'>
            <h3><Skeleton inline width='60%' /></h3>
            <span><Skeleton inline width='30%' /></span>
          </span>
          <Skeleton inline width='5em' height={themeControlHeight(theme, 'button', 'md')} />
        </StoreHead>
        <Dishes>
          {[0, 1, 2].map((dish) => (
            <li key={dish}>
              <DishFace>
                <span className='dish-picture'><Skeleton inline style={FILL} /></span>
                <span className='dish-name'><Skeleton inline width='90%' count={wide ? 1 : 1.6} /></span>
                <span className='dish-price'><Skeleton inline width='40%' /></span>
              </DishFace>
            </li>
          ))}
        </Dishes>
      </StoreBody>
    </StoreCard>
  )
}

const FeaturedUI = ({ businessesList, onAll }) => {
  const [, t] = useLanguage()
  const [{ parsePrice, optimizeImage }] = useUtils()
  const { width } = useWindowSize()
  const openStore = useStoreLinks()
  const candidates = (businessesList?.businesses || []).filter((store) => store.featured)
  const ordered = candidates.filter((store) => store.open).concat(candidates.filter((store) => !store.open)).slice(0, 8)
  const dishes = useDishes(ordered)
  const wanted = width >= WIDE_FROM ? WIDE_STORES : PHONE_STORES
  const settled = ordered.length > 0 && ordered.every((store) => dishes[store.id])
  const cards = ordered.filter((store) => dishes[store.id]?.length).slice(0, wanted)
  // the cards still to come: as many as the page shows (or the stores there are, once the list is known)
  const pending = settled ? 0 : Math.max(0, (businessesList?.loading ? wanted : Math.min(wanted, ordered.length)) - cards.length)

  // nothing to show: no featured store with dishes (or still none loaded and nothing asked)
  if (!businessesList?.loading && (ordered.length === 0 || (settled && cards.length === 0))) return null

  return (
    <Block aria-label={t('HOME_EXPLORE_DISHES_TITLE', 'Dishes from featured stores')} data-doc-section='website-home-explore-dishes'>
      <BlockHead>
        <h2>{t('HOME_EXPLORE_DISHES_TITLE', 'Dishes from featured stores')}</h2>
        <Button appearance='link' onClick={onAll}>{t('HOME_EXPLORE_ALL_STORES', 'See all stores')}</Button>
      </BlockHead>
      <StoreCards aria-busy={!settled || undefined}>
        {cards.map((store) => (
          <StoreCard key={store.id} $closed={store.open === false}>
            {store.header && <StoreCover aria-hidden='true' style={{ backgroundImage: `url("${optimizeImage(store.header, 'h_300,c_limit')}")` }} />}
            <StoreBody>
              <StoreHead>
                <Logo aria-hidden='true'>
                  <StoreLogoImage store={store} />
                </Logo>
                <span className='store-text'>
                  <h3>{store.name}</h3>
                  {store.open === false
                    ? <span>{t('HOME_EXPLORE_CLOSED_NOW', 'Closed now')}</span>
                    : store.reviews?.total > 0 && <span>{Number(store.reviews.total).toFixed(1)} ★</span>}
                </span>
                <Button appearance='link' onClick={() => openStore(store)} aria-label={t('HOME_EXPLORE_OPEN_STORE', 'Open _STORE_').replace('_STORE_', store.name)}>
                  {t('HOME_EXPLORE_VIEW_MENU', 'View menu')}
                </Button>
              </StoreHead>
              <Dishes>
                {dishes[store.id].map((dish) => (
                  <li key={dish.id}>
                    <BusinessTypeTileButton onClick={() => openStore(store, dish)} aria-label={`${dish.name}, ${parsePrice(dish.price)}, ${store.name}`}>
                      <DishFace>
                        <span className='dish-picture'><img src={optimizeImage(dish.images, 'h_200,c_limit')} alt='' loading='lazy' draggable={false} /></span>
                        <span className='dish-name'>{dish.name}</span>
                        <span className='dish-price'>{parsePrice(dish.price)}</span>
                      </DishFace>
                    </BusinessTypeTileButton>
                  </li>
                ))}
              </Dishes>
            </StoreBody>
          </StoreCard>
        ))}
        {/* keyed by the slot each holds: when cards arrive in the middle of the list the skeletons left stay where they are (a key per count would reuse the first one for the last slot, and the page sees it move) */}
        {Array.from({ length: pending }, (_, i) => <StoreCardSkeleton key={`skeleton-${cards.length + i}`} wide={width >= WIDE_FROM} />)}
      </StoreCards>
    </Block>
  )
}

const Featured = ({ onAll, customLocation, franchiseId }) => (
  <BusinessListController
    isFeatured
    customLocation={customLocation}
    franchiseId={franchiseId}
    avoidRefreshUserInfo
    propsToFetch={FEATURED_FIELDS}
    paginationSettings={{ initialPage: 1, pageSize: 8, controlType: 'infinity' }}
    onAll={onAll}
    UIComponent={FeaturedUI}
  />
)

/**
 * The "Explore by craving" home (`components.home_hero.base.template: explore`): the editorial head, a mosaic of the
 * store types with their photos (each leads to the listing filtered by it; without an address the address sheet asks
 * for it first), the last order to repeat (signed in) and dishes of the featured stores (once there is an address).
 */
const HomeExplore = ({ onFindBusiness, urlLocation, notificationState }) => {
  const theme = useTheme()
  const [{ auth }] = useSession()
  const { hasAddress, goToStores, sheetProps } = useAddressGate({ urlLocation })
  const { openAuth } = useAuthEntry()
  const [loginOpen, setLoginOpen] = useState(false)
  const { width } = useWindowSize()
  const { isVisible } = usePageSections('home')
  const phone = width < 576
  // a franchise's site shows that franchise's stores (as the listing does); the project's store types do not describe them
  const franchiseId = franchiseSlug(theme, settings)
  // the sign-in link is the home's "login_account" section: a theme that hides it has none
  const canLogin = phone && isVisible('login_account')

  return (
    <ExploreRoot data-doc-section='website-home-explore'>
      <Wrap>
        <ExploreHeader onFindBusiness={onFindBusiness} urlLocation={urlLocation} onLogin={canLogin ? () => { if (!openAuth('login')) setLoginOpen(true) } : undefined} />
        {!franchiseId && (
          <BusinessTypeFilterController
            hideAllCategory
            defaultBusinessType={null}
            onPick={(typeId) => goToStores(typeId)}
            UIComponent={TypesMosaicUI}
          />
        )}
        {auth && <Reorder />}
        {hasAddress && <Featured customLocation={urlLocation} franchiseId={franchiseId} onAll={() => onFindBusiness && onFindBusiness()} />}
      </Wrap>
      <LazyAddressSheet {...sheetProps} />
      {loginOpen && !auth && <AuthDialog open={loginOpen} onClose={() => setLoginOpen(false)} notificationState={notificationState} />}
    </ExploreRoot>
  )
}

export default HomeExplore
