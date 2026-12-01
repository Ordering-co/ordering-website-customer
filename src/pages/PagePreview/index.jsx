import React, { Component, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Helmet } from 'react-helmet'
import settings from '~/config'
import { useSiteNavigation } from '~/utils/siteNavigation'
import { SIGNUP_DASHBOARD_URL } from '~/utils/vendorLinks'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useLoadDeadline } from '~ui/src/hooks/useLoadDeadline'
import { CustomPageView } from '../CustomPage/View'
import { PREVIEW_ERROR, PREVIEW_MESSAGE, PREVIEW_READY, isPreviewOrigin, previewOrigins, previewPageOf, referrerOrigin } from './previewPage'

const DEV = !!import.meta.env.DEV

// A page that fails while it draws tells the Dashboard and leaves the view on its error, instead of taking the frame down
class DrawBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError () {
    return { failed: true }
  }

  componentDidCatch (error) {
    this.props.onError(error?.message || 'The page could not be drawn')
  }

  render () {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

/**
 * `/__preview/page`: the draft of a page that the Dashboard's Builder frames, drawn as the site draws it (the chosen home's header and
 * footer, the theme, the live data). The page comes in a message from an allowed origin (previewPage.js has the contract); until
 * it arrives, the view is the page's skeleton, which ends in the error with "Retry" like every loading. Never indexed.
 */
export const PagePreview = () => {
  const [{ language }] = useLanguage()
  const { navigation } = useSiteNavigation()
  const [received, setReceived] = useState({ payload: null, version: 0 })
  const [drawError, setDrawError] = useState(null)
  // the origin of the first valid message: the answers that follow go only there
  const parentOrigin = useRef(null)
  const allowed = useMemo(() => previewOrigins(settings, [SIGNUP_DASHBOARD_URL, settings.url_dashboard]), [])

  const tell = useCallback((message) => {
    if (typeof window === 'undefined' || window.parent === window) return
    // never to '*': without a known parent origin it goes to each allowed one (the browser delivers it only to the one that matches)
    const known = parentOrigin.current ?? referrerOrigin(document.referrer, allowed, DEV)
    for (const origin of known ? [known] : allowed) window.parent.postMessage(message, origin)
  }, [allowed])
  const ready = useCallback(() => tell({ type: PREVIEW_READY }), [tell])

  useEffect(() => {
    const onMessage = (event) => {
      if (event.source !== window.parent || !isPreviewOrigin(event.origin, allowed, DEV) || event.data?.type !== PREVIEW_MESSAGE) return
      parentOrigin.current = event.origin
      setDrawError(null)
      setReceived(({ version }) => ({ payload: event.data.page, version: version + 1 }))
    }
    window.addEventListener('message', onMessage)
    ready()
    return () => window.removeEventListener('message', onMessage)
  }, [allowed, ready])

  const code = language?.code
  const converted = useMemo(() => {
    if (!received.version) return { page: null, error: null }
    try {
      return { page: previewPageOf(received.payload, [code, settings.api?.language]), error: null }
    } catch (error) {
      return { page: null, error: error.message }
    }
  }, [received, code])

  const waiting = !converted.page && !converted.error
  const { timedOut, restart } = useLoadDeadline(waiting, { label: 'page_preview' })
  const error = converted.error || drawError || (timedOut ? 'The Dashboard did not send a page to preview' : null)
  useEffect(() => {
    if (error) tell({ type: PREVIEW_ERROR, message: error })
  }, [error, tell])

  const status = error ? 'error' : converted.page ? 'ready' : 'loading'
  const retry = () => { restart(); setDrawError(null); ready() }
  const view = <CustomPageView page={converted.page} status={status} retry={retry} navigation={navigation} />

  return (
    <>
      <Helmet>
        <meta name='robots' content='noindex,nofollow' />
      </Helmet>
      <DrawBoundary key={received.version} onError={setDrawError} fallback={<CustomPageView page={null} status='error' retry={retry} navigation={navigation} />}>
        {view}
      </DrawBoundary>
    </>
  )
}

export default PagePreview
