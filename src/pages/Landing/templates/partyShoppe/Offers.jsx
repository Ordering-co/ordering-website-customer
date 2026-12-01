import React from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { menuPath } from '~/utils/siteSettings'
import { useLanguage } from '~components/contexts/LanguageContext'
import { goTo } from '../../chrome/navigate'
import { useBrandLink } from '../editorial/Frame'
import { Coupons } from '../shared/Coupons'
import { useCoupons } from '../shared/useCoupons'
import { Section } from './Frame'

/**
 * `deals`, "Meal deals": the coupons as tickets (`shared/Coupons`): the brand's own (`site.brand.coupon_*`) or, without them,
 * the main store's real offers (its meal deals and the categories that are a price point, such as "$12 Meals"). A ticket leads
 * to its own link when the brand wrote one, else to the order flow. Neither the brand nor the store has any: no section, and
 * nothing while they load (an optional band never flashes).
 */
export const PartyOffers = () => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const history = useHistory()
  const link = useBrandLink()
  const { items, loading } = useCoupons()
  if (loading || !items.length) return null

  const path = menuPath(theme)
  const label = t('LANDING_PARTY_ORDER_ITEM', 'Order')
  const action = (item) => {
    if (!item.url) return { label, href: path, onClick: goTo(history, path) }
    const anchor = link(item.url)
    return anchor && { label, ...anchor }
  }
  return (
    <Section name='deals' tone='mustard' title={t('LANDING_PARTY_OFFERS_TITLE', 'Meal deals')} lede={t('LANDING_PARTY_PRICES_VARY', 'Prices and hours vary by shop.')}>
      <Coupons items={items} action={action} ground='warning' label={t('LANDING_PARTY_OFFERS_TITLE', 'Meal deals')} />
    </Section>
  )
}
