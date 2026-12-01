import { useTheme } from 'styled-components'
import settings from '~/config'
import { franchiseSlug, franchiseStoreChoice, isFranchise, siteSetting } from '~/utils/siteSettings'
import { useChosenStore } from '~ui/src/components/Header/franchiseChip'
import { isOnline } from '~ui/src/components/StoreSelector/storeSelection'
import { useFranchiseLocations } from '~ui/src/components/StoreSelector/useFranchiseLocations'
import { resolveMainStore } from '../Landing/useFranchiseStores'

export { isFranchiseStoreSelectorRequest } from '~/utils/franchiseStore'

export const franchiseMenuMode = ({ stores = [], loading, error, mainStoreId, chosen }) => {
  if (loading) return { mode: 'loading' }
  if (error) return { mode: 'error' }
  if (stores?.length === 1 && stores[0].slug && isOnline(stores[0])) return { mode: 'store', store: stores[0] }

  const main = resolveMainStore(mainStoreId, stores)
  if (mainStoreId == null || !main?.slug || String(main.id) !== String(mainStoreId) || !isOnline(main)) {
    return { mode: 'store_first', missingMain: true }
  }

  const selected = stores.find(store => chosen && String(store.id) === String(chosen.id) && store.slug && isOnline(store))
  return selected ? { mode: 'store', store: selected } : { mode: 'brand', store: main }
}

export const useFranchiseMenu = (enabled = true, appTheme) => {
  const contextTheme = useTheme()
  const theme = appTheme ?? contextTheme
  const active = enabled && isFranchise(theme, settings) && franchiseStoreChoice(theme) === 'menu_first'
  const chosen = useChosenStore(active ? franchiseSlug(theme, settings) : null)
  const locations = useFranchiseLocations(active, theme)
  if (!active) return { mode: 'store_first' }
  return {
    ...franchiseMenuMode({ stores: locations.data, loading: locations.loading, error: locations.error, mainStoreId: siteSetting(theme, 'main_store'), chosen }),
    chosen,
    error: locations.error,
    retry: locations.retry,
    stores: locations.data,
    franchiseId: locations.franchiseId
  }
}
