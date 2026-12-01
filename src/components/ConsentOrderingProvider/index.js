import React, { useState } from 'react'
import { FranchiseOrderModeContext } from '../../contexts/FranchiseCartContext'
import { OrderingProvider } from '~components/contexts/OrderingContext'
import { useCookieConsent } from '../../contexts/CookieConsentContext'
import { SUPPORTED_ORDER_TYPES } from '../../utils/orderTypes'
import { ENTRY_WRITE_TIMEOUT_MS } from '../../utils/singleStore'

// Sits between SubdomainComponent and the rest of the tree: SubdomainComponent
// clones its child with `settings`, so every prop it injects must be forwarded
// to OrderingProvider untouched. The visitor's cookie consent decides whether
// the library may store and send marketing attribution. It also waits until the
// site knows whether the banner applies: the library keeps the visit in memory
// meanwhile and stores it with its own time, so waiting loses nothing.
// The page the worker serves does not fix pickup any more (`disableWorkerPickup`,
// implementation notes): the order starts in the project's `default_order_type`, and a
// store opened directly moves to `store_entry_order_type` through
// src/utils/singleStore.js.
// It also tells the order provider what the web supports (`supportedOrderTypes`:
// never start in or store seat delivery, implementation notes) and bounds the write of the
// order's options (`orderOptionsWriteTimeout`, `ignoreStaleTypeResponses`: a write
// that never answers does not hold the order's loading, and its late answer does
// not undo a later change, implementation notes).
export const ConsentOrderingProvider = ({ initialFranchiseMenuFirst = false, ...props }) => {
  const [menuFirst, setMenuFirst] = useState(initialFranchiseMenuFirst)
  const { hasConsented, isConsentResolved } = useCookieConsent()
  return (
    <FranchiseOrderModeContext.Provider value={setMenuFirst}>
      <OrderingProvider
        {...props}
        referralEnabled={isConsentResolved && hasConsented}
        franchiseMenuFirst={menuFirst}
        waitForGuestDeliveryAddress
        disableWorkerPickup
        supportedOrderTypes={SUPPORTED_ORDER_TYPES}
        ignoreStaleTypeResponses
        orderOptionsWriteTimeout={ENTRY_WRITE_TIMEOUT_MS}
      />
    </FranchiseOrderModeContext.Provider>
  )
}
