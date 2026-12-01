import { useEffect, useState } from 'react'
import { useApi } from '~components/contexts/ApiContext'
import { useSession } from '~components/contexts/SessionContext'

const empty = {
  loading: false,
  conditions: null,
  mine: null
}

// What the page already knows, per session key: the header, the side menu, the home banner, the checkout offer and
// the sign-up field all ask for the program, and a project without one is the normal case (api-core answers 404
// `referral_program.not_available`), so "no program" is remembered too and the answer is asked for once.
let memory = { key: '', state: null }
const inFlight = new Map()
// the program is the project's, not the customer's: signing in does not ask for it again
const conditionsByApi = new Map()

// The worker asks the API on the server for the page (worker/seo.js `fetchBootI18n`) and injects the answer, so the
// browser does not log a 404 for a project without a program. Absent (local dev, edge failure): the page asks.
const edgeConditions = (ordering) => {
  const edge = typeof window === 'undefined' ? null : window.__EDGE_XHR__
  return edge?.referral_conditions && edge.project === ordering.project ? edge.referral_conditions : null
}

const loadProgram = (key, ordering, auth, token) => {
  if (inFlight.has(key)) return inFlight.get(key)
  const headers = {
    'Content-Type': 'application/json',
    ...(ordering.appId ? { 'X-App-X': ordering.appId } : {}),
    ...(ordering.appInternalName ? { 'X-INTERNAL-PRODUCT-X': ordering.appInternalName } : {}),
    ...(auth && token ? { Authorization: `Bearer ${token}` } : {})
  }
  const get = (path) => fetch(`${ordering.root}${path}`, { method: 'GET', headers })
  const load = (path) => get(path).then((response) => response.json())
  // only the contract's answers are remembered: a program (200) or "no program" (404 referral_program.not_available);
  // a 503 or anything else is a failure, not "no program", and throws so the next consumer asks again
  const loadConditions = async () => {
    const response = await get('/referral_program/conditions')
    const json = await response.json()
    if (!response.ok && !(response.status === 404 && json?.error_codes?.includes('referral_program.not_available'))) {
      throw new Error(`referral_program/conditions: ${response.status}`)
    }
    return json
  }
  const request = (async () => {
    try {
      const apiKey = `${ordering.root}|${ordering.appId || ''}`
      if (!conditionsByApi.has(apiKey)) conditionsByApi.set(apiKey, edgeConditions(ordering) || await loadConditions())
      const conditionsResponse = conditionsByApi.get(apiKey)
      const conditions = conditionsResponse?.error ? null : conditionsResponse?.result || null
      // without a program there is nothing of the customer's to ask for
      const mineResponse = conditions && auth && token ? await load('/referral_program/mine') : null
      const state = { loading: false, conditions, mine: mineResponse?.error ? null : mineResponse?.result || null }
      memory = { key, state }
      return state
    } catch {
      // a failed request is not "no program": the next consumer asks again
      return empty
    } finally {
      inFlight.delete(key)
    }
  })()
  inFlight.set(key, request)
  return request
}

export const useReferralProgram = () => {
  const [ordering] = useApi()
  const [{ auth, token }] = useSession()
  const key = [ordering?.root || '', ordering?.appId || '', auth ? token || '' : ''].join('|')
  const [state, setState] = useState(() => (memory.key === key && memory.state) || empty)

  useEffect(() => {
    if (!ordering?.root) return undefined
    if (memory.key === key && memory.state) {
      setState(memory.state)
      return undefined
    }
    let alive = true
    setState({ ...empty, loading: true })
    loadProgram(key, ordering, auth, token).then((next) => { if (alive) setState(next) })
    return () => { alive = false }
  }, [auth, ordering?.appId, ordering?.appInternalName, ordering?.root, token])

  return state
}

export const isReferralProgramActive = (conditions) => conditions?.status === 'active'

export const hasReferralAttention = (mine, auth) => {
  if (!auth) return true
  if ((Number(mine?.remaining_rewarded_invites) || 0) > 0) return true
  const pending = mine?.benefits?.pending || []
  const obtained = mine?.benefits?.obtained || []
  return [...pending, ...obtained].some((reward) => (
    reward?.status === 'pending' || (reward?.reward_type === 'coupon' && reward?.coupon_used !== true && reward?.status !== 'used')
  ))
}
