import React from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { menuPath } from '~/utils/siteSettings'
import { useLanguage } from '~components/contexts/LanguageContext'
import { goTo } from '../../chrome/navigate'
import { OrderAnchor, useBrandLink } from '../editorial/Frame'
import { Section } from '../partyShoppe/Frame'
import { Coupons } from '../shared/Coupons'
import { useCoupons } from '../shared/useCoupons'

/**
 * `deals`, "Deals": the coupons (`shared/Coupons`) as a carousel of tickets with the price in the largest type: the brand's own
 * (`site.brand.coupon_*`) or, without them, the main store's real offers (the categories that are a price point, such as "$12 Meals",
 * and its meal deals, wherever the menu keeps them). A ticket leads to its own link when the brand wrote one, else to the order flow
 * (nothing is added to the cart from here). Neither the brand nor the store has any: no section, and nothing while they load
 * (an optional band never flashes).
 */
export const DealsOffers = () => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const history = useHistory()
  const link = useBrandLink()
  const { items, loading } = useCoupons({ packs: true })
  if (loading || !items.length) return null

  const path = menuPath(theme)
  const label = t('LANDING_DEALS_ORDER_DEAL', 'Order this deal')
  const action = (item) => {
    if (!item.url) return { label, href: path, onClick: goTo(history, path) }
    const anchor = link(item.url)
    return anchor && { label, ...anchor }
  }
  return (
    <Section name='deals' tone='cream' title={t('LANDING_DEALS_TITLE', 'Deals')} action={<OrderAnchor>{t('LANDING_DEALS_SEE_ALL', 'See all deals')}</OrderAnchor>}>
      <Coupons items={items} action={action} layout='carousel' ground='surface_alt' scale={2.6} label={t('LANDING_DEALS_TITLE', 'Deals')} />
    </Section>
  )
}
