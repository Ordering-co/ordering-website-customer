import { useState, useEffect, useCallback } from 'react'
import { useApi } from '~components/contexts/ApiContext'
import { useSession } from '~components/contexts/SessionContext'
import { useWebsocket } from '~components/contexts/WebsocketContext'

const cache = {}

const gatewayOf = (pm) => pm?.gateway || pm?.paymethod?.gateway
const featuredOf = (pm) => pm?.featured || pm?.paymethod?.featured || []
const isEnabled = (pm) => (pm?.enabled ?? pm?.paymethod?.enabled ?? true) !== false

// What the hook says about the store's payment gateway:
// `loading` the request is on its way; `ready` the store saves cards with a gateway (`gateway`, `paymethodId`);
// `unavailable` the request answered and the store has none to save cards with (nothing to retry);
// `error` the request failed (network, the API's `error`, an answer that is not a list): `retry()` asks again.
export const GATEWAY_STATUS = { loading: 'loading', ready: 'ready', unavailable: 'unavailable', error: 'error' }

const UNAVAILABLE = { status: GATEWAY_STATUS.unavailable, gateway: null, paymethodId: null }
const FAILED = { status: GATEWAY_STATUS.error, gateway: null, paymethodId: null }

export const useSavedCardsGateway = () => {
  const [ordering] = useApi()
  const [{ token }] = useSession()
  const socket = useWebsocket()
  const [state, setState] = useState({ status: GATEWAY_STATUS.loading, gateway: null, paymethodId: null })
  // retry() bumps it: the request runs again for the same project and token
  const [attempt, setAttempt] = useState(0)
  const key = `${ordering?.project}_${token}`

  useEffect(() => {
    let mounted = true
    const resolve = async () => {
      if (!token || !ordering?.project) return
      if (!cache[key]) {
        cache[key] = (async () => {
          try {
            const response = await fetch(`${ordering.root}/paymethods`, {
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
                'X-App-X': ordering.appId,
                'X-INTERNAL-PRODUCT-X': ordering.appInternalName,
                'X-Socket-Id-X': socket?.getId()
              }
            })
            const { error, result } = await response.json()
            if (error || !Array.isArray(result)) return FAILED
            const braintree = result.find(pm => gatewayOf(pm) === 'braintree' && featuredOf(pm).includes('get_cards') && isEnabled(pm))
            if (braintree) return { status: GATEWAY_STATUS.ready, gateway: 'braintree', paymethodId: braintree.id ?? braintree?.paymethod?.id }
            // Stripe hidden until we can verify it's configured at the project level
            // const stripe = result.find(pm => gatewayOf(pm) === 'stripe' && isEnabled(pm))
            // if (stripe) return { gateway: 'stripe', paymethodId: stripe.id ?? stripe?.paymethod?.id }
            return UNAVAILABLE
          } catch (err) {
            return FAILED
          }
        })()
      }
      const request = cache[key]
      const resolved = await request
      // a failure is not kept: the next visit asks again instead of repeating it
      if (resolved.status === GATEWAY_STATUS.error && cache[key] === request) delete cache[key]
      if (mounted) setState(resolved)
    }
    resolve()
    return () => { mounted = false }
  }, [ordering?.project, token, attempt])

  const retry = useCallback(() => {
    delete cache[key]
    setState({ status: GATEWAY_STATUS.loading, gateway: null, paymethodId: null })
    setAttempt((count) => count + 1)
  }, [key])

  const { status } = state
  return {
    ...state,
    loading: status === GATEWAY_STATUS.loading,
    error: status === GATEWAY_STATUS.error,
    // The menu's link: shown when the store saves cards and also when the request failed, so the customer reaches the
    // page's Retry. Only a store with no gateway to save cards (`unavailable`) hides it.
    isAvailable: status === GATEWAY_STATUS.ready || status === GATEWAY_STATUS.error,
    retry
  }
}
