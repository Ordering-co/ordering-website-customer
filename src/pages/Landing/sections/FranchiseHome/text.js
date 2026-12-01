/** `text` with each `_name_` of `values` filled in (the catalog's placeholder style). */
export const fill = (text, values) => Object.entries(values).reduce((out, [name, value]) => out.replace(`_${name}_`, () => String(value)), text)

/**
 * What "Find your _brand_" calls the brand: its name, or "restaurant" for a franchise whose site and main store name
 * nothing (so the sentence still reads).
 */
export const brandWord = (t, name) => name || t('LANDING_BRAND_FALLBACK', 'restaurant')
