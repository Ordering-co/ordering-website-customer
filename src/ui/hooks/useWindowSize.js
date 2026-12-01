import { useState, useEffect } from 'react'

// The size from the first render: a state that starts empty paints the phone's layout for a frame on a wide window (the
// columns appear one frame later: a layout shift when a page swaps its skeleton for its content, implementation notes). Without a
// window (the worker's render) there is none.
const read = () => typeof window === 'undefined'
  ? { width: undefined, height: undefined }
  : { width: window.innerWidth, height: window.innerHeight }

export const useWindowSize = () => {
  const [windowSize, setWindowSize] = useState(read)

  useEffect(() => {
    const handleResize = () => {
      setWindowSize({
        width: window.innerWidth,
        height: window.innerHeight
      })
    }

    window.addEventListener('resize', handleResize)
    handleResize()

    return () => window.removeEventListener('resize', handleResize)
  }, [])

  return windowSize
}
