import { useLanguage } from '~components/contexts/LanguageContext'

const DEFAULT_LOCALE = 'en'

// "pt_BR" is "pt-BR"; a code the platform does not know is the default
const canonicalLocale = (code) => {
  try {
    return Intl.getCanonicalLocales(String(code || DEFAULT_LOCALE).replace(/_/g, '-'))[0] || DEFAULT_LOCALE
  } catch {
    return DEFAULT_LOCALE
  }
}

/** The form of a count for a language: `one` takes the first text, any other category the second; `_count_` is filled in. */
export const pluralText = (locale, count, one, other) => (new Intl.PluralRules(locale).select(count) === 'one' ? one : other).replace('_count_', () => String(count))

/**
 * `count(n, one, other)` for the language the page is read in. Pass both translations with their keys written out in the
 * call, so the catalog finds them: `count(n, t('LANDING_LOCATIONS_COUNT_ONE', '_count_ location'), t('LANDING_LOCATIONS_COUNT_OTHER', '_count_ locations'))`.
 */
export const useCount = () => {
  const locale = canonicalLocale(useLanguage()[0]?.language?.code)
  return (count, one, other) => pluralText(locale, count, one, other)
}
