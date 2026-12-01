import { useRef, useState } from 'react'
import { useHistory } from 'react-router-dom'
import { useOrder } from '~components/contexts/OrderContext'
import { hasValidSearchLocation, resolveSearchQuery } from '~/utils/searchQueryLocation'

// The listing (`/search`) reads this parameter to open filtered by a business type (id)
export const BUSINESS_TYPE_PARAM = 'business_type'

/**
 * The customer a staff member is ordering for (`user-customer` in the browser's storage, customer mode), whose saved
 * addresses are the ones to offer; null when there is none, as Header and OrderContextUI read it.
 */
export const customerModeId = () => {
  if (typeof window === 'undefined') return null
  try {
    const customer = JSON.parse(window.localStorage.getItem('user-customer'))
    return Number.isNaN(Number(customer?.id)) || customer?.id == null ? null : customer.id
  } catch (error) {
    return null
  }
}

/**
 * The stores' listing (`/search`), filtered by a business type when `typeId` is given. The order's address is the
 * place; without one the location of the URL (or, a just-picked address) goes in the query.
 */
export const storesPath = ({ typeId, orderLocation, urlLocation }) => {
  const query = typeId != null && typeId !== '' ? `?${BUSINESS_TYPE_PARAM}=${encodeURIComponent(typeId)}` : ''
  return `/search${resolveSearchQuery(query, orderLocation, urlLocation)}`
}

/**
 * What a control that leads to the stores needs: with an address (the order's, or the URL's location) it goes at
 * once; without one it opens the address sheet first and goes when an address is chosen. `sheetProps` are the
 * AddressSheet's; closing it leaves the customer where they were.
 */
export const useAddressGate = ({ urlLocation, requireValidCoordinates = false } = {}) => {
  const history = useHistory()
  const [orderState] = useOrder()
  const [open, setOpen] = useState(false)
  const pending = useRef(null)
  const savedLocation = orderState?.options?.address?.location
  const orderLocation = requireValidCoordinates && !hasValidSearchLocation(savedLocation) ? null : savedLocation
  const hasAddress = !!orderLocation || !!urlLocation

  // runs `action(location)` now, or after an address is chosen
  const withAddress = (action) => {
    if (hasAddress) return action(orderLocation || urlLocation)
    pending.current = action
    setOpen(true)
  }

  const openSheet = (action) => {
    pending.current = action || null
    setOpen(true)
  }

  const goToStores = (typeId) => withAddress((location) => {
    history.push(storesPath({ typeId, orderLocation, urlLocation: urlLocation || location }))
  })

  const sheetProps = {
    open,
    onClose: () => {
      pending.current = null
      setOpen(false)
    },
    onSelected: (address) => {
      const action = pending.current
      pending.current = null
      setOpen(false)
      if (action) action(address?.location)
    }
  }

  return { hasAddress, withAddress, openSheet, goToStores, sheetProps }
}
