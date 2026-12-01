import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { useTheme } from 'styled-components'
import loadable from '@loadable/component'
import Skeleton from 'react-loading-skeleton'
import 'react-loading-skeleton/dist/skeleton.css'

import { useApi } from '~components/contexts/ApiContext'
import { useSession } from '~components/contexts/SessionContext'
import { useWebsocket } from '~components/contexts/WebsocketContext'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useToast, ToastType } from '~components/contexts/ToastContext'
import { DialogOverlay } from '~ui/src/components/Overlay/overlays'
import { Button } from '~ui/src/design-system/components/Button'
import { StripeElementsForm } from '~ui/src/components/StripeElementsForm'
import { Icon } from '~ui/src/design-system/components/Icon'
import { NotFoundSource } from '~ui/src/components/NotFoundSource'
import { lazyRetry } from '~/components/LazyRetry'

import { GATEWAY_STATUS, useSavedCardsGateway } from './useSavedCardsGateway'
import { SAVED_CARDS_TEMPLATE_WALLET, savedCardsTemplate } from './savedCardsTemplate'
import { apiMessage, normalizeCard } from './cardData'
import { Trust } from './parts'
import {
  Container,
  Header,
  CardsList,
  StateActions,
  Announce,
  IframeWrapper
} from './styles'

const DUMMY_BUSINESS_ID = -1
const BRAINTREE_PLUGIN_ORIGIN = 'https://paypal-braintree.plugins.orderingplus.com'
const NO_REMOVAL = { card: null, status: 'idle', error: '' }

const CardsSkeleton = () => (
  <CardsList>
    <Skeleton height={56} />
    <Skeleton height={56} />
  </CardsList>
)

// The designs of the saved cards load when the theme asks for one (only the chosen design is downloaded). While one
// loads, the list's own skeleton.
const designs = { fallback: <CardsSkeleton /> }
const ListCards = loadable(() => lazyRetry(() => import('./layouts/ListCards')), designs)
const WalletCards = loadable(() => lazyRetry(() => import('./layouts/WalletCards')), designs)

export const SavedCards = () => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const [ordering] = useApi()
  const [{ token, user }] = useSession()
  const socket = useWebsocket()
  const [, { showToast }] = useToast()
  const { gateway, paymethodId, status: gatewayStatus, retry: retryGateway } = useSavedCardsGateway()
  const gatewayReady = gatewayStatus === GATEWAY_STATUS.ready
  const template = savedCardsTemplate(theme)

  const [cardsState, setCardsState] = useState({ loading: true, cards: [], error: null })
  const [addModalOpen, setAddModalOpen] = useState(false)
  const [publicKey, setPublicKey] = useState(null)
  const [removal, setRemoval] = useState(NO_REMOVAL)
  const [announce, setAnnounce] = useState('')
  const addRef = useRef(null)
  const [refocusAdd, setRefocusAdd] = useState(false)

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
    'X-App-X': ordering.appId,
    'X-INTERNAL-PRODUCT-X': ordering.appInternalName,
    'X-Socket-Id-X': socket?.getId()
  }

  const loadCards = useCallback(async () => {
    if (!gatewayReady) return
    setCardsState(prev => ({ ...prev, loading: true, error: null }))
    try {
      if (gateway === 'braintree') {
        const response = await fetch(`${ordering.root}/users/${user.id}/paymethods/${paymethodId}/paymethods`, { headers, method: 'GET' })
        const content = await response.json()
        if (content.error) throw new Error(Array.isArray(content.result) ? content.result[0] : content.result)
        const cards = content.result.map(card => ({ ...card, ...card.type_data, id: card.id, card_token: card.external_id }))
        setCardsState({ loading: false, cards, error: null })
      } else {
        const { content: { error, result } } = await ordering.setAccessToken(token).paymentCards(DUMMY_BUSINESS_ID, user.id).get()
        if (error) throw new Error(Array.isArray(result) ? result[0] : result)
        setCardsState({ loading: false, cards: result || [], error: null })
      }
    } catch (err) {
      setCardsState({ loading: false, cards: [], error: err.message || String(err) })
    }
  }, [gatewayReady, gateway, paymethodId, ordering, token, user])

  useEffect(() => {
    if (gatewayStatus === GATEWAY_STATUS.loading) {
      // asking the gateway again (Retry): the cards are not known until it answers, not "none"
      setCardsState(prev => (prev.loading ? prev : { ...prev, loading: true }))
      return
    }
    if (gatewayReady) loadCards()
    else setCardsState({ loading: false, cards: [], error: null })
  }, [gatewayStatus, gatewayReady, loadCards])

  useEffect(() => {
    if (gateway !== 'stripe' || !addModalOpen || publicKey) return
    const getCredentials = async () => {
      try {
        const { content: { result } } = await ordering.setAccessToken(token).paymentCards().getCredentials()
        setPublicKey(result?.publishable)
      } catch (err) {
        showToast(ToastType.Error, err.message)
      }
    }
    getCredentials()
  }, [gateway, addModalOpen, publicKey, ordering, token])

  useEffect(() => {
    if (gateway !== 'braintree' || !addModalOpen) return
    const handleMessage = (event) => {
      if (event?.origin !== BRAINTREE_PLUGIN_ORIGIN) return
      let payment
      try {
        payment = typeof event.data === 'string' ? JSON.parse(event.data) : event.data
      } catch (parseError) {
        return
      }
      if (payment?.action === 'card' && !payment?.data?.transient_token) {
        setAddModalOpen(false)
        loadCards()
      }
    }
    window.addEventListener('message', handleMessage)
    return () => window.removeEventListener('message', handleMessage)
  }, [gateway, addModalOpen, loadCards])

  // The gateway's answer to a removal: `''` when the card is gone, else why it is not (its own words when it gave them)
  const removeAtGateway = async (card) => {
    if (gateway === 'braintree') {
      const response = await fetch(`${ordering.root}/users/${user.id}/paymethods/${paymethodId}/paymethods/${card.id}`, { method: 'DELETE', headers })
      const { error, result } = await response.json()
      return error ? apiMessage(result) || ' ' : ''
    }
    const { content: { error, result } } = await ordering.paymentCards(DUMMY_BUSINESS_ID, user.id, card.id).delete()
    return error ? apiMessage(result) || ' ' : ''
  }

  // the card the customer is being asked about now: a failure that arrives after Cancel does not bring the question back
  const asked = useRef(null)
  const askRemove = (card) => { asked.current = card; setRemoval({ card, status: 'idle', error: '' }) }
  const cancelRemove = () => { asked.current = null; setRemoval(NO_REMOVAL) }
  const confirmRemove = async () => {
    const { card } = removal
    if (!card || removal.status === 'working') return
    setRemoval({ card, status: 'working', error: '' })
    let failure
    try {
      failure = await removeAtGateway(card)
    } catch (err) {
      failure = err.message || ' '
    }
    if (failure) {
      if (asked.current !== card) return
      setRemoval({ card, status: 'error', error: failure.trim() })
      return
    }
    setCardsState(prev => ({ ...prev, cards: prev.cards.filter(c => c.id !== card.id) }))
    asked.current = null
    setRemoval(NO_REMOVAL)
    setAnnounce(t('CARD_REMOVED', 'Card removed'))
    // the card that had the focus is gone: it goes to the way to add another
    setRefocusAdd(true)
  }
  // ...as soon as it can take it: while the question is still leaving (WebKit keeps the focus in a closing dialog, and
  // the wallet's button is not focusable for a few frames) a single focus() would be lost, so it is tried again each frame
  useEffect(() => {
    if (!refocusAdd || removal.card) return
    let frame
    let tries = 0
    const focusAdd = () => {
      const button = addRef.current
      button?.focus?.()
      if (document.activeElement === button || ++tries > 60) return setRefocusAdd(false)
      frame = requestAnimationFrame(focusAdd)
    }
    focusAdd()
    return () => cancelAnimationFrame(frame)
  }, [refocusAdd, removal.card])

  const onNewStripeCard = () => {
    setAddModalOpen(false)
    loadCards()
  }

  const cards = useMemo(() => cardsState.cards.map(card => normalizeCard(card)), [cardsState.cards])

  const braintreeIframeUrl = `${BRAINTREE_PLUGIN_ORIGIN}/${ordering.project}/views/card_form/user/${user?.id}/business/${DUMMY_BUSINESS_ID}?access_token=${token}&language=${ordering.language}`
  const gatewayFailed = gatewayStatus === GATEWAY_STATUS.error
  const showLoading = gatewayStatus === GATEWAY_STATUS.loading || (gatewayReady && cardsState.loading)
  const showUnavailable = !showLoading && gatewayStatus === GATEWAY_STATUS.unavailable
  const showError = !showLoading && (gatewayFailed || (gatewayReady && !!cardsState.error))
  const showCards = !showLoading && gatewayReady && !cardsState.error && cards.length > 0
  const showEmpty = !showLoading && gatewayReady && !cardsState.error && cards.length === 0
  let documentationState = 'ready'
  if (showLoading) documentationState = 'loading'
  else if (showUnavailable) documentationState = 'unavailable'
  else if (showError) documentationState = 'error'
  else if (showEmpty) documentationState = 'empty'

  const Design = template === SAVED_CARDS_TEMPLATE_WALLET ? WalletCards : ListCards
  const design = {
    cards,
    removal,
    addRef,
    onAdd: () => setAddModalOpen(true),
    onAskRemove: askRemove,
    onCancelRemove: cancelRemove,
    onConfirmRemove: confirmRemove
  }

  return (
    <Container
      data-doc-section='saved-cards'
      data-doc-state={documentationState}
      data-doc-template={template}
    >
      <Header>
        <h1>{t('MY_CARDS', 'My cards')}</h1>
        {/* the wallet adds with its last, blank card */}
        {showCards && template !== SAVED_CARDS_TEMPLATE_WALLET && (
          <Button ref={addRef} data-doc-control='saved-card-add' onClick={() => setAddModalOpen(true)}>
            <Icon name='plusLg' />{t('ADD_CARD', 'Add card')}
          </Button>
        )}
      </Header>

      {showLoading && <CardsSkeleton />}

      {/* the empty state of the app (NotFoundSource, the theme's
          empty.not_found), a section of the page's h1; the error its error */}
      {showUnavailable && (
        <NotFoundSource variant='empty' headingLevel='h2' icon='creditCardFront' content={t('SAVED_CARDS_NOT_SAVED_HERE', 'This store does not save cards. You will enter your card each time you pay.')} />
      )}

      {showError && (
        <NotFoundSource headingLevel='h2' icon='creditCardFront' content={t('SAVED_CARDS_LOAD_FAILED', 'We could not load your cards.')}>
          <StateActions>
            <Button type='button' appearance='outline' data-doc-control='saved-cards-retry' onClick={gatewayFailed ? retryGateway : loadCards}>
              {t('RETRY', 'Retry')}
            </Button>
          </StateActions>
        </NotFoundSource>
      )}

      {showEmpty && (
        <>
          <Trust />
          <NotFoundSource variant='empty' headingLevel='h2' icon='creditCardFront' content={t('NO_SAVED_CARDS', 'You have no saved cards yet.')}>
            <StateActions>
              <Button ref={addRef} type='button' data-doc-control='saved-card-add' onClick={() => setAddModalOpen(true)}>
                <Icon name='plusLg' />{t('ADD_CARD', 'Add card')}
              </Button>
            </StateActions>
          </NotFoundSource>
        </>
      )}

      {showCards && (
        <>
          <Trust />
          <Design d={design} />
        </>
      )}

      <Announce role='status' aria-live='polite'>{announce}</Announce>

      {addModalOpen && (
        <DialogOverlay
          open={addModalOpen}
          title={t('ADD_CARD', 'Add card')}
          onClose={() => setAddModalOpen(false)}
          size='md'
        >
          {gateway === 'braintree'
            ? (
            <IframeWrapper>
              <iframe title={t('CARD_FORM', 'Card form')} src={braintreeIframeUrl} />
            </IframeWrapper>
              )
            : publicKey
              ? (
              <StripeElementsForm
                publicKey={publicKey}
                businessId={DUMMY_BUSINESS_ID}
                toSave
                onNewCard={onNewStripeCard}
                onCancel={() => setAddModalOpen(false)}
              />
                )
              : (
              <Skeleton height={200} />
                )}
        </DialogOverlay>
      )}
    </Container>
  )
}
