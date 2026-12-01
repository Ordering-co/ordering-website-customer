import React, { useRef, useState } from 'react'
import { useTheme } from 'styled-components'
import Skeleton from 'react-loading-skeleton'
import 'react-loading-skeleton/dist/skeleton.css'

import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { DialogOverlay } from '~ui/src/components/Overlay/overlays'
import { Choice } from '~ui/src/design-system/components/Choice'
import { themeControlHeight } from '~/utils/themeTokens'
import { Actions, Bar, Body, ClassicRoot, FirstAddress, Radio, RowBox, Rows } from './classicStyles'
import { Announce, DeleteActions, Lines } from './partsStyles'
import { MANY_ADDRESSES, matchesQuery } from './addressRows'
import { AddressSearch, AddressTag, AddressText, DeleteSummary, NoMatchingAddress, RadioCircle, UsedMark, rowName, sentence, useDeleteCopy, useRadioKeys } from './parts'

const RowCard = ({ row, d, radioProps, onDelete }) => {
  const [, t] = useLanguage()
  const name = rowName(row)
  return (
    <Choice
      variant='card-actions'
      as={RowBox}
      selected={row.isDefault}
      interactive={false}
      data-doc-control='address-item'
      data-doc-default={row.isDefault ? 'true' : 'false'}
    >
      <Radio>
        <Button
          {...radioProps}
          type='button'
          role='radio'
          appearance='plain'
          aria-checked={row.isDefault}
          aria-label={`${t('ADDRESS_USE_FOR_ORDERING', 'Use for ordering')}: ${name}`}
          disabled={d.busy}
          data-doc-control='address-use'
          onClick={() => { if (!row.isDefault) d.onUse(row) }}
        >
          <RadioCircle checked={row.isDefault} />
        </Button>
      </Radio>
      <Body>
        <div className='top'>
          <AddressTag row={row} />
          {row.isDefault && <UsedMark />}
        </div>
        <AddressText row={row} />
      </Body>
      <Actions data-doc-control='address-item-actions'>
        <Button
          type='button'
          appearance='ghost'
          color='neutral'
          size='sm'
          disabled={d.busy}
          data-doc-control='address-edit'
          aria-label={`${t('EDIT', 'Edit')}: ${name}`}
          onClick={() => d.onEdit(row)}
        >
          <Icon name='pencil' />{t('EDIT', 'Edit')}
        </Button>
        <Button
          type='button'
          appearance='ghost'
          color='danger'
          size='sm'
          disabled={d.busy}
          data-doc-control='address-delete'
          aria-label={`${t('ADDRESS_DELETE', 'Delete')}: ${name}`}
          onClick={() => onDelete(row)}
        >
          <Icon name='trashFilled' />{t('ADDRESS_DELETE', 'Delete')}
        </Button>
      </Actions>
    </Choice>
  )
}

// The window that asks before an address goes, and says what it means (the one in use cannot go before another is chosen)
const DeleteDialog = ({ row, rows, d, onClose, onDone }) => {
  const [, t] = useLanguage()
  const copy = useDeleteCopy(row, rows)
  const name = rowName(row)
  return (
    <DialogOverlay
      open
      phone='center'
      onClose={onClose}
      title={sentence(t('ADDRESS_DELETE_TITLE', 'Delete “_NAME_”?'), { NAME: name })}
      data-doc-section='address-delete-confirmation'
    >
      <DeleteSummary row={row} rows={rows} />
      <DeleteActions>
        <Button type='button' color='neutral' appearance='outline' onClick={onClose}>{t('CANCEL', 'Cancel')}</Button>
        {copy.status === 'blocked' && <Button type='button' color='primary' data-doc-control='address-choose-other' onClick={() => onDone('choose')}>{t('ADDRESS_CHOOSE_OTHER', 'Choose another first')}</Button>}
        {copy.status === 'only' && d.canAdd && <Button type='button' color='primary' data-doc-control='address-add-first' onClick={() => onDone('add')}>{t('ADD_ADDRESS', 'Add address')}</Button>}
        {copy.status === 'ok' && <Button type='button' color='danger' data-doc-control='address-delete-confirm' onClick={() => { d.onDelete(row); onDone('deleted') }}>{t('DELETE_ADDRESS', 'Delete address')}</Button>}
      </DeleteActions>
    </DialogOverlay>
  )
}

// The list while the addresses load : the bar with its count and Add address, and the cards of the real
// list (the circle, the lines of the address and its two actions), so nothing jumps when they arrive. Three cards: a
// person has a few addresses; the real list is as long as the person's.
const Skeletons = ({ canAdd }) => {
  const theme = useTheme()
  const small = themeControlHeight(theme, 'button', 'sm')
  return (
    <>
      <Bar aria-hidden='true'>
        <p className='count'><Skeleton inline width='9em' /></p>
        {canAdd && <Skeleton inline width='9em' height={themeControlHeight(theme, 'button')} />}
      </Bar>
      <Rows aria-busy='true'>
        {[0, 1, 2].map((index) => (
          <Choice key={index} variant='card-actions' as={RowBox} interactive={false} aria-hidden='true'>
            <Radio><RadioCircle checked={false} /></Radio>
            <Body>
              <div className='top'><Skeleton inline width='6em' /></div>
              <Lines><span><Skeleton inline width='70%' /></span><span><Skeleton inline width='50%' /></span></Lines>
            </Body>
            <Actions>
              <Skeleton inline width='5em' height={small} />
              <Skeleton inline width='5em' height={small} />
            </Actions>
          </Choice>
        ))}
      </Rows>
    </>
  )
}

/**
 * The refined list (`classic`) of the profile's saved addresses. `d` is what AddressList hands every design:
 * `state` ('loading' | 'ready' | 'first'), `rows`, `busy`, `canAdd`, `onUse`, `onEdit`, `onDelete`, `onAdd`, and the
 * address form as `form` ({ open, title, node, onClose }) and `firstForm` (its node).
 */
export const ClassicAddresses = ({ d }) => {
  const [, t] = useLanguage()
  const [query, setQuery] = useState('')
  const [deleting, setDeleting] = useState(null)
  const [announce, setAnnounce] = useState('')
  const addRef = useRef(null)
  const many = d.rows.length > MANY_ADDRESSES
  const shown = many ? d.rows.filter((row) => matchesQuery(row, query)) : d.rows
  const radioProps = useRadioKeys(shown.map((row) => row.id), d.rows.find((row) => row.isDefault)?.id)

  // the window of the form stays where it is while the list reloads (the order's address changes after a save): what is
  // typed in it is not lost to a skeleton
  const formWindow = d.form?.open && (
    <DialogOverlay open onClose={d.form.onClose} title={d.form.title} data-doc-section='address-form-window'>
      {d.form.node}
    </DialogOverlay>
  )

  if (d.state === 'loading') return <ClassicRoot><Skeletons canAdd={d.canAdd} />{formWindow}</ClassicRoot>

  if (d.state === 'first') {
    return (
      <ClassicRoot>
        <FirstAddress aria-labelledby='first-address-title' data-doc-section='address-first'>
          <h2 id='first-address-title'>{t('ADDRESS_FIRST_TITLE', 'Where should we deliver your order?')}</h2>
          <p className='lede'>{t('ADDRESS_FIRST_LEDE', 'Save it and ordering will be faster next time.')}</p>
          {d.firstForm}
        </FirstAddress>
      </ClassicRoot>
    )
  }

  const count = d.rows.length === 1
    ? t('ADDRESS_COUNT_ONE', '1 saved address')
    : sentence(t('ADDRESS_COUNT', '_NUMBER_ saved addresses'), { NUMBER: d.rows.length })
  const deletingRow = d.rows.find((row) => row.id === deleting)
  const done = (what) => {
    setDeleting(null)
    // the dialog gives the focus back to the button that opened it, which a deleted address no longer has
    if (what === 'deleted') setTimeout(() => addRef.current?.focus?.(), 0)
    if (what === 'add') d.onAdd()
    if (what === 'choose') setTimeout(() => document.querySelector('[data-doc-control="address-use"][aria-checked="false"]')?.focus?.(), 0)
  }
  const use = (row) => {
    d.onUse(row)
    setAnnounce(sentence(t('ADDRESS_NOW_IN_USE', '_NAME_ is now the address you order with'), { NAME: rowName(row) }))
  }

  return (
    <ClassicRoot data-doc-template='classic' aria-busy={d.busy || undefined}>
      <Bar>
        <p className='count'><bdi>{count}</bdi></p>
        {d.canAdd && (
          <Button ref={addRef} type='button' color='primary' data-doc-control='address-add' onClick={d.onAdd}>
            <Icon name='plusLg' />{t('ADD_ADDRESS', 'Add address')}
          </Button>
        )}
      </Bar>
      {many && <AddressSearch value={query} onChange={setQuery} rows={d.rows} />}
      {shown.length > 0
        ? (
          <Rows role='radiogroup' aria-label={t('ADDRESS_FOR_ORDERING', 'Address to order with')}>
            {shown.map((row) => (
              <RowCard key={row.id} row={row} d={{ ...d, onUse: use }} radioProps={radioProps(row.id, shown.indexOf(row))} onDelete={(r) => setDeleting(r.id)} />
            ))}
          </Rows>
          )
        : <NoMatchingAddress query={query} onClear={() => setQuery('')} />}
      <Announce role='status' aria-live='polite'>{announce}</Announce>
      {deletingRow && <DeleteDialog row={deletingRow} rows={d.rows} d={d} onClose={() => setDeleting(null)} onDone={done} />}
      {formWindow}
    </ClassicRoot>
  )
}

export default ClassicAddresses
