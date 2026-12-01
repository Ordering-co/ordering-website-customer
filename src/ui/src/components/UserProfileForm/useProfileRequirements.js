import { useEffect, useMemo, useState } from 'react'
import { useApi } from '~components/contexts/ApiContext'
import { useOrder } from '~components/contexts/OrderContext'
import { useSession } from '~components/contexts/SessionContext'
import { useValidationFields } from '~components/contexts/ValidationsFieldsContext'
import { normalizeCheckoutField } from '~ui/src/utils/checkoutFields'
import { savedValue } from '../UserFormDetails/profileChanges'

// The details of the account the stores ask for in order to order, and which of them this account lacks .
// What is asked is the project's validation fields for the order type the customer is ordering (the checkout's own
// `validation_field_order_types`: a field an order type leaves unset takes the project's), and, while that is not
// known or cannot be read, the project's checkout fields (`useValidationFields`).

// the codes of the API's validation fields the account holds, and the profile field each one is
const ACCOUNT_FIELDS = {
  name: 'name',
  middle_name: 'middle_name',
  lastname: 'lastname',
  second_lastname: 'second_lastname',
  email: 'email',
  mobile_phone: 'cellphone',
  cellphone: 'cellphone',
  birthdate: 'birthdate'
}

// The profile fields asked, from the project's checkout fields
export const projectRequired = (validationFields) => Object.entries(validationFields?.fields?.checkout || {})
  .filter(([code, field]) => ACCOUNT_FIELDS[code] && field?.enabled && field?.required)
  .map(([code]) => ACCOUNT_FIELDS[code])

// The profile fields asked for an order type, from `validation_field_order_types`
export const orderTypeRequired = (fields, orderType, isGuest) => (Array.isArray(fields) ? fields : [])
  .map(normalizeCheckoutField)
  .filter((field) => field?.order_type_id === orderType && field.enabled && (isGuest ? (field.required_with_guest ?? field.required) : field.required))
  .map((field) => ACCOUNT_FIELDS[field?.validation_field?.code])
  .filter(Boolean)

// What is asked and what is missing, in profile field names (`cellphone` is the phone)
export const useProfileRequirements = (user) => {
  const [ordering] = useApi()
  const [{ token }] = useSession()
  const [order] = useOrder()
  const [validationFields] = useValidationFields()
  const orderType = order?.options?.type
  const root = ordering?.root
  const [state, setState] = useState({ fields: null })

  useEffect(() => {
    if (!root || !token || typeof fetch !== 'function') return undefined
    let current = true
    fetch(`${root}/validation_field_order_types`, { method: 'GET', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` } })
      .then((response) => response.json())
      .then((content) => { if (current && !content?.error && Array.isArray(content?.result)) setState({ fields: content.result }) })
      .catch(() => {})
    return () => { current = false }
  }, [root, token])

  return useMemo(() => {
    const fromOrderType = state.fields && orderType !== undefined ? orderTypeRequired(state.fields, orderType, !!user?.guest_id) : null
    const required = [...new Set(fromOrderType ?? projectRequired(validationFields))]
    const missing = required.filter((field) => savedValue(user, field).trim() === '')
    return { required, missing }
  }, [state.fields, orderType, validationFields, user])
}

// The name of a profile field for the customer
export const fieldLabel = (t, field) => ({
  name: t('PROFILE_FIELD_NAME', 'Name'),
  middle_name: t('PROFILE_FIELD_MIDDLE_NAME', 'Middle name'),
  lastname: t('PROFILE_FIELD_LASTNAME', 'Last name'),
  second_lastname: t('PROFILE_FIELD_SECOND_LASTNAME', 'Second last name'),
  email: t('EMAIL', 'Email'),
  cellphone: t('PHONE', 'Phone'),
  birthdate: t('BIRTHDATE', 'Birthdate')
}[field])
