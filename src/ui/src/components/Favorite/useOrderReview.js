import React, { useState } from 'react'
import { useTheme } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { DialogOverlay } from '~ui/src/components/Overlay/overlays'
import { ReviewOrder } from '~ui/src/components/ReviewOrder'
import { ReviewProduct } from '~ui/src/components/ReviewProduct'
import { ReviewDriver } from '~ui/src/components/ReviewDriver'
import { ReviewWrapper } from '~ui/src/components/SingleOrderCard/styles'
import { themeVisible } from '~/utils/themeVisibility'

/**
 * The review of a past order, the sequence the order cards have always had: the order, then its products, then its driver
 * (each only when it has not been reviewed). `canReview`: the theme shows the button (`orders.review_order_button`) and
 * something is left to review; `open` starts it; `dialog` is the window to draw once.
 */
export const useOrderReview = (order) => {
  const theme = useTheme()
  const [, t] = useLanguage()
  const [isOpen, setIsOpen] = useState(false)
  const [step, setStep] = useState({ order: false, product: false, driver: false })
  const [done, setDone] = useState({ order: false, product: false, driver: false })
  const markDone = (key) => (value = true) => setDone((current) => ({ ...current, [key]: value }))
  const needsDriver = !!order?.driver && !order?.user_review && !done.driver

  const close = () => {
    setStep({ order: false, product: false, driver: false })
    setIsOpen(false)
  }
  const afterOrder = () => {
    if (!done.product) setStep({ order: false, product: true, driver: false })
    else if (needsDriver) setStep({ order: false, product: false, driver: true })
    else close()
  }
  const afterProduct = () => {
    if (needsDriver) setStep({ order: false, product: false, driver: true })
    else {
      markDone('driver')()
      close()
    }
  }
  const open = () => {
    if (!order?.review && !done.order) setStep({ order: true, product: false, driver: false })
    else if (!done.product) setStep({ order: false, product: true, driver: false })
    else if (needsDriver) setStep({ order: false, product: false, driver: true })
    else return
    setIsOpen(true)
  }

  const dialog = isOpen && (
    <DialogOverlay open onClose={close} title={t('REVIEW_YOUR_ORDER', 'Review your order')}>
      <ReviewWrapper>
        {step.order
          ? <ReviewOrder order={order} closeReviewOrder={afterOrder} setIsReviewed={markDone('order')} />
          : step.product
            ? <ReviewProduct order={order} closeReviewProduct={afterProduct} setIsProductReviewed={markDone('product')} />
            : <ReviewDriver order={order} closeReviewDriver={close} setIsDriverReviewed={markDone('driver')} />}
      </ReviewWrapper>
    </DialogOverlay>
  )

  return {
    canReview: themeVisible(theme, 'orders.review_order_button') && !done.order && (!order?.review || (!!order?.driver && !order?.user_review)),
    open,
    dialog
  }
}
