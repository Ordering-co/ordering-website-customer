import React, { useMemo } from 'react'
import qrcode from 'qrcode-generator'

// The quiet zone a scanner needs around the code, in modules (the QR standard's minimum is 4).
const QUIET = 4

// The code of `value` as an image file (a data URL): one path for every dark module, painted with `color`.
const draw = (value, color) => {
  const code = qrcode(0, 'M')
  code.addData(value)
  code.make()
  const size = code.getModuleCount()
  const edge = size + QUIET * 2
  let path = ''
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) if (code.isDark(row, col)) path += `M${col} ${row}h1v1h-1z`
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-QUIET} ${-QUIET} ${edge} ${edge}" shape-rendering="crispEdges"><path d="${path}" fill="${color}"/></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

/**
 * A QR code of `value` as an image that fills its box. `color` is the modules' (the theme's, a CSS color) and `label` the
 * accessible name (already translated). It is an image and not an inline <svg>: an illustration is an image file.
 */
export const QrCode = ({ value, color, label, ...rest }) => {
  const src = useMemo(() => draw(value, color), [value, color])
  return <img src={src} alt={label} {...rest} />
}
