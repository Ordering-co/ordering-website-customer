import React, { createContext, useContext, useEffect, useMemo, useState } from 'react'

import { useApi } from '~components/contexts/ApiContext'
import { useConfig } from '~components/contexts/ConfigContext'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useOrder } from '~components/contexts/OrderContext'
import { useSession } from '~components/contexts/SessionContext'

import { buildGateCheckoutFields, computeMissingProfileFields } from './profileFields'
import { normalizeCheckoutField } from '~ui/src/utils/checkoutFields'

const initialState = { fields: [], loading: false, error: null, fetchedForUserId: null }

/**
 * The API language is settled: the language context resolved one and the SDK
 * already asks in it (the app boots with the config language and switches to
 * the stored/default one right after). Without a language (none resolved,
 * or no language context) it does not wait once loading is over.
 */
const isLanguageSettled = (languageState, ordering) => {
  const code = languageState?.language?.code
  return code ? code === ordering?.language : languageState?.loading !== true
}

const CheckoutFieldsContext = createContext({ state: initialState })

export const CheckoutFieldsProvider = ({ children }) => {
  const [ordering] = useApi()
  const [{ auth, user, token }] = useSession()
  const [languageState] = useLanguage()
  const [state, setState] = useState(initialState)
  const languageSettled = isLanguageSettled(languageState, ordering)

  const isGuest = !!user?.guest_id

  useEffect(() => {
    let cancelled = false

    const getCheckoutFields = async () => {
      if (!auth || isGuest || !token) {
        setState(initialState)
        return
      }
      // One request, in the final language: until then it stays loading, as
      // while the request runs.
      if (!languageSettled) {
        setState({ fields: [], loading: true, error: null, fetchedForUserId: null })
        return
      }
      setState({ fields: [], loading: true, error: null, fetchedForUserId: null })
      try {
        const response = await fetch(`${ordering.root}/validation_field_order_types`, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          }
        })
        const content = await response.json()
        if (cancelled) return
        if (content?.error) {
          setState({ fields: [], loading: false, error: content?.result, fetchedForUserId: null })
          return
        }
        // An order type's field left unset takes the project's (as checkout)
        setState({ fields: (content?.result ?? []).map(normalizeCheckoutField), loading: false, error: null, fetchedForUserId: user?.id ?? null })
      } catch (err) {
        if (cancelled) return
        setState({ fields: [], loading: false, error: err?.message ?? true, fetchedForUserId: null })
      }
    }

    getCheckoutFields()
    return () => {
      cancelled = true
    }
  }, [auth, isGuest, token, user?.id, ordering?.root, languageSettled])

  const contextValue = useMemo(() => ({ state }), [state])

  return (
    <CheckoutFieldsContext.Provider value={contextValue}>
      {children}
    </CheckoutFieldsContext.Provider>
  )
}

export const useCheckoutFields = () => useContext(CheckoutFieldsContext).state

/**
 * The profile completion gate is mandatory: an account missing the required fields of the
 * order type it is using cannot continue until it fills them. There is no skip option and no
 * setting to turn one on (implementation notes, decision of 2026-11-24).
 */
export const useProfileCompletion = () => {
  const { fields, loading, error, fetchedForUserId } = useCheckoutFields()
  const [{ auth, user }] = useSession()
  const [{ configs, loading: configsLoading }] = useConfig()
  const [orderState] = useOrder()
  // The order type in use; without one, `default_order_type` decides (see resolveGateOrderTypeId).
  const orderTypeId = orderState?.options?.type

  const missingFields = useMemo(
    () => computeMissingProfileFields({ user, fields, configs, orderTypeId }),
    [user, fields, configs, orderTypeId]
  )

  const checkoutFields = useMemo(
    () => buildGateCheckoutFields({ fields, configs, missingFields, orderTypeId }),
    [fields, configs, missingFields, orderTypeId]
  )

  const isRequired =
    !!auth &&
    !user?.guest_id &&
    !loading &&
    !error &&
    !configsLoading &&
    !!user?.id &&
    fetchedForUserId === user?.id &&
    missingFields.length > 0

  return { isRequired, missingFields, checkoutFields, loading }
}
