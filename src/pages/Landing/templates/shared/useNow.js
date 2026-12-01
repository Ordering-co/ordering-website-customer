import { useEffect, useState } from 'react'

// How often the clock of the page moves on: a minute is the finest thing the page says ("until 01:45", "opens 12:00")
const REFRESH_MS = 60 * 1000

/**
 * The current time in ms, refreshed every minute, for a state such as "Open now · until 01:45" that must not go stale
 * on a page left open. The first value is read at render, so the server render and the client's first one
 * agree on the shape (nothing hydrates: the client replaces the server's markup); the timer only runs in the browser
 * (effects do not run on the server) and stops with the component.
 * @param {number} [every] the refresh period in ms
 */
export const useNow = (every = REFRESH_MS) => {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), every)
    return () => clearInterval(id)
  }, [every])
  return now
}
