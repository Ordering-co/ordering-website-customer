import React, { useEffect, useRef, useState } from 'react'
import loadable from '@loadable/component'
import { useLocation } from 'react-router-dom'
import settings from '../../config'
import { useCookieConsent } from '../../contexts/CookieConsentContext'
import { lazyRetry } from '../LazyRetry'
import { firstEligibleModal, isExcludedPath, isMobileViewport, markSeen, MODAL_SLOTS, siteApp, siteModal, trackModalEvent } from '../../utils/siteModals'

// The window is out of the first load : it loads when the first modal is about to open.
const SiteModal = loadable(() => lazyRetry(() => import('~ui/src/components/SiteModal')).then((m) => m.SiteModal))

const OPEN_RETRY_MS = 1000

// Dev only (`?site_modal=m1|m2|m3`, the build drops it): QA opens the slot at once, ignoring its
// trigger, frequency, dates, device and page toggles (it still needs `enabled` and a template); never in the checkout.
const forcedModal = import.meta.env.DEV
  ? (theme, pathname) => {
      const slot = new URLSearchParams(window.location.search).get('site_modal')
      const modal = MODAL_SLOTS.includes(slot) && !isExcludedPath(pathname) ? siteModal(theme, slot) : null
      if (!modal?.enabled || modal.template === 'none' || (modal.template === 'app' && !siteApp(theme, settings).hasApp)) return null
      return { slot, modal, forced: true }
    }
  : () => null

// Base UI's Dialog/Sheet set role="dialog" without aria-modal: any visible dialog (cart, product, login) blocks this one
const anotherDialogOpen = () =>
  [...document.querySelectorAll('[role="dialog"], [role="alertdialog"], [aria-modal="true"]')]
    .some((el) => !el.closest('[hidden], [aria-hidden="true"]'))

const scrolledPercent = () => {
  const el = document.scrollingElement || document.documentElement
  const max = el.scrollHeight - el.clientHeight
  // shortcut: a page that does not scroll never reaches a scroll trigger; use on_enter or delay there
  return max > 0 ? (el.scrollTop / max) * 100 : 0
}

/**
 * Opens the site's modal (`site.modals`, implementation notes): the first slot the customer may see on this
 * page, when its trigger fires, never over another dialog nor the cookie notice. It decides when
 * and records it (frequency, events); the window is SiteModal.
 * @param {{ theme: object }} props the app theme (src/utils/appTheme.js)
 */
export const SiteModalLayer = ({ theme }) => {
  const { pathname } = useLocation()
  const { isConsentEnabled, isConsentResolved, consentStatus } = useCookieConsent()
  const [candidate, setCandidate] = useState(null)
  const [shown, setShown] = useState(false)
  const [open, setOpen] = useState(false)
  const candidateRef = useRef(null)
  const openRef = useRef(false)
  const forcedDone = useRef(new Set())
  const cookieBlockedRef = useRef(true)
  cookieBlockedRef.current = !isConsentResolved || (isConsentEnabled && consentStatus === 'unknown')

  // Each page view picks its slot again; what was open when the customer moved on counts as seen.
  useEffect(() => {
    const previous = candidateRef.current
    if (openRef.current && previous && !previous.forced) markSeen(previous.slot, previous.modal)
    openRef.current = false
    setOpen(false)
    setShown(false)
    let next = null
    if (!isExcludedPath(pathname)) {
      next = forcedModal(theme, pathname)
      if (next && forcedDone.current.has(next.slot)) next = null
      next = next || firstEligibleModal(theme, pathname, settings)
    }
    candidateRef.current = next
    setCandidate(next)
  }, [pathname, theme])

  useEffect(() => {
    if (!candidate) return undefined
    const { slot, modal, forced } = candidate
    let stopped = false
    let timer
    const cleanups = []

    const show = () => {
      if (stopped) return
      if (cookieBlockedRef.current || anotherDialogOpen()) {
        timer = setTimeout(show, OPEN_RETRY_MS)
        return
      }
      if (forced) forcedDone.current.add(slot)
      openRef.current = true
      setShown(true)
      setOpen(true)
      trackModalEvent('modal_view', slot, modal)
    }
    const listen = (target, event, handler, options) => {
      target.addEventListener(event, handler, options)
      cleanups.push(() => target.removeEventListener(event, handler, options))
    }

    if (forced || modal.trigger === 'on_enter') show()
    else if (modal.trigger === 'delay') timer = setTimeout(show, modal.delay_seconds * 1000)
    else if (modal.trigger === 'scroll') {
      const onScroll = () => {
        if (scrolledPercent() < modal.scroll_percent) return
        cleanups.forEach((undo) => undo())
        show()
      }
      listen(window, 'scroll', onScroll, { passive: true })
      onScroll()
    } else if (modal.trigger === 'exit_intent' && !isMobileViewport()) {
      // the mouse leaves through the top of the page, towards the tabs and the address bar
      listen(document, 'mouseout', (event) => {
        if (event.relatedTarget || event.clientY > 0) return
        cleanups.forEach((undo) => undo())
        show()
      })
    }

    return () => {
      stopped = true
      clearTimeout(timer)
      cleanups.forEach((undo) => undo())
    }
  }, [candidate])

  // the checkout never paints a frame of it: do not wait for the effect that drops the candidate
  if (!candidate || !shown || isExcludedPath(pathname)) return null
  const { slot, modal, forced } = candidate

  const handleClose = (reason) => {
    if (!openRef.current) return
    openRef.current = false
    setOpen(false)
    trackModalEvent('modal_close', slot, modal, { modal_reason: reason })
    if (!forced) markSeen(slot, modal)
  }
  const handleAction = ({ kind }) => {
    trackModalEvent('modal_click', slot, modal, { modal_action: kind })
    if (!forced) markSeen(slot, modal)
    // a link takes the visitor away: the window closes (no modal_close: the click says it); copying the code keeps it open
    if (kind !== 'copy_code') {
      openRef.current = false
      setOpen(false)
    }
  }

  return (
    <SiteModal
      slot={slot}
      modal={modal}
      open={open}
      onClose={handleClose}
      onAction={handleAction}
      appLinks={siteApp(theme, settings).appLinks}
    />
  )
}
