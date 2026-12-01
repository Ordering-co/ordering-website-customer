import React from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { menuPath } from '~/utils/siteSettings'
import { useLanguage } from '~components/contexts/LanguageContext'
import { goTo } from '../../chrome/navigate'
import { useBrandLink } from '../editorial/Frame'
import { Section } from '../neighborhood/Frame'
import { Coupons } from '../shared/Coupons'
import { useCoupons } from '../shared/useCoupons'

/**
 * `deals`, "Deals": the coupons (`shared/Coupons`) as a grid of tickets: the brand's own (`site.brand.coupon_*`) or, without them, the
 * main store's real offers (the categories that are a price point, such as "$12 Meals", and its meal deals). A ticket leads to its own
 * link when the brand wrote one, else to the order flow (nothing is added to the cart from here). Neither the brand nor the store has
 * any: no section, and nothing while they load (an optional band never flashes).
 */
export const DaypartOffers = () => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const history = useHistory()
  const link = useBrandLink()
  const { items, loading } = useCoupons({ packs: true })
  if (loading || !items.length) return null

  const path = menuPath(theme)
  const title = t('LANDING_DEALS_TITLE', 'Deals')
  const label = t('LANDING_DEALS_ORDER_DEAL', 'Order this deal')
  const action = (item) => {
    if (!item.url) return { label, href: path, onClick: goTo(history, path) }
    const anchor = link(item.url)
    return anchor && { label, ...anchor }
  }
  return (
    <Section name='deals' title={title}>
      <Coupons items={items} action={action} layout='grid' ground='surface_alt' label={title} />
    </Section>
  )
}
