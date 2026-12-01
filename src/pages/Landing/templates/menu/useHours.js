import { useEffect, useMemo, useState } from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useConfig } from '~components/contexts/ConfigContext'
import { getDateTimeFormats } from '~components/utils/configHelpers'
import { hoursRows, storeHoursToday } from '../../storeHours'

const FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
// the API's weekday order: Sunday last (DAY7), then Monday to Saturday
const DAYS = [7, 1, 2, 3, 4, 5, 6]
// the clock of the state moves on without a reload
const STATE_REFRESH_MS = 60 * 1000

const useNow = () => {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), STATE_REFRESH_MS)
    return () => clearInterval(id)
  }, [])
  return now
}

/**
 * The hours of a store as the design tells them, in the store's own zone (storeHours.js): `today` is today's text
 * ("12:00 – 01:45", null when closed or no schedule), `status` whether it is open now (`{ open, text, detail }`, null
 * when the store has no schedule), `rows` the week with the days that share hours together and `everyDay` whether
 * it is the one row of the whole week; `todayIndex` is today's weekday in the store's zone (the `indexes` of a row). `business` is the store as useStoreLanding reads it (null: all empty).
 */
export const useHours = (business) => {
  const [, t] = useLanguage()
  const [{ configs }] = useConfig()
  const now = useNow()
  const format = configs?.dates_general_format?.value
  const everyDayLabel = t('LANDING_EVERY_DAY', 'every day')
  const schedule = JSON.stringify(business?.schedule)

  const rows = useMemo(() => {
    if (!business?.schedule) return []
    const { timeFormat } = getDateTimeFormats(format)
    const full = DAYS.map((day) => t(`DAY${day}`, FULL[day % 7]))
    const short = DAYS.map((day) => t(`DAYSHORT${day}`, SHORT[day % 7]))
    return hoursRows(business.schedule, { timeFormat, names: { full, short }, closed: t('CLOSED', 'Closed'), everyDay: everyDayLabel })
  }, [schedule, format, everyDayLabel])

  if (!business) return { today: null, todayIndex: null, status: null, rows: [], everyDay: false }
  const { timeFormat } = getDateTimeFormats(format)
  const { text, status, index } = storeHoursToday(business, { now, timeFormat, t })
  return { today: text, todayIndex: index, status, rows, everyDay: rows.length === 1 && rows[0].days === everyDayLabel }
}
