import { useEffect, useState } from 'react'
import moment from 'moment'

/** The current moment, again every `every` ms: the minutes an estimate says move on their own. */
export const useNow = (every = 30000) => {
  const [now, setNow] = useState(() => moment())
  useEffect(() => {
    const id = setInterval(() => setNow(moment()), every)
    return () => clearInterval(id)
  }, [every])
  return now
}
