export const FORM_FIELDS = {
  contact: ['name', 'email', 'phone', 'message'],
  catering: ['name', 'email', 'date', 'guests', 'message'],
  event: ['name', 'email', 'date', 'guests', 'needs_catering', 'message']
}

export const FORM_LENGTHS = { name: 120, email: 254, phone: 40, message: 5000 }

const emailPattern = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/u

const validDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000-')) return false
  const date = new Date(value)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export const readFormFields = (type, data) => {
  const fields = {}
  const errors = {}
  for (const name of FORM_FIELDS[type]) {
    if (name === 'needs_catering') {
      fields[name] = data.has(name)
      continue
    }
    const value = String(data.get(name) ?? '').trim()
    const length = [...value].length
    if (!value && name !== 'phone') errors[name] = 'required'
    else if (length > FORM_LENGTHS[name]) errors[name] = 'length'
    else if (name === 'email' && !emailPattern.test(value)) errors[name] = 'email'
    else if (name === 'date' && !validDate(value)) errors[name] = 'date'
    else if (name === 'guests' && (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > 100000)) errors[name] = 'guests'
    fields[name] = name === 'guests' ? Number(value) : value
  }
  return { fields, errors }
}

export const siteFormRequest = async (ordering, type, { payload, signal } = {}) => {
  const headers = {
    'Content-Type': 'application/json',
    'X-Domain-X': window.location.origin
  }
  if (ordering.appId) headers['X-App-X'] = ordering.appId
  if (ordering.appInternalName) headers['X-INTERNAL-PRODUCT-X'] = ordering.appInternalName
  const path = `site_content/forms/${type}${payload ? '' : '/challenge'}`
  const response = await fetch(`${ordering.root}/${path}`, {
    headers,
    method: payload ? 'POST' : 'GET',
    ...(payload ? { body: JSON.stringify(payload) } : { cache: 'no-store' }),
    signal
  })
  const body = await response.json().catch(() => null)
  if (response.ok && body?.error === false) return body
  return { error: true, code: body?.error_codes?.[0] || body?.result?.[0] }
}
