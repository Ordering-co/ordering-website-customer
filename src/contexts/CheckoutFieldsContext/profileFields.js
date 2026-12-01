/** Must stay in sync with the order type table in ~components OrderContext. */
export const ORDER_TYPE_ID_BY_SLUG = {
  delivery: 1,
  pickup: 2,
  eatin: 3,
  curbside: 4,
  drivethru: 5,
  catering_delivery: 7,
  catering_pickup: 8
}

/** Only user attributes the profile form can persist may gate the app: anything else
 *  could never be cleared, locking the user on the gate screen forever. */
export const GATEABLE_FIELD_CODES = [
  'name',
  'lastname',
  'middle_name',
  'second_lastname',
  'email',
  'cellphone',
  'birthdate'
]

/** The order type whose checkout fields the gate demands: the one the customer is using now
 *  (`orderState.options.type`, an id); `default_order_type` only when there is no current type. */
export const resolveGateOrderTypeId = ({ orderTypeId, configs }) => {
  const current = Number(orderTypeId)
  if (Number.isInteger(current) && current > 0) return current
  return ORDER_TYPE_ID_BY_SLUG[configs?.default_order_type?.value]
}

const GATE_FIELD_BY_USER_ATTRIBUTE = {
  cellphone: { code: 'mobile_phone', name: 'Mobile phone' },
  email: { code: 'email', name: 'Email' }
}

export const computeMissingProfileFields = ({ user, fields, configs, orderTypeId }) => {
  if (!user || user?.guest_id) return []
  if (!Array.isArray(fields)) return []

  const gateOrderTypeId = resolveGateOrderTypeId({ orderTypeId, configs })
  if (!gateOrderTypeId) return []

  const typeFields = fields.filter(
    (field) => field?.order_type_id === gateOrderTypeId && field?.enabled
  )

  const missing = []
  const addMissing = (code) => {
    if (!user?.[code] && !missing.includes(code)) missing.push(code)
  }

  typeFields.forEach((field) => {
    const code = field?.validation_field?.code
    if (!field?.required || !GATEABLE_FIELD_CODES.includes(code)) return
    addMissing(code)
  })

  const isRequiredField = (code) =>
    typeFields.some((field) => field?.validation_field?.code === code && field?.required)

  if (isRequiredField('mobile_phone') || configs?.verification_phone_required?.value === '1') {
    addMissing('cellphone')
  }
  if (isRequiredField('email') || configs?.verification_email_required?.value === '1') {
    addMissing('email')
  }

  return missing
}

/** The gate must only demand fields the form can render, so a demanded field with no enabled
 *  entry is forced to enabled + required. UserFormDetails reads these with `.find()`, so the
 *  result must hold at most one row per code — a synthesized row replaces the real one in
 *  place instead of being appended behind it. */
export const buildGateCheckoutFields = ({ fields, configs, missingFields, orderTypeId }) => {
  const gateOrderTypeId = resolveGateOrderTypeId({ orderTypeId, configs })
  if (!gateOrderTypeId) return []

  const realFields = Array.isArray(fields)
    ? fields.filter((field) => field?.order_type_id === gateOrderTypeId)
    : []

  const codesToSynthesize = new Set()
  ;(missingFields ?? []).forEach((attribute) => {
    const synthetic = GATE_FIELD_BY_USER_ATTRIBUTE[attribute]
    if (!synthetic) return

    const hasEnabledEntry = realFields.some(
      (field) => field?.validation_field?.code === synthetic.code && field?.enabled
    )
    if (hasEnabledEntry) return

    codesToSynthesize.add(synthetic.code)
  })

  const fallbackNameByCode = {}
  Object.values(GATE_FIELD_BY_USER_ATTRIBUTE).forEach(({ code, name }) => {
    fallbackNameByCode[code] = name
  })

  const result = []
  const handledCodes = new Set()

  realFields.forEach((field) => {
    const code = field?.validation_field?.code
    if (code && handledCodes.has(code)) return
    if (code) handledCodes.add(code)

    if (code && codesToSynthesize.has(code)) {
      result.push({
        ...field,
        enabled: true,
        required: true,
        validation_field: {
          ...field.validation_field,
          name: field?.validation_field?.name || fallbackNameByCode[code]
        }
      })
      return
    }

    result.push(field)
  })

  codesToSynthesize.forEach((code) => {
    if (handledCodes.has(code)) return

    result.push({
      order_type_id: gateOrderTypeId,
      enabled: true,
      required: true,
      validation_field: { code, name: fallbackNameByCode[code] }
    })
  })

  return result
}
