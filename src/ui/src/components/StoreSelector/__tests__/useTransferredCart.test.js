import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useTransferredCart } from '../useTransferredCart'

const deferred = () => {
  let resolve
  let reject
  const promise = new Promise((_resolve, _reject) => {
    resolve = _resolve
    reject = _reject
  })
  return { promise, resolve, reject }
}
const props = () => ({
  chosen: { id: 22, transfer: { fromUuid: 'aa-1', toUuid: 'bb-2' } },
  source: { uuid: 'aa-1' },
  sourceId: 11,
  checkoutUuid: 'AA-1',
  ready: true,
  session: {},
  reconcile: vi.fn(),
  onMoved: vi.fn(),
  onReview: vi.fn()
})
const moved = { recovered: true, cart: { uuid: 'bb-2', business_id: 22 } }
const mount = initialProps => renderHook(useTransferredCart, { initialProps })

describe('cart transfer notifications from another tab', () => {
  it('verifies the published UUIDs once and blocks only the matching checkout, ignoring case', async () => {
    const p = props()
    const read = deferred()
    p.reconcile.mockReturnValue(read.promise)
    const { result, rerender } = mount(p)
    expect(result.current.blocksCheckout).toBe(true)
    expect(p.reconcile).toHaveBeenCalledExactlyOnceWith(11, 22, { sourceUuid: 'aa-1', expectedDestinationUuid: 'bb-2' })
    rerender({ ...p, checkoutUuid: 'other', ready: false })
    expect(result.current.pending).toBe(true)
    expect(result.current.blocksCheckout).toBe(false)
    rerender({ ...p, checkoutUuid: 'other' })
    expect(p.reconcile).toHaveBeenCalledTimes(1)
    await act(async () => read.resolve(moved))
    expect(p.onMoved).toHaveBeenCalledTimes(1)
    expect(result.current.pending).toBe(false)
  })

  it('preserves local transfer details and still verifies a later deep link to the retired checkout', async () => {
    const p = props()
    p.routeKey = 'original-checkout'
    p.localTransfer = { ...p.chosen.transfer, session: p.session, routeKey: p.routeKey }
    p.reconcile.mockResolvedValue(moved)
    const { result, rerender } = mount(p)
    expect(result.current.pending).toBe(false)
    expect(p.reconcile).not.toHaveBeenCalled()
    rerender({ ...p, checkoutUuid: null, source: null, routeKey: 'branch' })
    expect(p.reconcile).not.toHaveBeenCalled()
    rerender({ ...p, source: null, routeKey: 'later-deep-link' })
    await waitFor(() => expect(p.onMoved).toHaveBeenCalledOnce())
    expect(p.reconcile).toHaveBeenCalledOnce()
  })

  it('finishes a read that removed the old cart from local state before returning the verified result', async () => {
    const p = { ...props(), checkoutUuid: null }
    const read = deferred()
    p.reconcile.mockReturnValue(read.promise)
    const { rerender } = mount(p)
    rerender({ ...p, source: null })
    await act(async () => read.resolve(moved))
    expect(p.onMoved).toHaveBeenCalledExactlyOnceWith(moved, p.chosen, 'aa-1')
  })

  it('offers a read retry after a network error and sends no further read without an explicit retry', async () => {
    const p = props()
    p.reconcile.mockRejectedValueOnce(new Error('Offline')).mockResolvedValueOnce(moved)
    const { result, rerender } = mount(p)
    await waitFor(() => expect(result.current.failed).toBe(true))
    rerender({ ...p })
    expect(p.reconcile).toHaveBeenCalledTimes(1)
    await act(async () => result.current.retry())
    expect(p.reconcile).toHaveBeenCalledTimes(2)
    expect(p.onMoved).toHaveBeenCalledOnce()
    expect(result.current.failed).toBe(false)
  })

  it('requires manual review for an unrelated destination', async () => {
    const p = props()
    p.reconcile.mockRejectedValue(Object.assign(new Error(), { code: 'cart.review_destination' }))
    const { result } = mount(p)
    await waitFor(() => expect(p.onReview).toHaveBeenCalledExactlyOnceWith(p.chosen, 'aa-1'))
    expect(p.onMoved).not.toHaveBeenCalled()
    expect(result.current.failed).toBe(false)
  })

  it('ignores late reads for the previous session and after unmount', async () => {
    const p = props()
    const old = deferred()
    const next = deferred()
    p.reconcile.mockReturnValueOnce(old.promise).mockReturnValueOnce(next.promise)
    const { rerender, unmount } = mount(p)
    rerender({ ...p, session: {} })
    await act(async () => old.resolve(moved))
    expect(p.onMoved).not.toHaveBeenCalled()
    expect(p.reconcile).toHaveBeenCalledTimes(2)
    unmount()
    await act(async () => next.resolve(moved))
    expect(p.onMoved).not.toHaveBeenCalled()
  })
})
