import { useMemo } from 'react'
import { useTheme } from 'styled-components'
import { brandCoupons } from '~/utils/franchiseBrand'
import { useUtils } from '~components/contexts/UtilsContext'
import { useMainStore } from '../../useFranchiseStores'
import { useStoreLanding } from '../../useStoreLanding'
import { couponsOf } from './couponsOf'

/**
 * The coupons a franchise's home paints (`couponsOf`): the brand's own, else the main store's real offers. `loading` only while
 * the offers are still being read (the brand's own need no read); a failed read is an empty block, never an error: coupons
 * are optional, so the home does not shout about them. `packs`: also the meal deals of any category (the Deals home).
 * @returns {{ items: Array, loading: boolean }}
 */
export const useCoupons = ({ packs = false } = {}) => {
  const theme = useTheme()
  const [{ parsePrice }] = useUtils()
  const main = useMainStore()
  const { menu, deals } = useStoreLanding(main.store, ['menu', 'deals'])
  const brand = brandCoupons(theme)
  const items = useMemo(
    () => couponsOf({ brand, menu: menu.data, deals: deals.data, packs, format: parsePrice }),
    [theme, menu.data, deals.data, packs, parsePrice]
  )
  return { items, loading: !brand.length && (main.loading || menu.loading || deals.loading) }
}
