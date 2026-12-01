import React, { useEffect, useRef, useState } from 'react'
import { useTheme } from 'styled-components'
import loadable from '@loadable/component'
import { lazyRetry } from '~/components/LazyRetry'
import Skeleton from 'react-loading-skeleton'
import 'react-loading-skeleton/dist/skeleton.css'

import { useLanguage } from '~components/contexts/LanguageContext'
import { useConfig } from '~components/contexts/ConfigContext'
import { Button } from '~ui/src/design-system/components/Button'
import { MenuItemButton } from '~ui/src/design-system/components/ButtonAppearances'
import { Icon } from '~ui/src/design-system/components/Icon'
import { Popover, PopoverContent, PopoverTrigger } from '~ui/src/design-system/components/Popover'
import { addressTagIcon } from '~ui/src/components/SavedAddressItem/tags'
import { ChevronIcon } from '~ui/src/styles/Chevron'
import { useGoogleMapsFailed } from '~ui/hooks/useGoogleMapsFailed'
import { themeVisible } from '~/utils/themeVisibility'
import { themeControlHeight } from '~/utils/themeTokens'
import { Announce } from './partsStyles'
import { ConfirmRow, FormBody, MapBox, MapListRoot, MenuList, Panel, PanelHead, RowBox, RowMain, RowMore, Rows } from './mapListStyles'
import { UsedMark, rowName, sentence, useDeleteCopy } from './parts'

// Google Maps and its pins load only when this design draws a map
const AddressesMap = loadable(() => lazyRetry(() => import('./AddressesMap')))

// A placeholder that fills the box of what it stands for (a tile, the map): the box keeps its own size
const FILL = { position: 'absolute', inset: 0, width: '100%', height: '100%', borderRadius: 0 }

const hasPoint = (row) => Number.isFinite(Number(row.location?.lat)) && Number.isFinite(Number(row.location?.lng))

// Delete asked in the row itself: what deleting it means, and the buttons
const ConfirmDelete = ({ row, rows, d, onCancel, onChooseOther, onAddFirst }) => {
  const [, t] = useLanguage()
  const { status, message } = useDeleteCopy(row, rows)
  const first = useRef(null)
  useEffect(() => { first.current?.focus?.() }, [])
  return (
    <RowBox $lit data-address-id={row.id}>
      <ConfirmRow role='group' aria-label={`${t('ADDRESS_DELETE_ROW', 'Delete this address?')} ${rowName(row)}`} data-doc-section='address-delete-confirmation'>
        <p className='ask'><b>{t('ADDRESS_DELETE_ROW', 'Delete this address?')}</b> {message}</p>
        <p className='named'><bdi>{rowName(row)}</bdi> · <bdi>{row.street}</bdi></p>
        <div className='buttons'>
          {status === 'blocked' && <Button ref={first} type='button' size='sm' color='primary' data-doc-control='address-choose-other' onClick={onChooseOther}>{t('ADDRESS_CHOOSE_OTHER', 'Choose another first')}</Button>}
          {status === 'only' && d.canAdd && <Button ref={first} type='button' size='sm' color='primary' data-doc-control='address-add-first' onClick={onAddFirst}>{t('ADD_ADDRESS', 'Add address')}</Button>}
          {status === 'ok' && <Button ref={first} type='button' size='sm' color='danger' data-doc-control='address-delete-confirm' onClick={() => d.onDelete(row)}>{t('ADDRESS_DELETE', 'Delete')}</Button>}
          <Button type='button' size='sm' color='neutral' appearance='ghost' onClick={onCancel}>{t('CANCEL', 'Cancel')}</Button>
        </div>
      </ConfirmRow>
    </RowBox>
  )
}

const AddressRow = ({ row, d, selected, lit, menuOpen, setMenu, onSelect, onHover, onDelete }) => {
  const [, t] = useLanguage()
  const name = rowName(row)
  const run = (action) => () => { setMenu(null); action() }
  return (
    <RowBox
      $lit={lit}
      data-address-id={row.id}
      data-doc-control='address-item'
      data-doc-default={row.isDefault ? 'true' : 'false'}
      onMouseEnter={() => onHover(row.id)}
      onMouseLeave={() => onHover(null)}
      onFocusCapture={() => onHover(row.id)}
      onBlurCapture={() => onHover(null)}
    >
      <RowMain $lit={lit} $open={selected}>
        <Button
          type='button'
          appearance='plain'
          className='select'
          aria-current={selected || undefined}
          data-doc-control='address-select'
          onClick={() => onSelect(row.id)}
        >
          <span className='tile' aria-hidden='true'><Icon name={addressTagIcon(row.tag)} /></span>
          <span className='text'>
            <span className='head'>
              {row.name && <b dir='auto'>{row.name}</b>}
              {row.isDefault && <UsedMark />}
            </span>
            <span className='line' dir='auto'>{row.street}</span>
            {row.rest && <span className='line' dir='auto'>{row.rest}</span>}
            {selected && row.notes && <span className='line notes' dir='auto'>{row.notes}</span>}
          </span>
        </Button>
      </RowMain>
      <RowMore>
        <Popover open={menuOpen} onOpenChange={(open) => setMenu(open ? row.id : null)}>
          <PopoverTrigger
            render={(
              <Button
                type='button'
                appearance='ghost'
                color='neutral'
                size='sm'
                disabled={d.busy}
                data-doc-control='address-more'
                aria-label={`${t('MORE', 'More')}: ${name}`}
              />
            )}
          >
            {t('MORE', 'More')}<Icon name='chevronDown' />
          </PopoverTrigger>
          <PopoverContent side='bottom' align='end' aria-label={name} data-doc-section='address-menu'>
            <MenuList>
              <MenuItemButton type='button' data-doc-control='address-edit' onClick={run(() => d.onEdit(row))}>
                <Icon name='pencil' />{t('EDIT', 'Edit')}
              </MenuItemButton>
              {!row.isDefault && (
                <MenuItemButton type='button' data-doc-control='address-use' onClick={run(() => d.onUse(row))}>
                  <Icon name='check' />{t('ADDRESS_USE_FOR_ORDERING', 'Use for ordering')}
                </MenuItemButton>
              )}
              <MenuItemButton type='button' data-doc-control='address-delete' onClick={run(() => onDelete(row))}>
                <Icon name='trashFilled' />{t('ADDRESS_DELETE', 'Delete')}
              </MenuItemButton>
            </MenuList>
          </PopoverContent>
        </Popover>
      </RowMore>
    </RowBox>
  )
}

/**
 * "Map and list" (`map_list`) of the profile's saved addresses. `d` is what AddressList hands every design (see
 * ClassicAddresses). Adding and editing replace the list in its own column, in two steps (the address is found, then
 * its details), and delete is confirmed in the address's own row: no window opens.
 */
export const MapListAddresses = ({ d }) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const [configState] = useConfig()
  const [selectedId, setSelectedId] = useState(null)
  const [hoverId, setHoverId] = useState(null)
  const [menuId, setMenuId] = useState(null)
  const [deletingId, setDeletingId] = useState(null)
  const [announce, setAnnounce] = useState('')
  const root = useRef(null)
  const heading = useRef(null)
  const opener = useRef(null)
  const wasOpen = useRef(false)
  // after a delete is confirmed its row goes: the focus passes to the next row (the one before when it was the last), else
  // to "Add address"; if the delete did not go through, back to the row's own menu
  const afterDelete = useRef(null)
  const find = (selector) => root.current?.querySelector(selector)
  const sawBusy = useRef(false)

  // The map is the site's Google Maps: its key is a site setting (configs.google_maps_api_key), the theme may hide it
  // (visibility.address.map), another map provider (use_alternative_to_google_maps) has no pins here, and a key that
  // Google rejects shows nothing. Then this is the list alone.
  const apiKey = configState?.configs?.google_maps_api_key?.value
  const alternativeMap = configState?.configs?.use_alternative_to_google_maps?.value === '1'
  const googleFailed = useGoogleMapsFailed(apiKey)
  const pins = d.rows.filter(hasPoint).map((row) => ({ id: row.id, name: rowName(row), lat: Number(row.location.lat), lng: Number(row.location.lng) }))
  const mapOn = !!apiKey && !alternativeMap && !googleFailed && themeVisible(theme, 'address.map') && pins.length > 0 && d.state === 'ready'

  const formOpen = d.state === 'first' || !!d.form?.open
  // after the form closes the focus goes back to what opened it (the add button, or the row's menu)
  useEffect(() => {
    if (formOpen && !wasOpen.current) heading.current?.focus?.()
    if (!formOpen && wasOpen.current) {
      const target = opener.current && root.current?.querySelector(opener.current)
      ;(target || root.current?.querySelector('[data-doc-control="address-add"]'))?.focus?.()
    }
    wasOpen.current = formOpen
  }, [formOpen])

  // (a form that is open stays while the list reloads: what is typed in it is not lost to a skeleton)
  useEffect(() => {
    const pending = afterDelete.current
    if (!pending) return
    if (d.busy) {
      sawBusy.current = true
      return
    }
    const gone = !d.rows.some((row) => row.id === pending.id)
    if (!gone && !sawBusy.current) return
    afterDelete.current = null
    sawBusy.current = false
    const target = gone
      ? (pending.next != null && find(`[data-address-id="${pending.next}"] [data-doc-control="address-select"]`)) || find('[data-doc-control="address-add"]')
      : find(`[data-address-id="${pending.id}"] [data-doc-control="address-more"]`)
    target?.focus?.()
  }, [d.rows, d.busy])

  if (d.state === 'loading' && !formOpen) {
    // the map of the site, when it will have one (what the real list answers with once there are addresses with a place)
    const mapPlanned = !!apiKey && !alternativeMap && !googleFailed && themeVisible(theme, 'address.map')
    return (
      <MapListRoot $map={mapPlanned} data-doc-template='map_list'>
        <Panel aria-busy='true'>
          <PanelHead aria-hidden='true'>
            <h2><Skeleton inline width='8.8em' /></h2>
            {d.canAdd && <Skeleton inline width='10.4em' height={themeControlHeight(theme, 'button', 'sm')} />}
          </PanelHead>
          <Rows aria-hidden='true'>
            {[0, 1, 2].map((index) => (
              <RowBox key={index}>
                <RowMain>
                  <span className='select'>
                    <span className='tile'><Skeleton inline style={FILL} /></span>
                    <span className='text'>
                      {/* the first row is the address in use: its name is followed by «Used for ordering» */}
                      <span className='head'><b><Skeleton inline width='6em' /></b>{index === 0 && <Skeleton inline width='8em' />}</span>
                      <span className='line'><Skeleton inline width='70%' /></span>
                      <span className='line'><Skeleton inline width='50%' /></span>
                    </span>
                  </span>
                </RowMain>
                <RowMore><Skeleton inline width='5em' height={themeControlHeight(theme, 'button', 'sm')} /></RowMore>
              </RowBox>
            ))}
          </Rows>
        </Panel>
        {mapPlanned && <MapBox aria-hidden='true'><Skeleton inline style={FILL} /></MapBox>}
      </MapListRoot>
    )
  }

  const selected = d.rows.find((row) => row.id === selectedId)?.id ?? d.rows.find((row) => row.isDefault)?.id ?? null
  const lit = (id) => id === selected || id === hoverId
  const count = d.rows.length === 1
    ? t('ADDRESS_COUNT_ONE', '1 saved address')
    : sentence(t('ADDRESS_COUNT', '_NUMBER_ saved addresses'), { NUMBER: d.rows.length })
  const deletingRow = d.rows.find((row) => row.id === deletingId)

  const pickPin = (id) => {
    setSelectedId(id)
    const row = root.current?.querySelector(`[data-address-id="${id}"]`)
    row?.scrollIntoView?.({ block: 'nearest' })
    row?.querySelector('[data-doc-control="address-select"]')?.focus?.({ preventScroll: true })
  }
  const use = (row) => {
    d.onUse(row)
    setSelectedId(row.id)
    setAnnounce(sentence(t('ADDRESS_NOW_IN_USE', '_NAME_ is now the address you order with'), { NAME: rowName(row) }))
  }
  const openForm = (selector, action) => {
    opener.current = selector
    action()
  }
  const confirmDelete = (row) => {
    const index = d.rows.findIndex((item) => item.id === row.id)
    afterDelete.current = { id: row.id, next: (d.rows[index + 1] || d.rows[index - 1])?.id ?? null }
    sawBusy.current = false
    setDeletingId(null)
    d.onDelete(row)
  }
  // the row's confirmation leaves: the focus goes back to the row's own menu
  const closeConfirm = (id) => {
    setDeletingId(null)
    setTimeout(() => find(`[data-address-id="${id}"] [data-doc-control="address-more"]`)?.focus?.(), 0)
  }
  const addFirst = () => {
    setDeletingId(null)
    openForm('[data-doc-control="address-add"]', d.onAdd)
  }
  const chooseOther = () => {
    setDeletingId(null)
    setTimeout(() => root.current?.querySelector('[data-doc-default="false"] [data-doc-control="address-more"]')?.focus?.(), 0)
  }

  const panel = formOpen
    ? (
      <Panel aria-labelledby='address-form-title' data-doc-section='address-form-column'>
        {d.state !== 'first' && (
          <PanelHead>
            <Button type='button' appearance='ghost' color='neutral' size='sm' data-doc-control='address-form-back' onClick={d.form.onClose}>
              <ChevronIcon kind='navigate' direction='back' />{t('ADDRESS_BACK_TO_LIST', 'Back to list')}
            </Button>
          </PanelHead>
        )}
        <FormBody>
          <h2 id='address-form-title' ref={heading} tabIndex={-1}>
            {d.state === 'first' ? t('ADDRESS_FIRST_TITLE', 'Where should we deliver your order?') : d.form.title}
          </h2>
          {d.state === 'first' && <p className='lede'>{t('ADDRESS_FIRST_LEDE', 'Save it and ordering will be faster next time.')}</p>}
          {d.state === 'first' ? d.firstForm : d.form.node}
        </FormBody>
      </Panel>
      )
    : (
      <Panel aria-label={count}>
        <PanelHead>
          <h2><bdi>{count}</bdi></h2>
          {d.canAdd && (
            <Button type='button' size='sm' color='primary' data-doc-control='address-add' onClick={() => openForm('[data-doc-control="address-add"]', d.onAdd)}>
              <Icon name='plusLg' />{t('ADD_ADDRESS', 'Add address')}
            </Button>
          )}
        </PanelHead>
        <Rows data-doc-section='address-rows'>
          {d.rows.map((row) => row.id === deletingId && deletingRow
            ? <ConfirmDelete key={row.id} row={row} rows={d.rows} d={{ ...d, onDelete: confirmDelete }} onCancel={() => closeConfirm(row.id)} onChooseOther={chooseOther} onAddFirst={addFirst} />
            : (
              <AddressRow
                key={row.id}
                row={row}
                d={{ ...d, onEdit: (r) => openForm(`[data-address-id="${r.id}"] [data-doc-control="address-more"]`, () => d.onEdit(r)), onUse: use }}
                selected={row.id === selected}
                lit={lit(row.id)}
                menuOpen={menuId === row.id}
                setMenu={setMenuId}
                onSelect={setSelectedId}
                onHover={setHoverId}
                onDelete={(r) => setDeletingId(r.id)}
              />
              ))}
        </Rows>
      </Panel>
      )

  return (
    <MapListRoot ref={root} $map={mapOn} data-doc-template='map_list' aria-busy={d.busy || undefined}>
      {panel}
      {mapOn && (
        <MapBox $hidden={formOpen}>
          <AddressesMap
            apiKey={apiKey}
            pins={pins}
            activeId={selected}
            hoverId={hoverId}
            onSelectPin={pickPin}
            onHoverPin={setHoverId}
            label={t('ADDRESS_MAP_LABEL', 'Map of your saved addresses')}
          />
        </MapBox>
      )}
      <Announce role='status' aria-live='polite'>{announce}</Announce>
    </MapListRoot>
  )
}

export default MapListAddresses
