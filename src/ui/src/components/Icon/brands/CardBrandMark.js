import React from 'react'

/* The mark of a card's brand: a card face of its own drawing with a shape or the brand's name in it. They are
   approximations, not the brands' logos: one color (the text's, `currentColor`), the font of the page, and no
   copied artwork. The size is its box's: the parent gives it a height (a level of the theme's icons) and the 8:5 ratio
   of a card does the rest. Decorative: the card's text names the brand. */

const FACE = <rect x='1' y='1' width='30' height='18' rx='3' fill='none' stroke='currentColor' strokeWidth='1.5' />

const Word = ({ children, size = 7, y = 12.2, weight = 800, italic = false, spacing = 0.3 }) => (
  <text
    x='16'
    y={y}
    textAnchor='middle'
    fontSize={size}
    fontWeight={weight}
    fontStyle={italic ? 'italic' : 'normal'}
    letterSpacing={spacing}
    fill='currentColor'
    style={{ fontFamily: 'inherit' }}
  >
    {children}
  </text>
)

const MARKS = {
  visa: <Word italic size={8}>VISA</Word>,
  mastercard: (
    <>
      <circle cx='12.5' cy='10' r='4.5' fill='none' stroke='currentColor' strokeWidth='1.5' />
      <circle cx='19.5' cy='10' r='4.5' fill='currentColor' fillOpacity='0.35' stroke='currentColor' strokeWidth='1.5' />
    </>
  ),
  amex: (
    <>
      <rect x='4.5' y='5.5' width='23' height='9' rx='1.5' fill='none' stroke='currentColor' strokeWidth='1' />
      <Word size={5.6} y={11.8} spacing={0.4}>AMEX</Word>
    </>
  ),
  discover: (
    <>
      <Word size={5.2} y={11.5} spacing={0.2}>DISC</Word>
      <circle cx='26' cy='10' r='2' fill='currentColor' />
    </>
  ),
  diners: (
    <>
      <circle cx='16' cy='10' r='5' fill='none' stroke='currentColor' strokeWidth='1.5' />
      <path d='M16 5v10' stroke='currentColor' strokeWidth='1.5' />
    </>
  ),
  jcb: <path d='M10 5.5v7a2 2 0 0 1-2.5 2M16 5.5v9M22 5.5h-1.5a1.5 1.5 0 0 0 0 3H22a1.5 1.5 0 0 1 0 3h-2' fill='none' stroke='currentColor' strokeWidth='1.8' strokeLinecap='round' />,
  unionpay: <path d='M9 5.5l-2 9M14 5.5l-2 9M19 5.5l-2 9M24 5.5l-2 9' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' />,
  // a card without a known brand: its chip
  generic: (
    <>
      <rect x='6' y='6.5' width='7' height='5.5' rx='1' fill='none' stroke='currentColor' strokeWidth='1.3' />
      <path d='M6 15h14' stroke='currentColor' strokeWidth='1.3' strokeLinecap='round' />
    </>
  )
}

export const CardBrandMark = ({ brand = 'generic', ...rest }) => (
  <svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 20' aria-hidden='true' focusable='false' data-brand={brand} {...rest}>
    {FACE}
    {MARKS[brand] || MARKS.generic}
  </svg>
)
