import { streetLineOf } from '~/utils/addressParts'

// The list offers a search over the addresses from the sixth one
export const MANY_ADDRESSES = 5

// Letters without accents and in lower case: "Calle Ñandú" is found by "nandu"
export const foldText = (value) => String(value ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/**
 * An address as the two lines the list shows: the street (and, when the theme shows it, the internal number) and what
 * follows it (city, state, postal code, country). The address the API keeps is one text whose street line is what it
 * says before its first comma.
 */
export const addressLines = (address, { internalNumber = false, zipcode = false } = {}) => {
  const full = String(address?.address ?? '').trim()
  const street = streetLineOf(full)
  const rest = full.slice(street.length).replace(/^\s*,\s*/, '')
  const unit = internalNumber && address?.internal_number ? String(address.internal_number) : ''
  const zip = zipcode && address?.zipcode && !rest.includes(address.zipcode) ? String(address.zipcode) : ''
  return {
    street: [street, unit].filter(Boolean).join(', '),
    rest: [rest, zip].filter(Boolean).join(' ')
  }
}

/** Whether a row of the list (`name`, `street`, `rest`, `notes`) has what the person typed in its search. */
export const matchesQuery = (row, query) => {
  const wanted = foldText(query.trim())
  if (!wanted) return true
  return foldText([row.name, row.street, row.rest, row.notes].filter(Boolean).join(' ')).includes(wanted)
}

/**
 * What deleting an address means. The one the person orders with never goes: `blocked` (there are others: choose another
 * first) or `only` (it is the only one: add another first), because the order's address (the header's, the checkout's)
 * would keep pointing at it. Any other is `ok`.
 */
export const deleteStatus = (row, rows) => {
  if (row.isDefault && rows.length > 1) return 'blocked'
  if (row.isDefault) return 'only'
  return 'ok'
}
