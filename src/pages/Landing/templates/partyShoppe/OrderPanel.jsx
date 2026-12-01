import React, { useId, useState } from 'react'
import { useTheme } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useSite } from '~components/contexts/SiteContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Chip } from '~ui/src/design-system/components/Chip'
import { Icon } from '~ui/src/design-system/components/Icon'
import { Input } from '~ui/src/design-system/components/Input'
import { Radio, RadioGroup } from '~ui/src/design-system/components/Radio'
import { ORDER_TYPES } from '~/utils/orderTypes'
import { isPlainClick } from '../../chrome/navigate'
import { storeOrderPath, useStoreSelector } from '../../sections/FranchiseHome/storeEntry'
import { fill } from '../../sections/FranchiseHome/text'
import { useStatusLine } from '../../sections/Locations'
import { acceptsOnlineOrders, callHref } from '../../sections/Locations/orderingMode'
import { Block } from '../editorial/styles'
import { FieldLabel, Fine, Near, Panel, PanelTitle, Pin, Stack, StorePick } from './styles'
import { shopLabel } from './text'
import { pickStore, useOrderStore, useStoreOrdering } from './useOrderStore'

/**
 * The panel that starts the order : Pickup or Delivery (only the types the project takes) and, for pickup, the
 * shop it starts at, already chosen (`useOrderStore`: the one picked here, the remembered one, the nearest, else the main store), with
 * its status and distance, "Change" (the store selector) and the other nearby shops one tap away. The button enters that store
 * through the selector's own entry (`useStoreOrdering`: it remembers the store, sets pickup and asks first when the cart holds another
 * store's products); for delivery it takes the address to the selector, as the brand's finder does. A shop that takes phone
 * orders only has Call instead. Nothing is added to the cart here.
 *
 * The Party Shoppe home paints it as is; the Deals home  shares it and words it its own way:
 * - `first`: `pickup` (default) or `delivery`, the type that starts selected and comes first in the switch
 * - `labels`: `{ pickup, button }`, the pickup switch's text and one text for both buttons ("Order online"); the default is the Party Shoppe's own
 */
export const OrderPanel = ({ first = 'pickup', labels = {} }) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const [{ site }] = useSite()
  const [{ parseDistance }] = useUtils()
  const selector = useStoreSelector()
  const statusOf = useStatusLine()
  const { store, km, nearest, others, loading } = useOrderStore()
  const { entry, pickup, delivery } = useStoreOrdering()
  const titleId = useId()
  const allowed = { pickup, delivery }
  const types = (first === 'delivery' ? ['delivery', 'pickup'] : ['pickup', 'delivery']).filter((type) => allowed[type])
  const [chosen, setChosen] = useState(first)
  const type = types.includes(chosen) ? chosen : types[0] || 'pickup'
  const [address, setAddress] = useState('')

  const status = store ? statusOf(store) : null
  const online = store ? acceptsOnlineOrders(store) : false
  const call = store && !online ? callHref(store) : null
  const path = store ? storeOrderPath(theme, site, store) : selector.href
  const shop = store ? shopLabel(store) : ''
  const enter = (event) => {
    if (!isPlainClick(event)) return
    event.preventDefault()
    entry.enter(store, pickup ? { type: ORDER_TYPES.PICKUP } : undefined)
  }
  const deliver = (event) => {
    event.preventDefault()
    selector.open({ orderType: 'delivery', address: address.trim() })
  }
  const labelOf = { pickup: labels.pickup || t('PICKUP', 'Pickup'), delivery: t('DELIVERY', 'Delivery') }

  return (
    <Panel role='group' aria-labelledby={titleId} data-party-order=''>
      <PanelTitle id={titleId}>{t('LANDING_START_ORDER', 'Start your order')}</PanelTitle>
      {types.length > 1 && (
        <RadioGroup segmented value={type} onValueChange={setChosen} aria-label={t('LANDING_ORDER_CHOICE', 'How do you want your order?')}>
          {types.map((kind) => <Radio key={kind} appearance='segment' value={kind} label={labelOf[kind]} />)}
        </RadioGroup>
      )}
      {type === 'delivery'
        ? (
          <Stack as='form' onSubmit={deliver} noValidate>
            <FieldLabel>{t('LANDING_PARTY_DELIVER_TO', 'Deliver to')}</FieldLabel>
            <Input
              name='address'
              type='text'
              autoComplete='street-address'
              enterKeyHint='search'
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              aria-label={t('LANDING_FINDER_ADDRESS', 'Enter your address or ZIP')}
              placeholder={t('LANDING_FINDER_ADDRESS', 'Enter your address or ZIP')}
            />
            <Fine>{t('LANDING_PARTY_DELIVERY_FINE', 'We show the shops that deliver to you.')}</Fine>
            <Button type='submit' size='lg'>{labels.button || t('LANDING_PARTY_CHECK_DELIVERY', 'Check delivery')}</Button>
          </Stack>
          )
        : (
          <Stack>
            {loading && !store && <Block aria-hidden='true' $ratio='6 / 1' />}
            {store && (
              <>
                <FieldLabel>{nearest ? t('LANDING_PARTY_NEAREST', 'Nearest to you') : t('LANDING_PARTY_YOUR_SHOP', 'Your shop')}</FieldLabel>
                <StorePick>
                  <Pin><Icon name='mapMarker' aria-hidden='true' /></Pin>
                  <span>
                    <b>{shop}</b>
                    <small>{[store.address, status?.text, km !== null && parseDistance(km)].filter(Boolean).join(' · ')}</small>
                  </span>
                  <Button appearance='link' nativeButton={false} render={<a href={selector.href} onClick={selector.onLinkClick} />}>{t('CHANGE_STORE', 'Change store')}</Button>
                </StorePick>
                {others.length > 0 && (
                  <Near role='group' aria-label={t('LANDING_PARTY_OTHER_SHOPS', 'Other nearby shops')}>
                    {others.map((entryStore) => (
                      <Chip key={entryStore.store.id} onClick={() => pickStore(entryStore.store.id)} aria-label={`${t('LANDING_PARTY_PICK_SHOP', 'Order from')} ${entryStore.store.name}`}>
                        {`${shopLabel(entryStore.store)} · ${parseDistance(entryStore.km)}`}
                      </Chip>
                    ))}
                  </Near>
                )}
              </>
            )}
            {store && online && (
              <Button size='lg' nativeButton={false} render={<a href={path} onClick={enter} />}>
                {labels.button || fill(status && !status.open ? t('LANDING_PARTY_PREORDER_AT', 'Preorder at _shop_') : t('LANDING_PARTY_START_PICKUP', 'Start pickup order at _shop_'), { shop })}
              </Button>
            )}
            {store && !online && call && (
              <Button size='lg' nativeButton={false} render={<a href={call} />}>
                <Icon name='phone' aria-hidden='true' />
                {`${t('ORDER_VIEW_CALL', 'Call')} ${shop}`}
              </Button>
            )}
            {store && !online && <Fine>{t('LANDING_PHONE_ORDERS_ONLY', 'Phone orders only')}</Fine>}
            {/* no stores to start from (still loading, or none): the selector is the way */}
            {!store && !loading && (
              <Button size='lg' nativeButton={false} render={<a href={selector.href} onClick={selector.onLinkClick} />}>{t('LANDING_PARTY_FIND_SHOP', 'Find your shop')}</Button>
            )}
          </Stack>
          )}
      {entry.dialog}
    </Panel>
  )
}
