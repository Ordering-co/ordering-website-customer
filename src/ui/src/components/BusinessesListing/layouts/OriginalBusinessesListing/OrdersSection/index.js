import React from 'react'

import { useLanguage } from '~components/contexts/LanguageContext'
import { useOrder } from '~components/contexts/OrderContext'
import { OrdersOption } from '~ui/src/components/OrdersOption'

export const OrdersSection = (props) => {
  const {
    titleContent,
    onRedirectPage,
    businessesIds,
    getCustomArray,
    businessesList,
    isCustomerMode,
    userCustomer,
    disableSkeletons
  } = props
  const [orderState] = useOrder()
  const [, t] = useLanguage()

  const propsToFetchBusiness = ['name', 'logo', 'logo_dark', 'slug', 'id']
  const propsToFetch = ['cart', 'business', 'status', 'id', 'uuid', 'cart_group_id', 'business_id', 'delivery_datetime', 'delivery_datetime_utc', 'created_at', 'total', 'summary']

  const handleRedirectToCheckout = (uuid) => {
    onRedirectPage && onRedirectPage({ page: 'checkout', params: { cartUuid: uuid } })
  }

  return (
    <>
      {onRedirectPage && (
        <>
          <OrdersOption
            propsToFetch={propsToFetch}
            propsToFetchBusiness={propsToFetchBusiness}
            horizontal
            isBusinessesPage
            onRedirectPage={onRedirectPage}
            titleContent={t('OPEN_CARTS', 'Open carts')}
            businessesIds={businessesIds}
            customArray={
              getCustomArray(orderState.carts)?.filter(cart => cart.products.length > 0)
            }
            isCustomLayout
            isBusinessesLoading={businessesList.loading}
            isCustomerMode={isCustomerMode}
            franchiseId={props.franchiseId}
            handleRedirectToCheckout={handleRedirectToCheckout}
            disableSkeletons={disableSkeletons}
          />
          <OrdersOption
            propsToFetch={propsToFetch}
            propsToFetchBusiness={propsToFetchBusiness}
            activeOrders
            horizontal
            asDashboard
            isBusinessesPage
            titleContent={t('ACTIVE_ORDERS', 'Active orders')}
            businessesIds={businessesIds}
            onRedirectPage={onRedirectPage}
            userCustomerId={userCustomer?.id}
            isCustomLayout
            isBusinessesLoading={businessesList.loading}
            isCustomerMode={isCustomerMode}
            franchiseId={props.franchiseId}
            handleRedirectToCheckout={handleRedirectToCheckout}
            disableSkeletons={disableSkeletons}
          />
          <OrdersOption
            propsToFetch={propsToFetch}
            propsToFetchBusiness={propsToFetchBusiness}
            pastOrders
            horizontal
            asDashboard
            isBusinessesPage
            businessesIds={businessesIds}
            onRedirectPage={onRedirectPage}
            userCustomerId={userCustomer?.id}
            isCustomLayout
            titleContent={titleContent}
            isBusinessesLoading={businessesList.loading}
            isCustomerMode={isCustomerMode}
            franchiseId={props.franchiseId}
            handleRedirectToCheckout={handleRedirectToCheckout}
            disableSkeletons={disableSkeletons}
          />
        </>
      )}
    </>
  )
}
