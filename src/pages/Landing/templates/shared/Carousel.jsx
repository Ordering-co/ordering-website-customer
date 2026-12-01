import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { prefersReducedMotion } from '~/utils/themeMotion'
import { Arrows } from './couponStyles'

// how close to an end of the row (px) counts as being at it: the browser rounds fractional scroll positions
const EDGE = 2

/**
 * Where the row that scrolls is: at its start, at its end, both when everything fits (no arrows then). It is measured when the row
 * is painted (also when it appears after its data), when it scrolls, the window changes size or the items change (`key`), so the
 * server's markup and the first render agree: the row starts at its start with room to go on.
 */
const useScrollEdges = (row, key) => {
  const [edges, setEdges] = useState({ start: true, end: false })
  const measure = useCallback(() => {
    if (!row) return
    const start = Math.abs(row.scrollLeft) <= EDGE
    const end = Math.abs(row.scrollLeft) + row.clientWidth >= row.scrollWidth - EDGE
    setEdges((now) => (now.start === start && now.end === end ? now : { start, end }))
  }, [row])
  useEffect(() => {
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [measure, key])
  return { ...edges, measure }
}

/**
 * Previous and next. At an end a button says so with `aria-disabled` and does nothing (a native `disabled` would drop the focus the
 * keyboard visitor has on it); when the arrows go away (everything fits now) the focus they hold goes to the row first. `Box` is the
 * element that holds the two buttons (the coupons' own row of arrows by default).
 */
export const ArrowButtons = ({ start, end, scroll, focusRow, Box = Arrows }) => {
  const [{ language }, t] = useLanguage()
  const rtl = !!language?.rtl
  const box = useRef(null)
  // the cleanup runs before the arrows leave the page, while the focus is still on one of them
  useLayoutEffect(() => () => {
    if (box.current?.contains(document.activeElement)) focusRow()
  }, [focusRow])
  const props = (atEdge, direction) => ({
    'aria-disabled': atEdge || undefined,
    'data-disabled': atEdge ? '' : undefined,
    onClick: atEdge ? undefined : () => scroll(direction)
  })
  return (
    <Box ref={box}>
      <Button type='button' shape='icon' size='lg' appearance='outline' color='neutral' aria-label={t('PREVIOUS', 'Previous')} {...props(start, -1)}><Icon name={rtl ? 'chevronRight' : 'chevronLeft'} /></Button>
      <Button type='button' shape='icon' size='lg' appearance='outline' color='neutral' aria-label={t('NEXT', 'Next')} {...props(end, 1)}><Icon name={rtl ? 'chevronLeft' : 'chevronRight'} /></Button>
    </Box>
  )
}

/**
 * The mechanics of a row that scrolls sideways with previous and next buttons (the coupons' and the neighborhood
 * home's rows). Put `ref`, `onScroll` and, on the row, `tabIndex={0}`; paint `<ArrowButtons {...arrows} />` wherever the buttons go
 * when `!fits`. `key` is what makes the row change (the number of its items). In a right-to-left page "next" is toward the left.
 */
export const useCarousel = (key) => {
  // the row is state, not a ref object: a row that is painted later than the hook (it waits for its data) is measured when it appears
  const [row, ref] = useState(null)
  const { start, end, measure } = useScrollEdges(row, key)
  const focusRow = useCallback(() => row?.focus?.(), [row])
  const scroll = (direction) => {
    const sign = row && getComputedStyle(row).direction === 'rtl' ? -1 : 1
    row?.scrollBy?.({ left: sign * direction * row.clientWidth * 0.8, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  }
  return { ref, onScroll: measure, fits: start && end, arrows: { start, end, scroll, focusRow } }
}
