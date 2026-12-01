import { guestCellphone, guestEmail } from '~/utils/guestContact'

// What the profile's account form is made of, and what in it has changed . The controller keeps every
// edit in `formState.changes`, by the API's field names; a row of the account sheet, or the form as a whole, is
// "changed" when one of its fields holds something other than what the user has saved.

export const NAME_FIELDS = ['name', 'middle_name', 'lastname', 'second_lastname']

// The rows of the account sheet and the fields each one edits (the form of the classic design is all of them)
export const PROFILE_ROWS = {
  name: NAME_FIELDS,
  email: ['email'],
  cellphone: ['cellphone'],
  birthdate: ['birthdate'],
  password: ['password']
}

// the API's names an edit of each field writes (a phone is a code and a number)
const CHANGE_KEYS = {
  name: ['name'],
  middle_name: ['middle_name'],
  lastname: ['lastname'],
  second_lastname: ['second_lastname'],
  email: ['email'],
  cellphone: ['cellphone', 'country_phone_code'],
  birthdate: ['birthdate'],
  password: ['password']
}

const text = (value) => (value === null || value === undefined ? '' : String(value))

// What the user has saved in a field: a guest's email and phone are in guest_* fields
export const savedValue = (user, key) => {
  if (user?.guest_id && key === 'email') return text(guestEmail(user))
  if (user?.guest_id && key === 'cellphone') return text(guestCellphone(user))
  return text(user?.[key])
}

const fieldChanged = (changes, user, field) => {
  if (field === 'password') return text(changes?.password) !== ''
  return (CHANGE_KEYS[field] || [field]).some((key) => key in (changes || {}) && text(changes[key]) !== savedValue(user, key))
}

// The fields of `fields` (profile field names) that hold an edit
export const changedFields = (changes, user, fields) => fields.filter((field) => fieldChanged(changes, user, field))

export const isRowChanged = (changes, user, row) => changedFields(changes, user, PROFILE_ROWS[row] || []).length > 0

// `changes` without the fields of a row (a row that is cancelled or closed): the rest stays
export const withoutRow = (changes, row) => {
  const drop = (PROFILE_ROWS[row] || []).flatMap((field) => CHANGE_KEYS[field] || [field])
  return Object.fromEntries(Object.entries(changes || {}).filter(([key]) => !drop.includes(key)))
}

// The whole name as the store will see it: the first name, the middle, the last and the second last, as written
export const fullName = (changes, user) => NAME_FIELDS
  .map((field) => text(field in (changes || {}) ? changes[field] : user?.[field]).trim())
  .filter(Boolean)
  .join(' ')
