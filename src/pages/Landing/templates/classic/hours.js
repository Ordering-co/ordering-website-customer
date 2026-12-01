import { useMemo } from 'react'
import { useConfig } from '~components/contexts/ConfigContext'
import { useLanguage } from '~components/contexts/LanguageContext'
import { getDateTimeFormats } from '~components/utils/configHelpers'
import { hoursRows, storeHoursToday } from '../../storeHours'
import { useNow } from '../shared/useNow'

/** The project's clock format, as the hours are written. */
export const useTimeFormat = () => {
  const [{ configs }] = useConfig()
  return getDateTimeFormats(configs?.dates_general_format?.value).timeFormat
}

/**
 * The hours of a store as the page tells them, in the store's own zone (storeHours.js): `today` is
 * `{ index, text, status }` (the text of today's hours, null when closed all day; the state "Open now · until 01:45"
 * or "Closed · opens 12:00", null without a schedule) and `rows` the week as `{ days, hours, indexes }` (the days
 * that share their hours are one row). Both empty for a store that is not read yet.
 */
export const useStoreHours = (store) => {
  const [, t] = useLanguage()
  const timeFormat = useTimeFormat()
  const now = useNow()
  const schedule = JSON.stringify(store?.schedule)
  const rows = useMemo(() => {
    if (!store?.schedule) return []
    const full = [7, 1, 2, 3, 4, 5, 6].map((day) => t(`DAY${day}`, ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][day % 7]))
    const short = [7, 1, 2, 3, 4, 5, 6].map((day) => t(`DAYSHORT${day}`, ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][day % 7]))
    return hoursRows(store.schedule, { timeFormat, names: { full, short }, closed: t('CLOSED', 'Closed'), everyDay: t('LANDING_EVERY_DAY', 'every day') })
  }, [schedule, timeFormat, t])
  const today = store ? storeHoursToday(store, { now, timeFormat, t }) : null
  return { rows, today }
}
