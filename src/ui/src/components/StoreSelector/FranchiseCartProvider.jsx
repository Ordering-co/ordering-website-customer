import React, { useEffect, useMemo, useRef, useState } from 'react'
import loadable from '@loadable/component'
import { matchPath, useHistory, useLocation } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { useEvent } from '~components/contexts/EventContext'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useCartTransfer } from '~components/contexts/OrderContext/cartTransfer'
import { useOrder } from '~components/contexts/OrderContext'
import { useSession } from '~components/contexts/SessionContext'
import { useSite } from '~components/contexts/SiteContext'
import settings from '~/config'
import { FranchiseCartActions } from '~/contexts/FranchiseCartContext'
import { useFranchiseMenu } from '~/pages/FranchiseMenu/franchiseMenu'
import { saveChosenStore } from '~/utils/franchiseStore'
import { franchiseSlug, menuPath, siteSetting } from '~/utils/siteSettings'
import { themeStorePath } from '~/utils/singleStore'
import { LazyDialog } from '~ui/src/components/Overlay/lazyOverlay'
import { Button } from '~ui/src/design-system/components/Button'
import { sameCartUuid, useTransferredCart } from './useTransferredCart'
import { lazyRetry } from '../../../../components/LazyRetry'

const CartDialog = loadable(() => lazyRetry(() => import('./FranchiseCartDialog')).then(m => m.FranchiseCartDialog))
const CartChanges = loadable(() => lazyRetry(() => import('./FranchiseCartChanges')).then(m => m.CartChanges))

const cartProductId = product => Number(product?.product_id ?? product?.id)
const productQuantity = (cart, productId) => (cart?.products ?? []).reduce((total, item) => {
  const quantity = Number(item?.quantity)
  return productId === cartProductId(item) && Number.isFinite(quantity) && quantity > 0 ? total + quantity : total
}, 0)

// These are the three guarded Route declarations in App, including their exactness and case sensitivity.
export const checkoutMatch = path => matchPath(path, { path: '/checkout/:cartUuid?' }) ||
  matchPath(path, { path: ['/multi-cart', '/multi-checkout/:cartUuid?'], exact: true })

// `onValue` hands the context value to the always-mounted provider of ~/contexts/FranchiseCartContext, which loads this one on demand.
export const FranchiseCartProvider = ({ children, enabled = true, onValue }) => {
  const theme = useTheme()
  const menu = useFranchiseMenu(enabled)
  const [order, { refreshOrderOptions, ensureGuestDeliveryAddress }] = useOrder()
  const { changeBusiness, reconcileBusinessCart, saveCartOrderType } = useCartTransfer()
  const [{ site }] = useSite()
  const [{ token, user }] = useSession()
  const session = useMemo(() => ({}), [token, user?.id])
  const [events] = useEvent()
  const [, t] = useLanguage()
  const history = useHistory()
  const location = useLocation()
  const [request, setRequest] = useState(null)
  const [failure, setFailure] = useState(null)
  const [busy, setBusy] = useState(false)
  const [changes, setChanges] = useState(null)
  const [addFailure, setAddFailure] = useState(null)
  const operation = useRef(null)
  const localTransfer = useRef(null)
  const resumeCart = useRef(false)
  const pickerWrite = useRef(null)
  const originalOptions = useRef(null)
  const currentOrder = useRef(order)
  currentOrder.current = order
  const sourceId = siteSetting(theme, 'main_store')
  const source = order.carts?.[`businessId:${sourceId}`]
  const hasSource = !!(source?.uuid && source.products?.length)
  const unresolved = menu.mode === 'loading' || menu.mode === 'error'
  const needsChoice = menu.mode === 'brand' && hasSource
  const awaitingOrder = enabled && (unresolved || menu.mode === 'brand') && !order.orderOptionsReady
  const checkout = enabled && checkoutMatch(location.pathname)
  const singleCheckout = checkout?.path === '/checkout/:cartUuid?'
  const checkoutUuid = singleCheckout ? checkout.params.cartUuid : null
  const atSourceCheckout = !!checkout && (!checkoutUuid || sameCartUuid(checkoutUuid, source?.uuid))
  const franchise = franchiseSlug(theme, settings)

  // storage also notifies this tab synchronously. Its own confirmed receipt already has the
  // discarded lines, so only another tab (or a later visit to the retired checkout) must verify it.
  const rememberStore = (store, type, transfer) => {
    if (transfer) localTransfer.current = { ...transfer, session, routeKey: location.key }
    saveChosenStore(franchise, store, type, transfer)
  }

  const finish = (store, cart, nextLocation, fromCheckout) => {
    setFailure(null)
    setRequest(null)
    originalOptions.current = null
    const target = fromCheckout && cart?.products?.length
      ? singleCheckout ? `/checkout/${cart.uuid}` : '/multi-cart'
      : themeStorePath(theme, site, store.slug)
    history.replace(nextLocation || target)
  }
  const remote = useTransferredCart({
    // A local POST handles its own result. Only the other tab needs the read.
    chosen: enabled && !operation.current ? menu.chosen : null,
    source,
    sourceId,
    checkoutUuid,
    routeKey: location.key,
    localTransfer: localTransfer.current,
    session,
    ready: order.orderOptionsStatus !== 'loading',
    reconcile: reconcileBusinessCart,
    onMoved: (result, store, fromUuid) => {
      if (checkout && !sameCartUuid(checkoutUuid, fromUuid)) return
      setChanges({ result, store })
      finish(store, result.cart, null, !!checkout)
    },
    onReview: (store, fromUuid) => {
      if (!checkout || sameCartUuid(checkoutUuid, fromUuid)) setFailure({ code: 'cart.review_destination', store })
    }
  })

  const pendingSource = hasSource && (unresolved || needsChoice)
  const menuChoicePending = awaitingOrder || remote.pending || pendingSource
  const checkoutBlocked = !!checkout && (remote.blocksCheckout || awaitingOrder || (atSourceCheckout && pendingSource) || !!request || busy)
  const gatePicker = atSourceCheckout && needsChoice
  const open = enabled && (gatePicker || !!request || checkoutBlocked || !!failure)
  const checkoutPath = checkout ? location.pathname : null
  useEffect(() => {
    if (open && !awaitingOrder) originalOptions.current = currentOrder.current.options
    return () => { originalOptions.current = null }
  }, [open, awaitingOrder, checkoutPath, session])

  useEffect(() => {
    if (!enabled || menu.mode !== 'brand') return
    const added = (_product, cart) => {
      if (operation.current || String(cart?.business_id) !== String(sourceId) || !cart?.uuid) return
      setFailure(null)
      setRequest({ uuid: cart.uuid, intent: 'add' })
    }
    events.on('cart_product_added', added)
    return () => events.off('cart_product_added', added)
  }, [enabled, events, sourceId, menu.mode])

  useEffect(() => {
    if (resumeCart.current && menu.mode === 'store' && !changes && !remote.pending) {
      resumeCart.current = false
      events.emit('header_cart_open')
    }
  }, [menu.mode, changes, remote.pending, events])

  // A cart click can arrive before order_options. Once an empty order is confirmed,
  // continue that click into the regular cart instead of leaving a loading dialog open.
  useEffect(() => {
    if (request?.intent !== 'cart' || menuChoicePending || busy || failure) return
    setRequest(null)
    originalOptions.current = null
    events.emit('header_cart_open')
  }, [request, menuChoicePending, busy, failure, events])

  const requestCart = () => {
    if (!enabled || !menuChoicePending) return false
    setFailure(null)
    setRequest({ uuid: source?.uuid, intent: 'cart' })
    return true
  }
  const chooseBeforeAdd = (add, productName) => {
    if (!enabled || menu.mode !== 'brand') return false
    setFailure(null)
    setRequest({ uuid: source?.uuid, intent: 'before-add', add, productName })
    return true
  }

  const savePickerType = type => {
    if (pickerWrite.current) return pickerWrite.current.promise
    const options = currentOrder.current.options
    const write = saveCartOrderType({ type, ...(options?.city_id && type !== 2 ? { city_id: null } : {}) })
    pickerWrite.current = { type, promise: write }
    return write.finally(() => { pickerWrite.current = null })
  }

  // A pickup-only entry can persist a different order type before the POST. Restore the
  // options the visitor had when the selector opened, including a city cleared by the switch.
  const restoreType = async (baseline, forcedWrite = false) => {
    if (baseline?.type == null || (!forcedWrite && baseline.type === currentOrder.current.options?.type)) return true
    return saveCartOrderType({ type: baseline.type, ...(baseline.city_id != null && { city_id: baseline.city_id }) })
  }
  const dismiss = () => {
    setRequest(null)
    setFailure(null)
    originalOptions.current = null
    if (checkout) history.replace(menuPath(theme, settings))
  }
  const close = async () => {
    if (operation.current) {
      operation.current.abort()
      dismiss()
      return
    }
    if (failure?.recoveryFailed || failure?.code === 'cart.review_destination') {
      dismiss()
      return
    }
    const baseline = failure?.rollback || originalOptions.current
    const pending = pickerWrite.current
    if (pending) await pending.promise
    if (await restoreType(baseline, !!pending || !!failure?.rollback)) dismiss()
    else setFailure({ rollback: baseline })
  }

  const choose = async (store, { type: forcedType } = {}) => {
    if (operation.current || awaitingOrder || (!needsChoice && !request?.add)) return
    const controller = new AbortController()
    operation.current = controller
    const { signal } = controller
    const intent = request || { uuid: source?.uuid, intent: 'add' }
    const baseline = originalOptions.current || order.options
    const type = forcedType ?? pickerWrite.current?.type ?? order.options?.type
    const previousDestinationUuid = order.carts?.[`businessId:${store.id}`]?.uuid || null
    const sourceProductIds = [...new Set((source?.products || []).map(cartProductId).filter(id => Number.isSafeInteger(id) && id > 0))]
    let changedType = false
    let transferred
    let addingAtDestination = false
    let dispatchedDirectAdd = false
    let verifiedAddCart
    setRequest(intent)
    setBusy(true)
    setFailure(null)
    try {
      if (pickerWrite.current && !await pickerWrite.current.promise) throw new Error('Order type change failed')
      signal.throwIfAborted()
      if (forcedType != null && forcedType !== currentOrder.current.options?.type) {
        const saved = await savePickerType(forcedType)
        if (!saved) throw new Error('Order type change failed')
        changedType = true
      }
      signal.throwIfAborted()
      if (hasSource && String(sourceId) !== String(store.id)) {
        transferred = await changeBusiness(sourceId, store.id, { signal, sourceUuid: source.uuid, previousDestinationUuid, franchiseId: menu.franchiseId })
        setChanges({ source, result: transferred, store })
      }
      let next
      if (intent.add && !signal.aborted) {
        addingAtDestination = true
        const addProductOnce = async ({ productId, quantity, submit }) => {
          if (dispatchedDirectAdd || signal.aborted) return false
          const destinationBefore = transferred?.cart || currentOrder.current.carts?.[`businessId:${store.id}`]
          const id = Number(productId)
          const expectedIncrease = Number(quantity)
          if (!Number.isSafeInteger(id) || id <= 0 || !Number.isFinite(expectedIncrease) || expectedIncrease <= 0) return false
          const before = productQuantity(destinationBefore, id)
          dispatchedDirectAdd = true
          try {
            if (await submit()) return true
          } catch { /* The server can apply the add even when the response is lost. */ }
          try {
            const verified = await refreshOrderOptions({ deferMalformedResponse: true, franchiseCartRead: true })
            verifiedAddCart = verified?.carts?.find(cart =>
              cart?.uuid && String(cart.business_id) === String(store.id) &&
              (!destinationBefore?.uuid || cart.uuid === destinationBefore.uuid) &&
              productQuantity(cart, id) >= before + expectedIncrease)
            return Boolean(verifiedAddCart)
          } catch {
            return false
          }
        }
        next = await intent.add(store, { type, signal, addProductOnce })
        if (!next?.cart && !next?.location) throw new Error('Could not add the item at this store')
      }
      if (signal.aborted && !transferred) {
        if (!dispatchedDirectAdd) signal.throwIfAborted()
        return
      }
      const cart = verifiedAddCart || next?.cart || transferred?.cart || source
      rememberStore(store, type, transferred ? { fromUuid: source.uuid, toUuid: transferred.cart.uuid } : undefined)
      resumeCart.current = intent.intent === 'cart' && !checkout
      finish(store, cart, next?.location, !!checkout)
    } catch (error) {
      // A committed transfer is final even if opening the requested new item failed.
      if (addingAtDestination && (dispatchedDirectAdd || transferred)) {
        setRequest(null)
        setFailure(null)
        setAddFailure({ productName: intent.productName, store, type, transferred: !!transferred })
        if (transferred) {
          rememberStore(store, type, { fromUuid: source.uuid, toUuid: transferred.cart.uuid })
          finish(store, transferred.cart, null, !!checkout)
        }
      } else if (transferred) {
        rememberStore(store, type, { fromUuid: source.uuid, toUuid: transferred.cart.uuid })
        finish(store, transferred.cart, null, !!checkout)
      } else if (error.code === 'cart.review_destination') {
        setFailure({ code: error.code, store, type: forcedType, appliedType: type, sourceUuid: source?.uuid, sourceProductIds })
      } else if (error.recoveryFailed && error.code !== 'cart.destination_occupied') {
        // Wait until the GET establishes whether the POST committed before undoing its order type.
        setFailure({ code: error.code, store, type: forcedType, appliedType: type, recoveryFailed: true, sourceUuid: source?.uuid, sourceProductIds, previousDestinationUuid, baseline, changedType, franchiseId: menu.franchiseId })
      } else {
        const restored = await restoreType(baseline, changedType)
        if (!restored) setFailure({ rollback: baseline })
        else if (!signal.aborted) setFailure({ code: error.code, store, type: forcedType })
      }
    } finally {
      operation.current = null
      setBusy(false)
    }
  }

  const retryRead = async () => {
    if (failure?.rollback) {
      if (await restoreType(failure.rollback, true)) dismiss()
    } else if (remote.failed) {
      remote.retry()
    } else if (failure?.recoveryFailed) {
      try {
        const result = await reconcileBusinessCart(sourceId, failure.store.id, failure)
        if (result.recovered) {
          setChanges({ result, store: failure.store })
          rememberStore(failure.store, failure.appliedType, { fromUuid: failure.sourceUuid, toUuid: result.cart.uuid })
          finish(failure.store, result.cart, null, !!checkout)
        } else if (await restoreType(failure.baseline, failure.changedType)) {
          setFailure({ ...failure, recoveryFailed: false, code: currentOrder.current.carts?.[`businessId:${sourceId}`]?.uuid === failure.sourceUuid ? failure.code : 'cart.not_found' })
        } else setFailure({ rollback: failure.baseline })
      } catch (error) {
        if (error.code === 'cart.review_destination') setFailure({ ...failure, code: error.code, recoveryFailed: false })
      }
    } else if (order.orderOptionsStatus === 'error') {
      const migrated = await ensureGuestDeliveryAddress({ retry: true })
      if (migrated === null) await refreshOrderOptions()
    } else menu.retry()
  }
  const goToOccupiedCart = () => {
    rememberStore(failure.store, order.options?.type)
    resumeCart.current = true
    finish(failure.store)
  }
  const readError = !!(failure?.rollback || failure?.recoveryFailed || remote.failed ||
    (awaitingOrder && order.orderOptionsStatus === 'error') || menu.mode === 'error')
  const selecting = !awaitingOrder && !unresolved && !remote.pending && (needsChoice || !!request?.add)
  const value = { menu, menuChoicePending, requestCart, chooseBeforeAdd, chooseForCart: needsChoice ? choose : null, checkoutBlocked }
  useEffect(() => { onValue?.(value) })
  return (
    <FranchiseCartActions value={value}>
      {children}
      {open && !addFailure && <CartDialog busy={busy} ready={selecting} readError={readError} failure={failure} onChoose={choose} onTypeChange={savePickerType} onRead={retryRead} onOccupied={goToOccupiedCart} onRetry={() => choose(failure.store, { type: failure.type })} onClose={close} />}
      {enabled && addFailure && (
        <LazyDialog open title={t('ERROR', 'Error')} size='sm' onClose={() => { setAddFailure(null); close() }}>
          <div data-doc-section='franchise-add-unconfirmed' role='alert'>
            <p>{addFailure.productName
              ? t('FRANCHISE_CART_ADD_UNCONFIRMED', 'We couldn’t add _PRODUCT_.').replace('_PRODUCT_', addFailure.productName)
              : t('FAILED_TO_ADD_PRODUCT', 'Failed to add product')}</p>
            <Button data-doc-control='franchise-add-review-store' onClick={() => {
              if (!addFailure.transferred) rememberStore(addFailure.store, addFailure.type)
              setAddFailure(null)
              finish(addFailure.store)
            }}>
              {t('GO_TO_STORE', 'Go to store')}
            </Button>
          </div>
        </LazyDialog>
      )}
      {enabled && changes && !busy && !addFailure && <CartChanges {...changes} onClose={() => setChanges(null)} />}
    </FranchiseCartActions>
  )
}
