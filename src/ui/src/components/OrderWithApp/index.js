import React from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'

/** Promote the site's configured app from a landing section or custom page. */
export const OrderWithApp = ({ size }) => {
  const [, t] = useLanguage()
  return (
    <Button size={size} nativeButton={false} render={<a href='/app' />}>
      {t('LANDING_ORDER_WITH_APP', 'Order with App')}
    </Button>
  )
}
