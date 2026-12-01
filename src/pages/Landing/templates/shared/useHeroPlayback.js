import { useEffect, useState } from 'react'
import { useTheme } from 'styled-components'
import { REDUCED_MOTION_QUERY, themeMotionEnabled } from '~/utils/themeMotion'

const REDUCED_DATA_QUERY = '(prefers-reduced-data: reduce)'

export const useHeroPlayback = ({ video = false } = {}) => {
  const theme = useTheme()
  const [allowed, setAllowed] = useState(false)
  useEffect(() => {
    const motion = window.matchMedia?.(REDUCED_MOTION_QUERY)
    const data = video ? window.matchMedia?.(REDUCED_DATA_QUERY) : null
    const connection = video ? navigator.connection : null
    const update = () => setAllowed(!motion?.matches && !data?.matches && !connection?.saveData)
    update()
    const sources = [motion, data, connection]
    sources.forEach((source) => source?.addEventListener?.('change', update))
    return () => sources.forEach((source) => source?.removeEventListener?.('change', update))
  }, [video])
  return allowed && themeMotionEnabled(theme)
}
