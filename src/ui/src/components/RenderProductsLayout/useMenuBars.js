import { useEffect, useState } from 'react'

import { activeCategoryId } from '~ui/src/components/BusinessProductsCategories/scrollToCategory'
import { HEADER_DOCK_EVENT, HEADER_STATE_EVENT, headerVisibleBottom } from '~ui/src/components/Header/scrollBehavior'

// The category the page is reading (the one under the fixed bars), kept while the page scrolls, the header
// comes or goes and the window changes size.
export const useActiveCategory = (ids) => {
  const [active, setActive] = useState(null)
  const key = ids.join()
  useEffect(() => {
    // a frame later: the bars that answer the same event (the sticky top, a revealing header) have moved by then
    // (one pending frame at a time, cancelled when the layout goes)
    let frame = null
    const update = () => {
      if (frame !== null) return
      frame = requestAnimationFrame(() => {
        frame = null
        setActive(activeCategoryId(ids))
      })
    }
    update()
    // the name bar fixes or frees itself after the scroll event (a revealing header): measure again then
    const name = document.getElementById('business_name_bar')
    const observer = name && typeof MutationObserver === 'function' ? new MutationObserver(update) : null
    observer?.observe(name, { attributes: true, attributeFilter: ['class'] })
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    window.addEventListener(HEADER_STATE_EVENT, update)
    window.addEventListener(HEADER_DOCK_EVENT, update)
    return () => {
      if (frame !== null) cancelAnimationFrame(frame)
      observer?.disconnect()
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
      window.removeEventListener(HEADER_STATE_EVENT, update)
      window.removeEventListener(HEADER_DOCK_EVENT, update)
    }
  }, [key])
  return active
}

// What the bars stick under: the header while it is on view and the business name once it is fixed (what the
// groceries list does for its own box). It is written on `root` (`--categories-sticky-top`, which the bars and
// the lists read) and `bar` gets `is-stuck` once it touches them (its shadow).
export const useStickyBars = (rootRef, barRef, enabled = true) => {
  useEffect(() => {
    if (!enabled) return undefined
    const name = document.getElementById('business_name_bar')
    const place = () => {
      const root = rootRef.current
      if (!root) return
      const nameBottom = name?.classList.contains('fixed-name') ? name.getBoundingClientRect().bottom : 0
      const top = Math.max(0, Math.round(Math.max(headerVisibleBottom(), nameBottom)))
      root.style.setProperty('--categories-sticky-top', `${top}px`)
      const bar = barRef.current
      bar?.classList.toggle('is-stuck', window.scrollY > 0 && bar.getBoundingClientRect().top <= top + 1)
    }
    place()
    const observer = name && typeof MutationObserver === 'function' ? new MutationObserver(place) : null
    observer?.observe(name, { attributes: true, attributeFilter: ['class'] })
    window.addEventListener('scroll', place, { passive: true })
    window.addEventListener('resize', place)
    window.addEventListener(HEADER_STATE_EVENT, place)
    window.addEventListener(HEADER_DOCK_EVENT, place)
    return () => {
      observer?.disconnect()
      window.removeEventListener('scroll', place)
      window.removeEventListener('resize', place)
      window.removeEventListener(HEADER_STATE_EVENT, place)
      window.removeEventListener(HEADER_DOCK_EVENT, place)
    }
  }, [enabled])
}
