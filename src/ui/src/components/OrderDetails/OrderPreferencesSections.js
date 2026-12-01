import React from 'react'
import { labelFromApi } from '~ui/utils/labelFromApi'

import { CommentContainer } from './styles'
import { useLanguage } from '~components/contexts/LanguageContext'

export const OrderPreferencesSection = (props) => {
  const { order } = props
  const [, t] = useLanguage()
  const deliveryTypes = [1, 7]

  return (
    <>
      {deliveryTypes?.includes(order?.delivery_type) && (
        <CommentContainer>
          <h4>{t('DELIVERY_PREFERENCE', 'Delivery preference')}</h4>
          <span>{order?.delivery_option?.name ? labelFromApi(t, order?.delivery_option?.name) : t('EITHER_WAY', 'Either way')}</span>
        </CommentContainer>
      )}
      {order?.comment && (
        <CommentContainer>
          <h4>{t('COMMENT', 'Comment')}</h4>
          <span>{order?.comment}</span>
        </CommentContainer>
      )}
    </>
  )
}
