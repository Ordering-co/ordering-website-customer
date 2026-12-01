import { useEffect, useMemo, useRef, useState } from 'react'

export const sameCartUuid = (a, b) => typeof a === 'string' && !!a && typeof b === 'string' && a.toLowerCase() === b.toLowerCase()

// Verify the UUID pair published by the other tab. An old cart in the local list warrants
// a background read, but only a checkout opened on the retired UUID must wait for it.
export const useTransferredCart = ({ chosen, source, sourceId, checkoutUuid, routeKey, localTransfer, ready, session, reconcile, onMoved, onReview }) => {
  const fromUuid = chosen?.transfer?.fromUuid
  const toUuid = chosen?.transfer?.toUuid
  const target = useMemo(() => ({ sourceId, id: chosen?.id, fromUuid, toUuid, session }), [sourceId, chosen?.id, fromUuid, toUuid, session])
  const own = localTransfer?.session === session && sameCartUuid(localTransfer?.fromUuid, fromUuid) && sameCartUuid(localTransfer?.toUuid, toUuid)
  const sourceCheckout = sameCartUuid(checkoutUuid, fromUuid) && (!own || routeKey !== localTransfer.routeKey)
  const relevant = !!toUuid && (sourceCheckout || (!own && sameCartUuid(source?.uuid, fromUuid)))
  const [attempt, setAttempt] = useState(0)
  const [outcome, setOutcome] = useState(null)
  const checked = useRef(null)
  const mounted = useRef(false)
  const latest = useRef(null)
  latest.current = { reconcile, onMoved, onReview, chosen, target, relevant }

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])
  useEffect(() => {
    if (!relevant) {
      // reconcile() can retire source in the provider before its promise returns.
      // Keep that read alive so its confirmed result still reaches the visitor.
      if (checked.current?.settled) checked.current = null
      return
    }
    if (!ready || (checked.current?.target === target && checked.current.attempt === attempt)) return
    const read = { target, attempt }
    checked.current = read
    const current = () => mounted.current && latest.current.target === target && checked.current === read
    const settle = status => {
      read.settled = true
      setOutcome({ read, status })
      if (!latest.current.relevant) checked.current = null
    }
    latest.current.reconcile(target.sourceId, target.id, {
      sourceUuid: target.fromUuid,
      expectedDestinationUuid: target.toUuid
    }).then(result => {
      if (!current()) return
      settle(result.recovered ? 'verified' : 'failed')
      if (result.recovered) latest.current.onMoved(result, latest.current.chosen, target.fromUuid)
    }).catch(error => {
      if (!current()) return
      const review = error?.code === 'cart.review_destination'
      settle(review ? 'review' : 'failed')
      if (review) latest.current.onReview?.(latest.current.chosen, target.fromUuid)
    })
  }, [relevant, ready, target, attempt])

  const status = outcome?.read === checked.current && outcome?.read?.target === target && outcome?.read?.attempt === attempt ? outcome.status : null
  return {
    pending: relevant && status !== 'verified' && status !== 'review',
    blocksCheckout: !!toUuid && sourceCheckout && status !== 'verified',
    failed: relevant && status === 'failed',
    retry: () => setAttempt(n => n + 1)
  }
}
