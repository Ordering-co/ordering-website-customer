import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTheme } from 'styled-components'
import { useHistory, useLocation } from 'react-router-dom'
import { useConfig } from '~components/contexts/ConfigContext'
import { useEvent } from '~components/contexts/EventContext'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useOrder } from '~components/contexts/OrderContext'
import { useSite } from '~components/contexts/SiteContext'
import settings from '~/config'
import { CHANGE_STORE_PARAM, readChosenStore, saveChosenStore } from '~/utils/franchiseStore'
import { ORDER_TYPES, isDeliveryOrderType, orderTypesAllowedFromConfigs } from '~/utils/orderTypes'
import { franchiseSlug } from '~/utils/siteSettings'
import { themeStorePath } from '~/utils/singleStore'
import { applySearchOrderType, formatSearchQueryLocation, parseSearchQueryLocation } from '~/utils/searchQueryLocation'
import { isPreorderAvailable } from '~/utils/preorder'
import { checkSiteUrl } from '~ui/utils'
import { destinationProductLocation } from '~ui/src/components/BusinessProductsListing/franchise-destination'
import { useNearbyLocation } from '~ui/src/components/HomeNearby/nearbyLocation'
import { goToStore } from '~ui/src/components/HomeNearby/nearbyStores'
import { CartConflictDialog } from './CartConflictDialog'
import { annotate, assign, cartConflict, pointOf } from './storeSelection'

const MINUTE_MS = 60 * 1000

/** The clock of the statuses and the sort: it moves on without a reload. */
export const useNow = () => {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), MINUTE_MS)
    return () => clearInterval(id)
  }, [])
  return now
}

/**
 * The visitor's own location, asked of the browser only when they press "Use my location" (it is never asked by
 * itself): `{ status: 'idle' | 'asking' | 'granted' | 'denied', location }`.
 */
const useBrowserLocation = () => {
  const [geo, setGeo] = useState({ status: 'idle', location: null })
  const ask = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation?.getCurrentPosition) {
      setGeo({ status: 'denied', location: null })
      return
    }
    setGeo({ status: 'asking', location: null })
    navigator.geolocation.getCurrentPosition(
      (position) => setGeo({ status: 'granted', location: pointOf({ lat: position?.coords?.latitude, lng: position?.coords?.longitude }) }),
      () => setGeo({ status: 'denied', location: null }),
      { maximumAge: 10 * 60 * 1000, timeout: 10000 }
    )
  }, [])
  return [geo, ask]
}

/**
 * Entering a store from the selector: the store is remembered (`saveChosenStore`, with the order type it was chosen
 * with) and opened like the listing opens it. When the order already holds products from ANOTHER store of the
 * franchise, it asks first (`CartConflictDialog`): the cart stays where it is, Ordering keeps one per store.
 * `enter(store, { type })` (a type, to change the order's before entering: "Order pickup"); `dialog` is what to render.
 * `enter(store, { product })` (`{ id, category_id }` of that store's menu) opens the product on the store's page, as
 * the franchise menu does ; keeping another store's cart goes to that store, without it.
 */
export const useStoreEntry = ({ stores, franchise }) => {
  const theme = useTheme()
  const history = useHistory()
  const [events] = useEvent()
  const [{ site }] = useSite()
  const [orderState, { changeType }] = useOrder()
  const [pending, setPending] = useState(null)
  // the store of an entry by itself whose dialog was closed without choosing: it is not entered again, the selector is drawn
  const [declinedId, setDeclinedId] = useState(null)
  const type = orderState?.options?.type ?? null
  const template = checkSiteUrl(site?.business_url_template, '/store/:business_slug')

  const go = (store, entryType, replace, product) => {
    saveChosenStore(franchise, store, entryType)
    if (product) history.push(destinationProductLocation({ theme, site, store, requested: product, product }))
    // a store entered by itself (the only one) replaces the selector in the history: Back must not land on a page that sends on again
    else if (replace && store.slug) history.replace(themeStorePath(theme, site, store.slug))
    else goToStore(events, template, store)
  }
  const commit = async (store, forcedType, replace, product) => {
    if (forcedType != null && forcedType !== type) await changeType(forcedType)
    go(store, forcedType ?? type, replace, product)
  }
  const enter = (store, { type: forcedType, replace = false, product } = {}) => {
    const conflict = cartConflict({ carts: orderState?.carts, stores, target: store, currentId: readChosenStore(franchise)?.id })
    if (conflict) setPending({ store, conflict, type: forcedType, replace, product })
    else commit(store, forcedType, replace, product)
  }
  // (`replace` is kept: an entry by itself that asked is still in place of the selector, so Back must not return to it and ask again)
  const dialog = pending
    ? (
      <CartConflictDialog
        conflict={pending.conflict}
        target={pending.store}
        onChange={() => { setPending(null); commit(pending.store, pending.type, pending.replace, pending.product) }}
        onKeep={() => { setPending(null); go(pending.conflict.store || pending.store, type, pending.replace) }}
        onClose={() => { setPending(null); if (pending.replace) setDeclinedId(String(pending.store.id)) }}
      />
      )
    : null
  return { enter, dialog, declinedId }
}

/** Enters `store` once (by itself, without a click) when `enabled`: the franchise's only store, the only one that delivers. */
export const useDirectEntry = (store, enter, enabled) => {
  const done = useRef(null)
  useEffect(() => {
    if (!enabled || !store || done.current === store.id) return
    done.current = store.id
    enter(store, { replace: true })
  }, [enabled, store?.id])
}

/**
 * Everything the four designs share, in one object (`ctx`): the stores with their distance and status, the order's
 * type and address, the visitor's point, what `assign` decides, and the actions (open the address, ask the browser's
 * location, change the type, enter a store).
 * `stores`: `useFranchiseLocations().data`; `deliverIds`: a Set of the ids that deliver to the order's address, or null.
 */
export const useStoreSelector = ({ stores, deliverIds, openAddress, onChoose, onTypeChange }) => {
  const theme = useTheme()
  const location = useLocation()
  const [languageState, t] = useLanguage()
  const [{ configs }] = useConfig()
  const [orderState, { changeType }] = useOrder()
  const now = useNow()
  const franchise = franchiseSlug(theme, settings)
  const query = new URLSearchParams(location.search)
  const changeStore = !!onChoose || query.get(CHANGE_STORE_PARAM) === '1'

  const type = orderState?.options?.type || ORDER_TYPES.DELIVERY
  const delivery = isDeliveryOrderType(type)
  const orderAddress = orderState?.options?.address?.address
  const orderHasAddress = !!formatSearchQueryLocation(orderState?.options?.address?.location)
  const linkPoint = parseSearchQueryLocation(location.search)
  // The home's link (`?order_type=&address=&lat=&lng=`): without an address of the order, the typed text is the place
  // that is shown and, for a delivery, its point answers who delivers. None of it is saved as the order's address.
  const linkAddress = (query.get('address') || '').trim()
  const address = typeof orderAddress === 'string' && orderAddress ? orderAddress : orderHasAddress ? '' : linkAddress
  const hasAddress = orderHasAddress || (delivery && !!linkPoint)
  const nearby = useNearbyLocation(linkPoint)
  const [geo, askLocation] = useBrowserLocation()
  // a delivery is measured from its address; the browser's location only ranks pickups
  const point = geo.location && !(delivery && hasAddress) ? geo.location : nearby.location

  const annotated = useMemo(() => annotate(stores || [], point, now), [stores, point?.lat, point?.lng, now])
  const allowed = orderTypesAllowedFromConfigs(configs)
  // the link's order type is applied once it is read (the order loaded, the types known), not again if the visitor changes it
  const linkType = useRef(null)
  const wantedType = query.get('order_type')
  useEffect(() => {
    if (!wantedType || linkType.current === wantedType || orderState?.loading || !allowed.length) return
    linkType.current = wantedType
    applySearchOrderType({ search: location.search, activeType: orderState?.options?.type, allowedTypes: configs?.order_types_allowed?.value, changeType: onTypeChange || changeType })
  }, [wantedType, orderState?.loading, allowed.length])
  const deliveryType = allowed.find(isDeliveryOrderType)
  const pickupType = allowed.find((value) => !isDeliveryOrderType(value) && value !== ORDER_TYPES.RESERVATION)
  const entry = useStoreEntry({ stores: annotated, franchise })
  const enter = onChoose || entry.enter
  const plan = useMemo(() => {
    const decided = assign({ stores: annotated, delivery, deliverIds, changeStore, pickup: pickupType != null })
    // an entry by itself the visitor declined (the cart dialog was closed): the design is drawn with that store highlighted, as with ?change_store=1
    return decided.direct && String(decided.direct.id) === entry.declinedId ? { ...decided, direct: null, highlightId: decided.direct.id } : decided
  }, [annotated, delivery, deliverIds, changeStore, pickupType, entry.declinedId])
  // the `steps` design's step lives here: the selector goes back to its skeleton while something loads and the design is drawn again
  const [step, setStep] = useState(null)
  // the visitor moved the step (not the design's own first one): the design moves the focus to the new panel, also when it is drawn again after a skeleton
  const stepMoved = useRef(false)

  const remembered = useMemo(() => readChosenStore(franchise), [franchise])

  return {
    t,
    language: languageState?.language?.code,
    franchise,
    step,
    setStep,
    stepMoved,
    moveStep: (value) => { stepMoved.current = true; setStep(value) },
    // scheduling is on (the condition of the store page's "Schedule"): a closed location can be ordered from
    preorder: isPreorderAvailable({ configs, orderType: type }),
    stores: annotated,
    plan,
    type,
    delivery,
    address,
    hasAddress,
    point,
    nearby,
    geo,
    askLocation,
    now,
    changeStore,
    rememberedId: remembered?.id ?? null,
    openAddress,
    enter,
    // `pickup`: a store a delivery does not reach is entered as a pickup (the order's type changes first)
    order: (store, { pickup = false } = {}) => enter(store, pickup ? { type: pickupType } : {}),
    dialog: entry.dialog,
    deliveryType,
    pickupType,
    onTypeChange,
    setType: (value) => value != null && (onTypeChange || changeType)(value)
  }
}
