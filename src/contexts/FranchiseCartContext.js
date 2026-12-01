import React, { createContext, useContext, useEffect, useMemo, useState } from 'react'
import loadable from '@loadable/component'
import { lazyRetry } from '../components/LazyRetry'

// The order provider sits above App. The Worker supplies its initial site settings, and
// without a Worker the setting becomes known when App resolves the remote theme.
export const FranchiseOrderModeContext = createContext(null)

export const useResolvedFranchiseOrderMode = (menuFirst, resolved) => {
  const updateMode = useContext(FranchiseOrderModeContext)
  useEffect(() => {
    if (resolved) updateMode?.(menuFirst)
  }, [menuFirst, resolved, updateMode])
}

const FranchiseCartContext = createContext({ requestCart: () => false })

export const FranchiseCartActions = FranchiseCartContext.Provider

// What the context says outside menu_first (every other site: the cart works as always) and, in menu_first, until
// the controller's chunk is out: a checkout waits (FranchiseCartGate) rather than mounting payment before the franchise resolves.
const INERT = { menu: { mode: 'store_first' }, menuChoicePending: false, requestCart: () => false, chooseBeforeAdd: () => false, chooseForCart: null, checkoutBlocked: false }
const LOADING = { ...INERT, menu: { mode: 'loading' }, menuChoicePending: true, checkoutBlocked: true }

// The controller (dialog, selector, cart transfer) is only for a franchise in menu_first, so every other site never downloads it.
const Controller = loadable(() => lazyRetry(() => import('~ui/src/components/StoreSelector/FranchiseCartProvider')).then(m => m.FranchiseCartProvider))

/**
 * Always mounted at the same place, with `children` at the same position whatever `enabled` does, so the app is
 * never remounted when the setting resolves late. The controller is a sibling that hands its value up.
 */
export const FranchiseCartProvider = ({ children, enabled = true }) => {
  const [value, setValue] = useState(null)
  const controller = useMemo(() => enabled && <Controller onValue={setValue} />, [enabled])
  return (
    <FranchiseCartActions value={enabled ? value || LOADING : INERT}>
      {children}
      {controller}
    </FranchiseCartActions>
  )
}
export const useFranchiseCart = () => useContext(FranchiseCartContext)

// A direct checkout must wait for the source cart and the franchise to resolve before mounting
// payment controls. The provider shows the selector (or its loading/retry state) on that route.
export const FranchiseCartGate = ({ children }) => {
  const { checkoutBlocked } = useFranchiseCart()
  return checkoutBlocked ? null : <>{children}</>
}
