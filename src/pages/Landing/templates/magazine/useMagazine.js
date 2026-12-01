import { useMemo } from 'react'
import { useTheme } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useConfig } from '~components/contexts/ConfigContext'
import { getDateTimeFormats } from '~components/utils/configHelpers'
import { themeValue } from '~/utils/themeTokens'
import { useStoreLanding } from '../../useStoreLanding'
import { hoursRows, storeHoursToday } from '../../storeHours'
import { useNow } from '../shared/useNow'
import { coverDishes, tickerDishes } from './facts'

const DEFAULT_LOCALE = 'en'

// "pt_BR" is "pt-BR"; a code the platform does not know is the default
const canonicalLocale = (code) => {
  try {
    return Intl.getCanonicalLocales(String(code || DEFAULT_LOCALE).replace(/_/g, '-'))[0] || DEFAULT_LOCALE
  } catch {
    return DEFAULT_LOCALE
  }
}

/** The language the page is read in (for plurals, lists, dates and capitals) as a valid locale; 'en' when the app has none yet or it is not one. */
export const useLocale = () => canonicalLocale(useLanguage()[0]?.language?.code)

/**
 * `components.landing.base.<key>` of the theme (the magazine's own settings: `magazine_letter_spacing` and
 * `magazine_dish_ticker`, raw).
 */
export const useMagazineSetting = (key) => themeValue(useTheme(), 'landing', `base.${key}`)

/** The four dishes of the cover and the features: the lead first (see coverDishes), from the featured list. */
export const useCoverDishes = (store) => {
  const { featured } = useStoreLanding(store, ['featured'])
  const dishes = useMemo(() => coverDishes(featured.data), [featured.data])
  return { dishes, loading: featured.loading }
}

/** The dishes of the strip (see tickerDishes). */
export const useTicker = (store) => {
  const { featured, menu } = useStoreLanding(store, ['featured', 'menu'])
  return useMemo(() => tickerDishes(menu.data, featured.data), [menu.data, featured.data])
}

/**
 * Today's state of a store in its own time (`storeHoursToday`, the project's clock format), moving on every minute:
 * `{ open, text, detail }`, or null when the store has no schedule to tell it by. `now` (ms) is for a caller that keeps
 * its own clock (a list of stores).
 */
export const useStoreStatus = (business, now) => {
  const [, t] = useLanguage()
  const [{ configs }] = useConfig()
  const own = useNow()
  const { timeFormat } = getDateTimeFormats(configs?.dates_general_format?.value)
  return business ? storeHoursToday(business, { now: now ?? own, timeFormat, t }).status : null
}

/** The week of a store's hours as rows ("every day", "Mon – Fri"), in the store's own zone. */
export const useHoursRows = (business) => {
  const [, t] = useLanguage()
  const [{ configs }] = useConfig()
  const format = configs?.dates_general_format?.value
  const schedule = JSON.stringify(business?.schedule)
  return useMemo(() => {
    const closed = t('CLOSED', 'Closed')
    if (!business?.schedule) return { rows: [], closed }
    const { timeFormat } = getDateTimeFormats(format)
    const days = [7, 1, 2, 3, 4, 5, 6]
    const full = days.map((day) => t(`DAY${day}`, ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][day % 7]))
    const short = days.map((day) => t(`DAYSHORT${day}`, ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][day % 7]))
    return { rows: hoursRows(business.schedule, { timeFormat, names: { full, short }, closed, everyDay: t('LANDING_EVERY_DAY', 'every day') }), closed }
  }, [schedule, format])
}

/**
 * The form of a count for the language: pass the translations of both forms (each key written out in the call, so the
 * catalog finds it) and the count; the form is the language's plural category (`one`, else the
 * other) and its `_count_` is filled in.
 */
export const useCount = () => {
  const locale = useLocale()
  return (count, one, other) => (new Intl.PluralRules(locale).select(count) === 'one' ? one : other).replace('_count_', () => String(count))
}

/** A list as the language writes it ("a, b and c"). */
export const useList = () => {
  const locale = useLocale()
  return (items) => {
    try {
      return new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(items)
    } catch {
      return items.join(', ')
    }
  }
}

/** The ways to order a store has on (`services.data`): `{ key, name, time }`, with a time ("In about 30 min") only when the store has one. */
export const waysOf = (services, t) => {
  if (!services) return []
  return [
    services.delivery?.enabled && {
      key: 'delivery',
      name: t('DELIVERY', 'Delivery'),
      time: services.delivery.time ? t('LANDING_MAGAZINE_DELIVERY_TIME', 'In about _minutes_ min', { minutes: services.delivery.time }) : ''
    },
    services.pickup?.enabled && {
      key: 'pickup',
      name: t('PICKUP', 'Pickup'),
      time: services.pickup.time ? t('LANDING_MAGAZINE_PICKUP_TIME', 'Ready in about _minutes_ min', { minutes: services.pickup.time }) : ''
    },
    services.eatin?.enabled && { key: 'eatin', name: t('EAT_IN', 'Eat in'), time: '' }
  ].filter(Boolean)
}
