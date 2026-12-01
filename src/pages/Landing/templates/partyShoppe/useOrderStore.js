import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { useTheme } from 'styled-components'
import settings from '~/config'
import { useConfig } from '~components/contexts/ConfigContext'
import { ORDER_TYPES, orderTypesAllowedFromConfigs } from '~/utils/orderTypes'
import { franchiseSlug } from '~/utils/siteSettings'
import { useNearbyLocation } from '~ui/src/components/HomeNearby/nearbyLocation'
import { useStoreEntry } from '~ui/src/components/StoreSelector/useStoreSelector'
import { nearestStores } from '../../sections/FranchiseHome/geo'
import { useRememberedStore } from '../../sections/FranchiseHome/storeEntry'
import { useFranchiseStores, useMainStore } from '../../useFranchiseStores'

// a store farther than this from the visitor is not "nearest to you" (the same reach as the Locations page's search by place)
export const NEAR_MAX_KM = 150

// how many stores the order panel offers: the one it starts with and the others one tap away
export const NEARBY = 4

// The store the visitor picked among the nearby ones in this page: one value for the panel, the header and the bar, so the three
// say the same store. It lives in the module (the page is one per visit) and is null on the server and in the hydrating render.
let picked = null
const listeners = new Set()
const subscribe = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
export const pickStore = (id) => {
  picked = id
  listeners.forEach((listener) => listener())
}
// a store saved elsewhere (the selector, a store's page: `franchise-store-change`) is the visitor's newest choice and wins over the pick made here
if (typeof window !== 'undefined') window.addEventListener('franchise-store-change', () => pickStore(null))
const usePicked = () => useSyncExternalStore(subscribe, () => picked, () => null)

/**
 * The store the order starts at , best first: the one the visitor picked here, the one they remembered
 * , the nearest to where they are (the order's address, a link's point, a position the browser already gave or
 * the network's approximation: `useNearbyLocation`, nothing is asked of the visitor), else the main store. The position is read
 * after mounting, so the server's markup and the first render in the browser are the same (the main store).
 *
 * `{ store, km, nearest, others, loading }`: the store (null while the stores load or when there are none), its distance when it was
 * measured, whether it is the nearest one (the picked or remembered shop is "your shop", not "nearest to you"), the other nearby stores `[{ store, km }]` (at most NEARBY - 1) and whether the stores are still loading.
 */
export const useOrderStore = () => {
  const { data, loading } = useFranchiseStores()
  const main = useMainStore()
  const remembered = useRememberedStore()
  const { location } = useNearbyLocation()
  const pickedId = usePicked()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  return useMemo(() => {
    const stores = data || []
    const near = mounted && location ? nearestStores(stores, location, NEARBY).filter((entry) => entry.km <= NEAR_MAX_KM) : []
    const byId = (id) => stores.find((store) => String(store.id) === String(id)) || null
    const chosen = byId(pickedId) || remembered || near[0]?.store || byId(main.store)
    const kmOf = (store) => near.find((entry) => entry.store.id === store?.id)?.km ?? null
    return {
      store: chosen,
      km: kmOf(chosen),
      nearest: !!chosen && chosen.id === near[0]?.store.id,
      others: near.filter((entry) => entry.store.id !== chosen?.id).slice(0, NEARBY - 1),
      loading
    }
  }, [data, loading, main.store, remembered, location?.lat, location?.lng, pickedId, mounted])
}

/**
 * How the home enters a store to order (the existing flow, only linked): `entry` is the store selector's own
 * (`useStoreEntry`: it remembers the store, sets the order's type and asks first when the cart holds another store's
 * products; render its `dialog`), and `pickup` and `delivery` say which types the project takes. Nothing is added to the cart here.
 */
export const useStoreOrdering = () => {
  const theme = useTheme()
  const [{ configs }] = useConfig()
  const { data } = useFranchiseStores()
  const entry = useStoreEntry({ stores: data || [], franchise: franchiseSlug(theme, settings) })
  const allowed = orderTypesAllowedFromConfigs(configs)
  return { entry, pickup: allowed.includes(ORDER_TYPES.PICKUP), delivery: allowed.includes(ORDER_TYPES.DELIVERY) }
}
