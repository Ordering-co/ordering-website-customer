import { useMainStore } from '../../useFranchiseStores'
import { useStoreLanding } from '../../useStoreLanding'
import { useMainRead } from '../editorial/Frame'
import { trendingOf } from './text'

/**
 * The reads "Trending now" needs and what it makes of them: the main store's featured dishes and its menu (for each dish's category).
 * `loading` while any loads, `error` and `retry` for the one that failed; `dishes` are `trendingOf`'s.
 */
export const useTrending = () => {
  const main = useMainStore()
  const { featured } = useStoreLanding(main.store, ['featured'])
  const menu = useMainRead('menu')
  const failed = featured.error ? featured : menu.error ? menu : null
  return {
    dishes: trendingOf(featured.data, menu.data),
    loading: main.loading || featured.loading || menu.loading,
    error: failed?.error || null,
    retry: failed?.retry
  }
}
