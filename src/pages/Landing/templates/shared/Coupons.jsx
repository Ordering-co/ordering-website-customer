import React from 'react'
import { ArrowButtons, useCarousel } from './Carousel'
import { Foot, Name, Photo, Price, Text, Ticket, Track } from './couponStyles'

// a price of more characters than this ("$ 12" has four) is long
const LONG_PRICE = 5
// a price in words ("2 for $20") is set smaller from this many characters on
const TEXT_PRICE = 8
// a number with at most a currency mark around it ("$12", "12 €")
const FIGURE = /^\D{0,3}\d+(?:[.,]\d+)?\D{0,3}$/

// the columns of a desktop's grid of tickets: the ones that leave no lone row (5 is 3 + 2, 6 is 3 x 2, 8 is 4 x 2)
const columnsFor = (count) => ({ 5: 3, 6: 3, 9: 3, 10: 5, 12: 4 }[count] || Math.min(count, 4))

/**
 * How a ticket sets its price: `scale` (a multiple of the display size) and whether it may `wrap`. A figure ("$30.99") stays on one
 * line and is set smaller in the carousel when it is long; words ("2 for $20") wrap inside the ticket and shrink with their length,
 * so no price runs past its ticket on a phone.
 */
export const priceFit = (price, scale, carousel) => {
  const text = String(price).trim()
  if (FIGURE.test(text)) return { scale: carousel && text.length > LONG_PRICE ? scale * 0.72 : scale, wrap: false }
  return { scale: scale * Math.min(1, TEXT_PRICE / text.length), wrap: true }
}

/**
 * The coupons of a franchise's home (implementation notes, shared by the designs that paint them): a ticket each, with its photo, its
 * price in large type, its name and line, and under a torn edge its fine print and the way to take it. The block is only the
 * list: the band, its title and the empty case (nothing to show, nothing painted) are the design's. The data is `couponsOf`'s.
 *
 * - `items`: `[{ id, price, name, text, image, url, fine }]`
 * - `action(item)`: `{ label, href, onClick?, target?, rel? }` of the link on each ticket, or null for a ticket with none
 * - `layout`: `grid` (default; a row that scrolls sideways on a phone) or `carousel` (always a row that scrolls, the
 *   row takes the keyboard's arrows, its previous and next buttons stop at its ends and are not painted when everything fits)
 * - `ground`: the color token of the band behind (the holes of the tickets show it)
 * - `label`: the accessible name of the list
 * - `scale`: the price's size as a multiple of the theme's `display` style (1.6 by default)
 */
export const Coupons = ({ items, action, layout = 'grid', ground = 'surface_alt', label, scale = 1.6 }) => {
  const row = useCarousel(items.length)
  const carousel = layout === 'carousel'
  return (
    <>
      <Track ref={row.ref} aria-label={label} $carousel={carousel} $cols={columnsFor(items.length)} data-fade={carousel && !row.fits ? (row.arrows.start ? 'end' : row.arrows.end ? 'start' : 'both') : undefined} tabIndex={carousel ? 0 : undefined} onScroll={carousel ? row.onScroll : undefined} data-coupons=''>
        {items.map((item) => {
          const link = action?.(item)
          const fit = priceFit(item.price, scale, carousel)
          return (
            <li key={item.id}>
              <Ticket $ground={ground}>
                {item.image && <Photo src={item.image} alt='' loading='lazy' decoding='async' />}
                <Price $scale={fit.scale} $wrap={fit.wrap}>{item.price}</Price>
                <Name>{item.name}</Name>
                {item.text && <Text>{item.text}</Text>}
                {(item.fine || link) && (
                  <Foot>
                    <span>{item.fine}</span>
                    {link && <a href={link.href} onClick={link.onClick} target={link.target} rel={link.rel} aria-label={`${link.label}: ${item.name}`}>{link.label}</a>}
                  </Foot>
                )}
              </Ticket>
            </li>
          )
        })}
      </Track>
      {carousel && !row.fits && <ArrowButtons {...row.arrows} />}
    </>
  )
}
