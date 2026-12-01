import React from 'react'
import { useTheme } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { RadioMark, radioVars } from '~ui/src/design-system/components/Radio'
import { SearchField } from '~ui/src/components/SearchScreen'
import { addressTagIcon } from '~ui/src/components/SavedAddressItem/tags'
import { CircleBox, InUse, Lines, NoMatch, Notes, SearchBox, TagName, DeleteBody } from './partsStyles'
import { deleteStatus, matchesQuery } from './addressRows'

/* What the two designs of the full address list draw the same way . A `row` is what AddressList hands them:
   { id, address, tag, name, street, rest, notes, isDefault, location }; `name` is the tag's name, empty when the theme
   hides the tags (visibility.address.icons). */

export const sentence = (text, values = {}) => Object.entries(values).reduce((out, [key, value]) => out.replace(`_${key}_`, value), text)

/** What a row is called to assistive technology: its tag's name, else its street. */
export const rowName = (row) => row.name || row.street

/** The tag of an address: its icon and its name. Nothing when the theme hides the tags. */
export const AddressTag = ({ row }) => row.name
  ? <TagName><Icon name={addressTagIcon(row.tag)} /><bdi>{row.name}</bdi></TagName>
  : null

/**
 * The circle of the address the person orders with: the theme's radio (components.radio), drawn on whether or not the
 * theme shows the indicator of its choice rows, because here it is the only way to choose.
 */
export const RadioCircle = ({ checked }) => {
  const theme = useTheme()
  return (
    <CircleBox data-slot='radio-circle' data-checked={checked ? '' : undefined} style={radioVars(theme)}>
      <RadioMark />
    </CircleBox>
  )
}

export const UsedMark = () => {
  const [, t] = useLanguage()
  return <InUse><Icon name='check' />{t('ADDRESS_IN_USE', 'Used for ordering')}</InUse>
}

/** The address as two lines, and its notes under them. */
export const AddressText = ({ row, notes = true }) => (
  <>
    <Lines>
      <span dir='auto'>{row.street}</span>
      {row.rest && <span dir='auto'>{row.rest}</span>}
    </Lines>
    {notes && row.notes && <Notes><Icon name='message' /><span dir='auto'>{row.notes}</span></Notes>}
  </>
)

/**
 * The search over a long list of addresses: a field that opens the search screen , which suggests the
 * `rows` that match; the list narrows when the customer searches, and the X of the field takes the search away.
 */
export const AddressSearch = ({ value, onChange, rows = [] }) => {
  const [, t] = useLanguage()
  const label = t('ADDRESS_SEARCH_LIST', 'Search your addresses')
  return (
    <SearchBox>
      <SearchField
        scope='addresses'
        dataDocControl='address-list-search'
        search={value}
        onSearch={onChange}
        placeholder={label}
        suggest={(term) => [{
          title: t('SEARCH_GROUP_ADDRESSES', 'Addresses'),
          items: rows.filter((row) => matchesQuery(row, term)).map((row) => ({ key: row.id, label: row.street, sub: [row.name, row.rest].filter(Boolean).join(' · '), icon: 'mapMarker', term: row.street }))
        }]}
        count={(term) => rows.filter((row) => matchesQuery(row, term)).length}
      />
    </SearchBox>
  )
}

export const NoMatchingAddress = ({ query, onClear }) => {
  const [, t] = useLanguage()
  return (
    <NoMatch role='status'>
      <p>{sentence(t('ADDRESS_SEARCH_NONE', 'No address matches “_QUERY_”.'), { QUERY: query.trim() })}</p>
      <Button type='button' color='neutral' appearance='outline' size='sm' onClick={onClear}>
        {t('ADDRESS_SEARCH_RESET', 'Clear search')}
      </Button>
    </NoMatch>
  )
}

/**
 * What a delete tells the person about the address it names: the warning of the one they order with (choose another
 * first) or of the only one they have, else that it cannot be undone.
 */
export const useDeleteCopy = (row, rows) => {
  const [, t] = useLanguage()
  const status = deleteStatus(row, rows)
  return {
    status,
    message: {
      blocked: t('ADDRESS_DELETE_IN_USE', 'It\'s the address you order with. Choose another one before deleting it.'),
      only: t('ADDRESS_DELETE_ONLY', 'It\'s the address you order with. Add another one before deleting it.'),
      ok: t('ADDRESS_DELETE_FINAL', 'This can\'t be undone.')
    }[status]
  }
}

/** The body of the confirmation of a delete (A's dialog): the address by name, and what deleting it means. */
export const DeleteSummary = ({ row, rows }) => {
  const { status, message } = useDeleteCopy(row, rows)
  return (
    <DeleteBody>
      <div className='delete-address'>
        <AddressTag row={row} />
        <Lines><span dir='auto'>{row.street}</span>{row.rest && <span dir='auto'>{row.rest}</span>}</Lines>
      </div>
      {status === 'ok'
        ? <p className='delete-note'>{message}</p>
        : <p className='delete-warning' role='note'>{message}</p>}
    </DeleteBody>
  )
}

const STEPS = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }

/**
 * The keys of a list of single choice: the arrows (and Home and End) move the focus between the radios without picking
 * (picking changes the address the person orders with, so it is Enter or Space), and the group is one tab stop.
 * `ids`: the rows' ids in order; `selectedId`: the picked one. Returns the tab stop and the props of each radio.
 */
export const useRadioKeys = (ids, selectedId) => {
  const [focused, setFocused] = React.useState(null)
  const refs = React.useRef({})
  const stop = ids.includes(focused) ? focused : ids.includes(selectedId) ? selectedId : ids[0]
  const radioProps = (id, index) => ({
    ref: (node) => { refs.current[id] = node },
    tabIndex: id === stop ? 0 : -1,
    onFocus: () => setFocused(id),
    onKeyDown: (event) => {
      const target = event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? ids.length - 1
          : STEPS[event.key] !== undefined ? (index + STEPS[event.key] + ids.length) % ids.length : null
      if (target === null) return
      event.preventDefault()
      refs.current[ids[target]]?.focus()
    }
  })
  return radioProps
}
