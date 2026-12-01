import styled from 'styled-components'
import { inkLine, inkSurface, onInk, themeColor, withAlpha } from '~/utils/themeColors'
import { MOBILE_WEB_MAX_WIDTH } from '~/utils/themeCss'
import { pageGutter, themeBorderStyle, themeBorderWidth, themeRadius, themeSpace, themeText, themeTextParts } from '~/utils/themeTokens'
import { Bar, capitals } from '../editorial/styles'
import { PAGE_WIDTH } from '../../contentWidth'
import { touchTarget } from '../shared/touchStyles'

// The "Deals" home of a franchise : a shop's counter of offers. A dark bar and hero, a white order box with the
// accent on its edge, the coupons as a row of tickets with the price in the largest type, and a compact list of the menu. Every
// value is the theme's: color from its tokens (the carbon is `inverse_surface`, the red `primary`, the mustard `warning`, the
// cream `surface_alt`), space from its steps, type as multiples of the size of its `display` style (heavy capitals). The
// only numbers here are proportions of the layout.

const phone = `(width < ${MOBILE_WEB_MAX_WIDTH}px)`
const tablet = `(width < ${MOBILE_WEB_MAX_WIDTH * 1.5}px)`

const size = (theme, style, factor) => `calc(${themeTextParts(theme, style)['font-size']} * ${factor})`
const fluid = (theme, min, vw, max) => `clamp(${size(theme, 'display', min)}, ${vw}vw, ${size(theme, 'display', max)})`
const emphasis = (theme) => themeText(theme, 'label', { props: ['weight'] })

// ---- the header: the carbon bar with the shop the order starts at ------------------------------

export const Top = styled(Bar)`
  background: ${({ theme }) => inkSurface(theme)};
  color: ${({ theme }) => onInk(theme)};
  border-bottom: 0;
`

export const Where = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  flex: 1;
  min-width: 0;
  ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
  svg { flex: none; color: ${({ theme }) => themeColor(theme, 'warning')}; }
  b {
    ${({ theme }) => capitals(theme)}
    font-size: ${({ theme }) => size(theme, 'display', 0.6)};
    /* the shop's name is one line, cut with an ellipsis: it was broken in the middle of a word ("TR / OY") */
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  a {
    flex: none;
    ${touchTarget}
    color: ${({ theme }) => themeColor(theme, 'warning')};
    ${({ theme }) => emphasis(theme)}
    &:visited { color: ${({ theme }) => themeColor(theme, 'warning')}; }
  }
`

// "Ordering from:" is the lead of the line; on a phone the shop and "change" are enough
export const Lead = styled.span`
  @media ${phone} { display: none; }
`

export const SignIn = styled.a`
  color: inherit;
  text-decoration: none;
  white-space: nowrap;
  ${({ theme }) => emphasis(theme)}
  &:visited { color: inherit; }
  &:hover { text-decoration: underline; }
  @media ${phone} { display: none; }
`

// ---- the start of the order -----------------------------------------------------------------

export const Start = styled.section`
  position: relative;
  overflow: hidden;
  box-sizing: border-box;
  background: ${({ theme }) => inkSurface(theme)};
  color: ${({ theme }) => onInk(theme)};
  ${({ theme }) => inkLine(theme)}
  padding: calc(${({ theme }) => themeSpace(theme, 'xxxl')} * 1.4) ${({ theme }) => pageGutter(theme)}px;
  /* the photo lies under a carbon gradient that holds the text at its left */
  &::after {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(90deg, ${({ theme }) => withAlpha(inkSurface(theme), 0.94)} 0, ${({ theme }) => withAlpha(inkSurface(theme), 0.78)} 55%, ${({ theme }) => withAlpha(inkSurface(theme), 0.5)} 100%);
  }
  @media ${phone} {
    padding-block: ${({ theme }) => themeSpace(theme, 'xxl')};
  }
`

export const Cover = styled.img`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
`

export const StartGrid = styled.div`
  position: relative;
  z-index: 2;
  box-sizing: border-box;
  display: grid;
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
  gap: ${({ theme }) => themeSpace(theme, 'xxxl')};
  align-items: center;
  width: 100%;
  max-width: ${PAGE_WIDTH};
  margin-inline: auto;
  @media ${tablet} {
    grid-template-columns: minmax(0, 1fr);
    gap: ${({ theme }) => themeSpace(theme, 'xl')};
  }
`

// the offer comes first at every width (the headline before the box that acts on it), the order box beside or under it
export const Big = styled.div`
  order: 1;
`

export const BigTitle = styled.h1`
  margin: 0;
  ${({ theme }) => capitals(theme)}
  color: ${({ theme }) => themeColor(theme, 'warning')};
  font-size: ${({ theme }) => fluid(theme, 1.2, 6, 2.6)};
  line-height: 0.9;
  overflow-wrap: anywhere;
`

// the offer's price, the largest figure after the headline
export const BigFrom = styled.p`
  margin: ${({ theme }) => themeSpace(theme, 'md')} 0 0;
  ${({ theme }) => capitals(theme)}
  font-size: ${({ theme }) => size(theme, 'display', 1.5)};
  font-variant-numeric: lining-nums tabular-nums;
  /* the currency sign stays with its figure ("$ 14.99": the space is not a break) */
  white-space: nowrap;
  @media ${phone} { font-size: ${({ theme }) => size(theme, 'display', 1.15)}; }
`

export const BigLine = styled.p`
  margin: ${({ theme }) => themeSpace(theme, 'lg')} 0 0;
  max-width: 26ch;
  ${({ theme }) => emphasis(theme)}
  font-size: ${({ theme }) => size(theme, 'body_lg', 1.2)};
`

// the order box (the Party Shoppe's panel, shared) with the accent on its top edge, the carbon on its switch
export const BoxSlot = styled.div`
  order: 2;
  > [data-party-order] {
    border-top: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => themeBorderStyle(theme)} ${({ theme }) => themeColor(theme, 'primary')};
    border-radius: ${({ theme }) => themeRadius(theme, 'lg')};
  }
`

// ---- the browse list --------------------------------------------------------------------------

export const Rows = styled.ul`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0 ${({ theme }) => themeSpace(theme, 'xl')};
  margin: 0;
  padding: 0;
  list-style: none;
  @media ${tablet} { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  @media ${phone} { grid-template-columns: minmax(0, 1fr); }
  > li { border-bottom: ${({ theme }) => themeBorderWidth(theme, 'thick')} ${({ theme }) => themeBorderStyle(theme)} ${({ theme }) => themeColor(theme, 'border')}; }
`

export const Row = styled.a`
  display: grid;
  grid-template-columns: calc(${({ theme }) => themeSpace(theme, 'xxxl')} * 1.5) minmax(0, 1fr) auto;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  padding-block: ${({ theme }) => themeSpace(theme, 'sm')};
  color: inherit;
  text-decoration: none;
  &:visited { color: inherit; }
  b {
    ${({ theme }) => capitals(theme)}
    font-size: ${({ theme }) => size(theme, 'display', 0.65)};
  }
  svg { color: ${({ theme }) => themeColor(theme, 'primary_text')}; }
  &:hover b {
    text-decoration: underline;
    text-decoration-thickness: ${({ theme }) => themeBorderWidth(theme, 'thick')};
    text-decoration-color: ${({ theme }) => themeColor(theme, 'primary')};
    text-underline-offset: ${({ theme }) => themeSpace(theme, 'xxs')};
  }
`

export const Thumb = styled.span`
  display: block;
  box-sizing: border-box;
  aspect-ratio: 4 / 3;
  overflow: hidden;
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  border-radius: ${({ theme }) => themeRadius(theme, 'sm')};
  img { display: block; width: 100%; height: 100%; object-fit: cover; }
`

// ---- the footer's "near me" band ------------------------------------------------------------------

export const NearMe = styled.section`
  box-sizing: border-box;
  background: ${({ theme }) => inkSurface(theme)};
  color: ${({ theme }) => onInk(theme)};
  ${({ theme }) => inkLine(theme)}
  border-bottom: ${({ theme }) => themeBorderWidth(theme, 'thin')} ${({ theme }) => themeBorderStyle(theme)} ${({ theme }) => withAlpha(onInk(theme), 0.3)};
  padding: calc(${({ theme }) => themeSpace(theme, 'xxxl')} * 1.2) ${({ theme }) => pageGutter(theme)}px;
`

export const NearIn = styled.div`
  box-sizing: border-box;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.3fr);
  gap: ${({ theme }) => themeSpace(theme, 'xxl')};
  align-items: center;
  width: 100%;
  max-width: ${PAGE_WIDTH};
  margin-inline: auto;
  @media ${tablet} { grid-template-columns: minmax(0, 1fr); }
`

export const NearTitle = styled.h2`
  margin: 0;
  ${({ theme }) => capitals(theme)}
  font-size: ${({ theme }) => fluid(theme, 1.2, 6, 2.2)};
  overflow-wrap: anywhere;
  a {
    color: ${({ theme }) => themeColor(theme, 'warning')};
    text-decoration: none;
    &:visited { color: ${({ theme }) => themeColor(theme, 'warning')}; }
  }
`

export const NearLine = styled.p`
  margin: ${({ theme }) => themeSpace(theme, 'sm')} 0 0;
  color: ${({ theme }) => withAlpha(onInk(theme), 0.8)};
`

export const Chips = styled.nav`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
`

export const CityChip = styled.a`
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  min-height: ${({ theme }) => themeSpace(theme, 'xxxl')};
  padding-inline: ${({ theme }) => themeSpace(theme, 'md')};
  color: inherit;
  /* the chip's line keeps its width whatever the theme's Identity says about borders: it is what makes it a chip */
  border: ${({ theme }) => themeBorderWidth(theme, 'thick', { fixed: true })} ${({ theme }) => themeBorderStyle(theme)} ${({ theme }) => withAlpha(onInk(theme), 0.5)};
  border-radius: ${({ theme }) => themeRadius(theme, 'full')};
  text-decoration: none;
  ${({ theme }) => emphasis(theme)}
  &:visited { color: inherit; }
  &:hover { border-color: ${({ theme }) => themeColor(theme, 'warning')}; color: ${({ theme }) => themeColor(theme, 'warning')}; }
`
