import React from 'react'
import { TaxInformationContainer, ProductContainer } from './styles'

import { useLanguage } from '~components/contexts/LanguageContext'
import { useApi } from '~components/contexts/ApiContext'
import { SingleProductCard } from '~ui/src/components/SingleProductCard'
import { labelFromApi } from '~ui/utils/labelFromApi'

export const TaxInformation = (props) => {
  const {
    data,
    products,
    type
  } = props

  const [, t] = useLanguage()
  const [ordering] = useApi()

  const hideIncludedOnPriceProjects = ['eatstreet']
  const hideIncludedOnPrice = hideIncludedOnPriceProjects.some(project => ordering?.project?.includes(project))
  const includedOnPriceString = hideIncludedOnPrice
    ? ''
    : data?.type === 1 ? `(${t('INCLUDED_ON_PRICE', 'Included on price')})` : `(${t('NOT_INCLUDED_ON_PRICE', 'Not included on price')})`
  const offersHideArray = ['offer_target_2', 'offer_target_3']
  const hideProductsSectionOffers = offersHideArray.includes(type)
  const dataHideArray = ['platform', 'business']
  const hideProductsSectionData = dataHideArray.includes(data.type) || data?.target === 'delivery_fee' || data?.target === 'order' || (type === 'fee' && data?.type !== 'product')

  const getFilterValidation = (product) => {
    return (
      type === 'tax'
        ? (product.tax?.id ? product.tax?.id === data?.id : product.tax?.id === null && data?.id === null)
        : type === 'fee'
          ? (product.fee?.id ? product.fee?.id === data?.id : (product.fee?.id === null && data?.id === null))
          : Object.keys(data?.discounts ?? {}).find(code => code.includes(product?.code))
    )
  }

  const getTypeString = () => {
    return (
      type === 'offer_target_1'
        ? t('PRODUCT_DISCOUNT', 'Product discount')
        : type === 'tax'
          ? t('TAX', 'Tax')
          : t('Fee', 'Fee')
    )
  }

  const matchingProducts = (products ?? []).filter(getFilterValidation)

  return (
    <TaxInformationContainer>
      {data?.description
        ? (
        <h3>
          {t('DESCRIPTION', 'Description')}: {labelFromApi(t, data.description)} {data?.type && !type.includes('offer') && includedOnPriceString}
        </h3>
          )
        : (
        <h3>
          {t('WITHOUT_DESCRIPTION', 'Without description')}
        </h3>
          )}
      {!hideProductsSectionOffers && !hideProductsSectionData && matchingProducts.length > 0 && (
        <>
          <h4>{t('OTHER_PRODUCTS_WITH_THIS', 'Other products with this')} {getTypeString()}:</h4>
          <ProductContainer>
            {
              matchingProducts.map(product => (
                <SingleProductCard
                  key={product.id}
                  product={product}
                  useKioskApp={props.useKioskApp}
                  isModal
                />
              ))
            }
          </ProductContainer>
        </>
      )}
    </TaxInformationContainer>
  )
}
