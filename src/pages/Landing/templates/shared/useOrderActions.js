import { useTheme } from 'styled-components'
import settings from '~/config'
import { ORDER_TYPES } from '~/utils/orderTypes'
import { franchiseStoreChoice } from '~/utils/siteSettings'
import { useSite } from '~components/contexts/SiteContext'
import { isPlainClick } from '../../chrome/navigate'
import { storeOrderPath, storeSelectorPath, useStoreSelector } from '../../sections/FranchiseHome/storeEntry'
import { acceptsOnlineOrders } from '../../sections/Locations/orderingMode'
import { useFranchiseStores } from '../../useFranchiseStores'
import { useStoreOrdering } from '../partyShoppe/useOrderStore'

/**
 * The two ways the hero of a home starts an order, "Order pickup" and "Order delivery" (shared by the Hospitality and Daypart homes):
 * `{ href, onClick }` of each link, or false for a type the project does not take. Both take the visitor to the store selector with
 * their type marked (pickup: list and map; delivery: it asks for the address); neither goes straight into the remembered or the main
 * store. The exception is a franchise of one store that takes online orders: there is nothing to choose, so pickup enters it through the
 * store selector's own entry (`useStoreOrdering`: it remembers the store, sets pickup and asks first when the cart holds another store's
 * products). On a menu-first franchise `/order` is the brand's menu, so the selector is asked as "Change store" (`change_store=1`).
 * Nothing is added to the cart. `entry.dialog` is what the caller renders next to its buttons.
 */
export const useOrderActions = () => {
  const theme = useTheme()
  const [{ site }] = useSite()
  const selector = useStoreSelector()
  const { data: stores } = useFranchiseStores()
  const { entry, pickup, delivery } = useStoreOrdering()
  const only = Array.isArray(stores) && stores.length === 1 && acceptsOnlineOrders(stores[0]) ? stores[0] : null
  const changeStore = franchiseStoreChoice(theme) === 'menu_first'
  const onPickup = (event) => {
    if (!isPlainClick(event)) return
    event.preventDefault()
    if (only) entry.enter(only, { type: ORDER_TYPES.PICKUP })
    else selector.open({ orderType: 'pickup', changeStore })
  }
  const onDelivery = (event) => {
    if (!isPlainClick(event)) return
    event.preventDefault()
    selector.open({ orderType: 'delivery', changeStore })
  }
  return {
    entry,
    pickup: pickup && { href: only ? storeOrderPath(theme, site, only) : storeSelectorPath(theme, settings, { orderType: 'pickup', changeStore }), onClick: onPickup },
    delivery: delivery && { href: storeSelectorPath(theme, settings, { orderType: 'delivery', changeStore }), onClick: onDelivery }
  }
}
