import React, { useCallback, useLayoutEffect, useRef, useState } from 'react'
import loadable from '@loadable/component'
import { useHistory, useLocation } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useOrder } from '~components/contexts/OrderContext'
import { HeaderCartButton } from '~ui/src/components/HeaderOption/HeaderCartButton'
import { LazyDialog } from '~ui/src/components/Overlay/lazyOverlay'
import { useWindowSize } from '~ui/hooks/useWindowSize'
import { cartItemsCount } from '~/utils/cartItemsCount'
import { themeVisible } from '~/utils/themeVisibility'
import { lazyRetry } from '../../../../components/LazyRetry'

const CartPopover = loadable(() => lazyRetry(() => import('~ui/src/components/CartPopover')).then((m) => m.CartPopover))
const CartContent = loadable(() => lazyRetry(() => import('~ui/src/components/CartContent')).then((m) => m.CartContent))
const preloadCart = () => { CartContent.preload()?.catch?.(() => {}) }
const DRAWER_BREAKPOINT = 768

export const MarketplaceCart = ({ auth, visible }) => {
  const theme = useTheme()
  const [, t] = useLanguage()
  const [orderState] = useOrder()
  const history = useHistory()
  const location = useLocation()
  const { width } = useWindowSize()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [dialogOpen, setDialogOpen] = useState(false)
  const trigger = useRef(null)
  const focusAfterDismiss = useRef(null)
  const restoreTriggerFocus = useCallback(() => {
    const pending = focusAfterDismiss.current
    if (!pending) return
    queueMicrotask(() => {
      if (focusAfterDismiss.current !== pending) return
      const current = trigger.current
      if (!current?.button.isConnected) return
      const { button, drawer } = current
      const { activeElement, body, defaultView } = button.ownerDocument
      // The resize render or the lazy drawer button may still be pending after dismissal.
      if (drawer !== (defaultView.innerWidth > DRAWER_BREAKPOINT)) return
      focusAfterDismiss.current = null
      if (activeElement === body && history.location === pending.location) button.focus({ preventScroll: true })
    })
  }, [history])
  const setTrigger = useCallback((button, drawer) => {
    trigger.current = button ? { button, drawer } : null
    restoreTriggerFocus()
  }, [restoreTriggerFocus])
  const setDrawerTrigger = useCallback((button) => setTrigger(button, true), [setTrigger])
  const setDialogTrigger = useCallback((button) => setTrigger(button, false), [setTrigger])
  useLayoutEffect(() => {
    if (!visible || drawerOpen || dialogOpen) focusAfterDismiss.current = null
    else restoreTriggerFocus()
  }, [visible, drawerOpen, dialogOpen, restoreTriggerFocus])

  // The opener can be replaced at this breakpoint, so the cart owns the return focus for both layers.
  const dismissCart = () => {
    if (visible && (drawerOpen || dialogOpen)) focusAfterDismiss.current ??= { location }
    setDrawerOpen(false)
    setDialogOpen(false)
  }

  // Keep the open layer mounted: its cart owns the product editor and its unsaved selections.
  if (!visible && !drawerOpen && !dialogOpen) return null
  const showDrawer = drawerOpen || (!dialogOpen && width > DRAWER_BREAKPOINT)
  const carts = Object.values(orderState.carts || {}).filter((cart) => cart?.products?.length || cart?.reservation)
  const count = themeVisible(theme, 'header.cart_count') ? cartItemsCount(carts) : null

  return (
    <>
      {showDrawer
        ? (
          <CartPopover
            fallback={visible ? <HeaderCartButton count={count} disabled /> : null}
            triggerHidden={!visible}
            triggerRef={setDrawerTrigger}
            open={drawerOpen}
            carts={carts}
            auth={auth}
            location={location}
            onClick={() => setDrawerOpen((open) => !open)}
            onClose={dismissCart}
            finalFocus={false}
          />
          )
        : visible && (
          <HeaderCartButton
            ref={setDialogTrigger}
            data-doc-control='cart-open'
            count={count}
            onPointerEnter={preloadCart}
            onFocus={preloadCart}
            onTouchStart={preloadCart}
            aria-haspopup='dialog'
            onClick={() => setDialogOpen(true)}
          />
        )}
      {dialogOpen && (
        <LazyDialog legacyMaxWidth title={t('YOUR_CART', 'Your cart')} open size='lg' onClose={dismissCart} finalFocus={false}>
          <CartContent isCartPopover carts={carts} isOrderStateCarts={!!orderState.carts} onClose={dismissCart} />
        </LazyDialog>
      )}
    </>
  )
}
