// the one rule to show a name that comes from the API (taxes, fees, offers, payment
// methods, order states...). The API names some of them with an untranslated key
// ("DELIVERY_TAX"), so a name is never printed as it arrives:
//   1. the dictionary text for its key, when it has one (the catalog in i18n/translations.json);
//   2. else the readable name: "DELIVERY_TAX" -> "Delivery tax"; a name that is already text stays.
// i18n:verify (i18n/scanKeys.cjs) fails on any other t(<not a literal>) call, so new sites use this.

export const toLangKey = (value) => value
  ?.normalize('NFD')
  ?.replace(/[̀-ͯ]/g, '')
  ?.trim()
  ?.toUpperCase()
  ?.replace(/[^A-Z0-9]+/g, '_')
  ?.replace(/^_+|_+$/g, '')

// a name with underscores and no spaces is a key, not text
export const readableName = (name) => {
  if (typeof name !== 'string') return ''
  const text = name.trim()
  if (!/^[^\s]*_[^\s]*$/.test(text)) return text
  const words = text.replace(/_+/g, ' ').trim().toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/**
 * @param {Function} t the t of useLanguage
 * @param {string} name what the API sent
 * @param {string} [keyFrom] what to look the dictionary up by when it is not the name
 *   (a payment method's gateway, a prefix + name); the readable name is still the fallback
 */
export const labelFromApi = (t, name, keyFrom) => {
  const label = readableName(name)
  if (!label) return ''
  const key = toLangKey(keyFrom || name)
  return key ? t(key, label) : label
}
