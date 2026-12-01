import React, { useRef } from 'react'

import {
  Container,
  ItemListing,
  WrapperSearch
} from './styles'

import { CartStoresListing as StoresListingController } from '~components/components/CartStoresListing'
import { useOrder } from '~components/contexts/OrderContext'
import { useLanguage } from '~components/contexts/LanguageContext'

import { NotFoundSource } from '~ui/src/components/NotFoundSource'
import { BusinessController } from '~ui/src/components/BusinessController'
import { SearchField } from '~ui/src/components/SearchScreen'

const CartStoresListingUI = (props) => {
  const {
    searchValue,
    businessIdSelect,
    storesState,
    changeStoreState,
    handleChangeSearch,
    handleCartStoreChange
  } = props

  const [, t] = useLanguage()
  const [orderState] = useOrder()
  const businessId = Object.values(orderState.carts).find(_cart => _cart?.uuid === props.cartuuid)?.business_id ?? {}

  // the controller narrows `storesState.result` by the search: the stores to suggest are the ones it had without one
  const allStores = useRef([])
  if (!searchValue && storesState?.result?.length) allStores.current = storesState.result
  // as the controller matches: the store's name holds the term, with no care for case
  const matching = (term) => allStores.current.filter((store) => store?.name?.toLowerCase().includes(term.toLowerCase()))

  return (
    <Container>
      {!storesState?.loading && !storesState?.error && storesState?.result && (
        <>
          {(!(storesState?.error || !storesState?.result?.length) || searchValue) && (
            <WrapperSearch>
              <SearchField
                scope='cart-stores'
                dataDocControl='cart-stores-search'
                onSearch={handleChangeSearch}
                search={searchValue}
                placeholder={t('SEARCH_BUSINESSES', 'Search Businesses')}
                suggest={(term) => [{
                  title: t('SEARCH_GROUP_STORES', 'Stores'),
                  items: matching(term).map((store) => ({ key: store.id, label: store.name, image: store.logo, imageDark: store.logo_dark, storeLogo: true, icon: 'store', term: store.name }))
                }]}
                count={(term) => matching(term).length}
              />
            </WrapperSearch>
          )}
          <ItemListing>
            {storesState?.result.map(store => (
              <BusinessController
                key={store.id}
                isCartStore
                className='card'
                business={store}
                isSkeleton={changeStoreState.loading && businessIdSelect === store.id}
                orderType={orderState?.options?.type}
                disabledStoreBtn={(changeStoreState?.result?.business_id ?? businessId) === store.id}
                handleCartStoreClick={handleCartStoreChange}
              />
            ))}
          </ItemListing>
        </>
      )}

      {(storesState?.loading || (!storesState?.error && !storesState?.result)) && (
        <ItemListing>
          {[...Array(4).keys()].map(i => (
            <BusinessController
              key={i}
              className='card'
              business={{}}
              isSkeleton
              orderType={orderState?.options?.type}
            />
          ))}
        </ItemListing>
      )}

      {!storesState?.loading && (storesState?.error || storesState?.result?.length === 0) && (
        <NotFoundSource
          variant={storesState?.error ? 'notFound' : 'empty'}
          icon='bag'
          content={
            storesState?.error
              ? t('ERROR_NOT_FOUND_CART_STORES', 'Sorry, an error has occurred')
              : t('NO_CART_STORES_AVAILABLE', 'No stores available right now')
          }
          subtitle={storesState?.error ? null : t('NO_CART_STORES_AVAILABLE_DESC', 'Check back later or browse other businesses.')}
        />
      )}
    </Container>
  )
}

export const CartStoresListing = (props) => {
  const storeProps = {
    ...props,
    UIComponent: CartStoresListingUI
  }

  return (
    <StoresListingController {...storeProps} />
  )
}
