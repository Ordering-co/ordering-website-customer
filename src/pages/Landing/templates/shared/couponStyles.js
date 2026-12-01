import styled, { css } from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { MOBILE_WEB_MAX_WIDTH } from '~/utils/themeCss'
import { themeBorderStyle, themeBorderWidth, themeMedia, themeRadius, themeSpace, themeText, themeTextParts } from '~/utils/themeTokens'
import { touchTarget } from './touchStyles'

// The coupon block : tickets with a photo, a big price and a punched edge. Every value is the theme's: color from
// its tokens, space from its steps, type as multiples of the size of its `display` style. `$ground` is the color token of
// the band behind the tickets (the punched holes show it).

const phone = `(width < ${MOBILE_WEB_MAX_WIDTH}px)`
const size = (theme, style, factor) => `calc(${themeTextParts(theme, style)['font-size']} * ${factor})`
const display = (theme) => css`
  ${themeText(theme, 'display', { props: ['family', 'weight'] })}
  text-transform: uppercase;
  line-height: 0.9;
`

// the width of a ticket: a share of the theme's largest media box
const ticketWidth = (theme) => `calc(${themeMedia(theme, '5xl')} * 0.8)`

export const Track = styled.ul`
  box-sizing: border-box;
  list-style: none;
  margin: 0;
  padding: 0;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  ${({ $carousel, $cols, theme }) => ($carousel
    ? css`
      display: grid;
      grid-auto-flow: column;
      /* wider than the grid's tickets: the price is the star, and a row of them runs past the edge */
      grid-auto-columns: min(calc(${ticketWidth(theme)} * 1.3), 82%);
      outline-offset: calc(${themeBorderWidth(theme, 'thick')} * -1);
      /* the first ticket stops at the row's own padding, so the row rests at its start (scrollLeft 0) */
      scroll-padding-inline: calc(${themeSpace(theme, 'lg')} / 2);
    `
    : css`
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, ${ticketWidth(theme)}), 1fr));
      /* a desktop's row has as many tickets as divide the list (3 x 2, not 4 + 2) */
      ${$cols ? css`@media (min-width: 64rem) { grid-template-columns: repeat(${$cols}, minmax(0, 1fr)); }` : ''}
      @media ${phone} {
        grid-template-columns: none;
        grid-auto-flow: column;
        grid-auto-columns: 78%;
      }
    `)}
  /* a row that scrolls sideways: each ticket stops at the start */
  ${({ $carousel }) => ($carousel
    ? css`overflow-x: auto; scroll-snap-type: x mandatory;`
    : css`@media ${phone} { overflow-x: auto; scroll-snap-type: x mandatory; }`)}
  /* room for the punched holes at the edges of a row that scrolls (their halves stick out of the ticket) */
  margin-inline: calc(${({ theme }) => themeSpace(theme, 'lg')} / -2);
  padding-inline: calc(${({ theme }) => themeSpace(theme, 'lg')} / 2);
  padding-bottom: ${({ theme }) => themeSpace(theme, 'xs')};
  > li { scroll-snap-align: start; }
  /* a ticket cut by the row's edge fades into it, on the side(s) where the row goes on: it is not cut in two with a hard edge */
  ${({ theme }) => {
    const fade = themeSpace(theme, 'xxl')
    const mask = (direction, stops) => `linear-gradient(${direction}, ${stops.replaceAll('F', fade)})`
    const ends = { end: 'currentColor calc(100% - F), transparent', start: 'transparent, currentColor F', both: 'transparent, currentColor F, currentColor calc(100% - F), transparent' }
    return css`
      ${Object.entries(ends).map(([side, stops]) => `
        &[data-fade='${side}'] { mask-image: ${mask('to right', stops)}; }
        &[data-fade='${side}']:dir(rtl) { mask-image: ${mask('to left', stops)}; }
      `).join('')}
    `
  }}
`

export const Arrows = styled.div`
  display: flex;
  justify-content: end;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  margin-top: ${({ theme }) => themeSpace(theme, 'lg')};
`

export const Ticket = styled.article`
  position: relative;
  box-sizing: border-box;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-content: start;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  height: 100%;
  padding: ${({ theme }) => themeSpace(theme, 'lg')};
  background: ${({ theme }) => themeColor(theme, 'background')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  border-radius: ${({ theme }) => themeRadius(theme, 'lg')};
  /* the punched holes of a ticket: half circles of the band's color on both sides */
  &::before, &::after {
    content: '';
    position: absolute;
    top: 50%;
    width: ${({ theme }) => themeSpace(theme, 'lg')};
    aspect-ratio: 1;
    border-radius: 50%;
    background: ${({ theme, $ground }) => themeColor(theme, $ground)};
    translate: 0 -50%;
  }
  &::before { inset-inline-start: calc(${({ theme }) => themeSpace(theme, 'lg')} / -2); }
  &::after { inset-inline-end: calc(${({ theme }) => themeSpace(theme, 'lg')} / -2); }
`

export const Photo = styled.img`
  display: block;
  width: 100%;
  aspect-ratio: 16 / 10;
  object-fit: cover;
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
`

export const Price = styled.span`
  ${({ theme }) => display(theme)}
  font-size: ${({ theme, $scale = 1.6 }) => size(theme, 'display', $scale)};
  color: ${({ theme }) => themeColor(theme, 'primary_text')};
  font-variant-numeric: lining-nums tabular-nums;
  /* a price that is a figure never breaks between its currency mark and its number ("$ 12"); words ("2 for $20") wrap inside the ticket */
  ${({ $wrap }) => ($wrap ? css`white-space: normal; overflow-wrap: anywhere;` : css`white-space: nowrap;`)}
`

export const Name = styled.h3`
  margin: 0;
  ${({ theme }) => themeText(theme, 'label', { props: ['family', 'size', 'line', 'weight'] })}
`

export const Text = styled.p`
  margin: 0;
  overflow-wrap: anywhere;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
`

// the tear-off edge: a dashed line over the fine print and the way to take it
export const Foot = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  margin-top: ${({ theme }) => themeSpace(theme, 'xs')};
  padding-top: ${({ theme }) => themeSpace(theme, 'md')};
  border-top: ${({ theme }) => themeBorderWidth(theme, 'thick')} dashed ${({ theme }) => themeColor(theme, 'border_strong')};
  ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line', 'weight'] })}
  a {
    color: ${({ theme }) => themeColor(theme, 'primary_text')};
    ${({ theme }) => themeText(theme, 'label', { props: ['weight'] })}
    border-bottom: ${({ theme }) => themeBorderWidth(theme, 'thick')} ${({ theme }) => themeBorderStyle(theme)} currentColor;
    text-decoration: none;
    ${touchTarget}
  }
`
