import styled from 'styled-components'
import { themeColor, withAlpha, inkSurface, onInk } from '~/utils/themeColors'
import { MOBILE_WEB_MAX_WIDTH } from '~/utils/themeCss'
import { motionCss } from '~/utils/themeMotion'
import { pageGutter, themeBorderStyle, themeBorderWidth, themeRadius, themeSpace, themeText } from '~/utils/themeTokens'
import { HEADER_LAYER } from '~ui/src/components/Header/styles'
import { BAR_HEIGHT } from '../editorial/styles'
import { emphasis, hairline, headline, media } from '../hospitality/styles'
import { PAGE_WIDTH } from '../../contentWidth'

// The "Daypart" home of a franchise : a big round headline for the moment of the day, warm cream bands, a photo on a
// colored plate, round photos for the menu and buttons stacked in a column. Every value is the theme's: color from its tokens
// (cream `surface_alt`, white `background`, ink `text`, brown `inverse_surface`, red `primary`, mustard `warning`, green `success`),
// space from its steps, type from its heading and body styles. The only numbers here are proportions of the layout.

const phone = `(width < ${MOBILE_WEB_MAX_WIDTH}px)`
const tablet = `(width < ${MOBILE_WEB_MAX_WIDTH * 1.5}px)`

// ---- the header ---------------------------------------------------------------------------------

export const Top = styled.header`
  position: sticky;
  top: 0;
  z-index: ${HEADER_LAYER};
  box-sizing: border-box;
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  padding-top: env(safe-area-inset-top);
  padding-inline: ${({ theme }) => pageGutter(theme)}px;
  min-height: ${({ theme }) => BAR_HEIGHT(theme)};
`

// the menu at the start, the logo in the middle, the account and the cart at the end
export const BarIn = styled.div`
  box-sizing: border-box;
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  width: 100%;
  max-width: ${PAGE_WIDTH};
  margin-inline: auto;
  min-height: ${({ theme }) => BAR_HEIGHT(theme)};
`

// the menu button of the builder's navigation is the phone's; here it is the page's menu at every width
export const MenuSlot = styled.div`
  justify-self: start;
  > div { display: block; }
`

export const BarEnd = styled.div`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
`

// ---- the hero ------------------------------------------------------------------------------------

export const Hero = styled.section`
  box-sizing: border-box;
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  padding: ${({ theme }) => themeSpace(theme, 'lg')} ${({ theme }) => pageGutter(theme)}px ${({ theme }) => themeSpace(theme, 'xxl')};
`

export const HeroIn = styled.div`
  box-sizing: border-box;
  width: 100%;
  max-width: ${PAGE_WIDTH};
  margin-inline: auto;
`

// "Good afternoon, Troy" and whether the shop is open; the line keeps its height before the clock is read
export const Greet = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  min-height: ${({ theme }) => themeSpace(theme, 'xxl')};
  margin-bottom: ${({ theme }) => themeSpace(theme, 'lg')};
  ${({ theme }) => themeText(theme, 'body_lg')}
  ${({ theme }) => emphasis(theme)}
`

export const Pill = styled.span`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  padding: ${({ theme }) => themeSpace(theme, 'xs')} ${({ theme }) => themeSpace(theme, 'md')};
  background: ${({ theme }) => themeColor(theme, 'background')};
  border-radius: ${({ theme }) => themeRadius(theme, 'full')};
  ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
`

export const HeroGrid = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
  gap: ${({ theme }) => themeSpace(theme, 'xxxl')};
  align-items: center;
  ${({ $solo }) => $solo && 'grid-template-columns: minmax(0, 1fr);'}
  @media ${tablet} { grid-template-columns: minmax(0, 1fr); gap: ${({ theme }) => themeSpace(theme, 'xxl')}; }
`

export const HeroTitle = styled.h1`
  margin: 0 0 ${({ theme }) => themeSpace(theme, 'lg')};
  ${({ theme }) => headline(theme, 1.3, 8, 2.8)}
  line-height: 1;
  overflow-wrap: anywhere;
  text-wrap: balance;
`

export const HeroLine = styled.p`
  margin: 0 0 ${({ theme }) => themeSpace(theme, 'xl')};
  max-width: 34ch;
  ${({ theme }) => themeText(theme, 'body_lg')}
`

export const Stack = styled.div`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  width: min(${({ theme }) => media(theme, 0.9)}, 100%);
  /* beside each other where there is room (the hero's two columns), stacked in the narrow column of a phone and a tablet */
  @media (min-width: 64rem) {
    display: flex;
    flex-wrap: wrap;
    width: auto;
  }
`

// the photo of the dish on a plate of color, tilted, with its price on a red sticker
export const Plate = styled.div`
  position: relative;
  justify-self: center;
  width: 100%;
  max-width: ${({ theme }) => media(theme, 1.1)};
  aspect-ratio: 1;
`

export const Frame = styled.div`
  position: absolute;
  inset: 0;
  overflow: hidden;
  background: ${({ theme }) => themeColor(theme, 'warning')};
  border-radius: ${({ theme }) => `${themeRadius(theme, 'xl')} ${themeRadius(theme, 'xl')} ${themeRadius(theme, 'xl')} ${themeRadius(theme, 'full')}`};
  box-shadow: ${({ theme }) => themeSpace(theme, 'lg')} ${({ theme }) => themeSpace(theme, 'lg')} 0 ${({ theme }) => themeColor(theme, 'warning')};
  rotate: -3deg;
  img { display: block; width: 100%; height: 100%; object-fit: cover; }
`

export const Sticker = styled.div`
  position: absolute;
  inset-inline-end: calc(${({ theme }) => themeSpace(theme, 'md')} * -1);
  bottom: ${({ theme }) => themeSpace(theme, 'xxl')};
  box-sizing: border-box;
  display: grid;
  place-items: center;
  width: ${({ theme }) => media(theme, 0.3)};
  aspect-ratio: 1;
  background: ${({ theme }) => themeColor(theme, 'primary')};
  color: ${({ theme }) => themeColor(theme, 'on_primary')};
  border: ${({ theme }) => themeBorderWidth(theme, 'thick')} ${({ theme }) => themeBorderStyle(theme)} ${({ theme }) => themeColor(theme, 'surface_alt')};
  border-radius: 50%;
  rotate: 8deg;
  text-align: center;
  ${({ theme }) => headline(theme, 0.55, 2.2, 0.8)}
  line-height: 1;
`

// ---- the app --------------------------------------------------------------------------------------

export const AppPanel = styled.div`
  box-sizing: border-box;
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(0, 0.9fr);
  gap: ${({ theme }) => themeSpace(theme, 'xxl')};
  overflow: hidden;
  background: ${({ theme }) => inkSurface(theme)};
  color: ${({ theme }) => onInk(theme)};
  border-radius: ${({ theme }) => themeRadius(theme, 'xl')};
  padding: ${({ theme }) => themeSpace(theme, 'xxxl')} ${({ theme }) => themeSpace(theme, 'xxxl')} 0;
  h2 { margin: 0; color: ${({ theme }) => themeColor(theme, 'warning')}; ${({ theme }) => headline(theme, 0.9, 4.4, 2.2)} overflow-wrap: anywhere; text-wrap: balance; }
  /* over the band's muted paragraphs */
  && p { margin: ${({ theme }) => themeSpace(theme, 'lg')} 0 ${({ theme }) => themeSpace(theme, 'xl')}; max-width: 34ch; color: inherit; }
  @media ${tablet} {
    grid-template-columns: minmax(0, 1fr);
    padding: ${({ theme }) => themeSpace(theme, 'xxl')} ${({ theme }) => themeSpace(theme, 'xl')};
  }
`

export const Scan = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  margin-bottom: ${({ theme }) => themeSpace(theme, 'xxxl')};
  @media ${tablet} { margin-bottom: 0; }
`

// the QR keeps its own black on white and its quiet zone, which a scanner needs whatever the theme's colors; a phone cannot scan
// itself, so it keeps the button alone there
export const Qr = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  svg { display: block; flex: none; width: ${({ theme }) => media(theme, 0.34)}; height: auto; border-radius: ${({ theme }) => themeRadius(theme, 'md')}; }
  small { max-width: 20ch; ${({ theme }) => emphasis(theme)} }
  @media ${phone} { display: none; }
`

// a phone drawn in CSS that comes up from the panel's foot
export const Phone = styled.div`
  box-sizing: border-box;
  align-self: end;
  justify-self: center;
  width: ${({ theme }) => media(theme, 0.62)};
  aspect-ratio: 5 / 8.4;
  margin-bottom: calc(${({ theme }) => themeSpace(theme, 'xl')} * -1);
  padding: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => themeSpace(theme, 'sm')} 0;
  background: ${({ theme }) => withAlpha(themeColor(theme, 'text'), 0.92)};
  border-radius: ${({ theme }) => `${themeRadius(theme, 'xl')} ${themeRadius(theme, 'xl')} 0 0`};
  box-shadow: 0 0 0 ${({ theme }) => themeSpace(theme, 'xxs')} ${({ theme }) => withAlpha(onInk(theme), 0.35)};
  rotate: 5deg;
  transform-origin: bottom center;
  @media ${tablet} { display: none; }
`

export const Screen = styled.div`
  display: grid;
  align-content: start;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  height: 100%;
  overflow: hidden;
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  border-radius: ${({ theme }) => `${themeRadius(theme, 'lg')} ${themeRadius(theme, 'lg')} 0 0`};
  padding: ${({ theme }) => themeSpace(theme, 'xl')} ${({ theme }) => themeSpace(theme, 'md')} 0;
  img { display: block; width: 100%; aspect-ratio: 16 / 10; object-fit: cover; border-radius: ${({ theme }) => themeRadius(theme, 'md')}; }
`

export const ScreenBar = styled.b`
  color: ${({ theme }) => themeColor(theme, 'primary_text')};
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  ${({ theme }) => headline(theme, 0.4, 1, 0.5)}
`

// a tile of the screen: the first offer in red, the second in mustard
export const Tile = styled.div`
  padding: ${({ theme }) => themeSpace(theme, 'md')};
  background: ${({ theme, $tone }) => themeColor(theme, $tone === 'primary' ? 'primary' : 'warning')};
  color: ${({ theme, $tone }) => themeColor(theme, $tone === 'primary' ? 'on_primary' : 'on_warning')};
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  overflow-wrap: anywhere;
  b { display: block; ${({ theme }) => headline(theme, 0.7, 2, 1)} line-height: 1; }
  small { display: block; margin-top: ${({ theme }) => themeSpace(theme, 'xxs')}; ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })} }
`

export const Lines = styled.div`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  i { display: block; height: ${({ theme }) => themeSpace(theme, 'lg')}; background: ${({ theme }) => themeColor(theme, 'border')}; border-radius: ${({ theme }) => themeRadius(theme, 'md')}; }
`

// ---- the menu's round photos ------------------------------------------------------------------------

export const Cats = styled.ul`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: ${({ theme }) => themeSpace(theme, 'xxl')} ${({ theme }) => themeSpace(theme, 'lg')};
  margin: 0;
  padding: 0;
  list-style: none;
  > li { width: ${({ theme }) => media(theme, 0.38)}; }
  @media ${phone} {
    gap: ${({ theme }) => themeSpace(theme, 'xl')} ${({ theme }) => themeSpace(theme, 'sm')};
    > li { width: calc((100% - 2 * ${({ theme }) => themeSpace(theme, 'sm')}) / 3); }
  }
`

export const Cat = styled.a`
  display: block;
  color: inherit;
  text-align: center;
  text-decoration: none;
  overflow-wrap: anywhere;
  ${({ theme }) => emphasis(theme)}
  &:visited { color: inherit; }
  &:hover [data-circle] { scale: 1.05; rotate: -2deg; }
`

// the photo cut round and ringed in one of the awning's colors; with no photo, the category's first letter
export const Circle = styled.span`
  display: grid;
  place-items: center;
  box-sizing: border-box;
  width: 100%;
  aspect-ratio: 1;
  margin-bottom: ${({ theme }) => themeSpace(theme, 'sm')};
  overflow: hidden;
  background: ${({ theme }) => themeColor(theme, 'background')};
  color: ${({ theme, $ring }) => themeColor(theme, $ring === 'primary' ? 'primary_text' : 'text')};
  border: ${({ theme }) => themeSpace(theme, 'xs')} ${({ theme }) => themeBorderStyle(theme)} ${({ theme, $ring }) => themeColor(theme, $ring)};
  border-radius: 50%;
  ${({ theme }) => headline(theme, 1, 4, 1.6)}
  ${({ theme }) => motionCss(theme, 'button', ['scale', 'rotate'])}
  img { display: block; width: 100%; height: 100%; object-fit: cover; }
`

// ---- pick your shop ---------------------------------------------------------------------------------

// the white sheet that rises over the cream page
export const Sheet = styled.section`
  box-sizing: border-box;
  background: ${({ theme }) => themeColor(theme, 'background')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  border-radius: ${({ theme }) => `${themeRadius(theme, 'xl')} ${themeRadius(theme, 'xl')} 0 0`};
  padding: ${({ theme }) => themeSpace(theme, 'xxl')} ${({ theme }) => pageGutter(theme)}px calc(${({ theme }) => themeSpace(theme, 'xxxl')} * 1.7);
  ${({ theme }) => themeText(theme, 'body_lg')}
  @media ${phone} { padding-bottom: ${({ theme }) => themeSpace(theme, 'xxxl')}; }
`

export const Grab = styled.div`
  width: ${({ theme }) => themeSpace(theme, 'xxxl')};
  height: ${({ theme }) => themeSpace(theme, 'xs')};
  margin: 0 auto ${({ theme }) => themeSpace(theme, 'xxl')};
  background: ${({ theme }) => themeColor(theme, 'border')};
  border-radius: ${({ theme }) => themeRadius(theme, 'full')};
  /* the handle of a bottom sheet is for the phone: a tablet and a desktop have a band */
  @media not ${phone} { display: none; }
`

export const SheetIn = styled.div`
  box-sizing: border-box;
  display: grid;
  grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr);
  gap: ${({ theme }) => themeSpace(theme, 'xxxl')};
  align-items: start;
  width: 100%;
  max-width: ${PAGE_WIDTH};
  margin-inline: auto;
  h2 { margin: 0 0 ${({ theme }) => themeSpace(theme, 'md')}; ${({ theme }) => headline(theme, 0.8, 3.8, 1.3)} overflow-wrap: anywhere; text-wrap: balance; }
  p { margin: 0 0 ${({ theme }) => themeSpace(theme, 'xl')}; color: ${({ theme }) => themeColor(theme, 'text_muted')}; }
  @media ${tablet} { grid-template-columns: minmax(0, 1fr); gap: ${({ theme }) => themeSpace(theme, 'xl')}; }
`

export const Search = styled.form`
  display: flex;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  margin-bottom: ${({ theme }) => themeSpace(theme, 'md')};
  > :first-child { flex: 1; min-width: 0; }
  @media ${phone} { flex-direction: column; }
`

export const Near = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;
`

export const Shop = styled.li`
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: ${({ theme }) => themeSpace(theme, 'xxs')} ${({ theme }) => themeSpace(theme, 'lg')};
  align-items: center;
  padding: ${({ theme }) => themeSpace(theme, 'lg')} 0;
  border-top: ${({ theme }) => hairline(theme)};
  &:first-child { border-top: 0; }
  h3 { margin: 0; overflow-wrap: anywhere; ${({ theme }) => themeText(theme, 'label', { props: ['family', 'size', 'line', 'weight'] })} }
  address { font-style: normal; overflow-wrap: anywhere; color: ${({ theme }) => themeColor(theme, 'text_muted')}; ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })} }
  > :last-child { grid-column: 3; grid-row: 1 / 4; }
  @media ${phone} {
    grid-template-columns: auto minmax(0, 1fr);
    > :last-child { grid-column: 2; grid-row: auto; justify-self: start; margin-top: ${({ theme }) => themeSpace(theme, 'sm')}; }
  }
`

// the map pin, in red for the closest
export const Pin = styled.span`
  display: grid;
  place-items: center;
  grid-row: 1 / 4;
  width: ${({ theme }) => themeSpace(theme, 'xxxl')};
  aspect-ratio: 1;
  background: ${({ theme, $first }) => themeColor(theme, $first ? 'primary' : 'surface_alt')};
  color: ${({ theme, $first }) => themeColor(theme, $first ? 'on_primary' : 'primary_text')};
  border-radius: 50%;
`

export const State = styled.span`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
  ${({ theme }) => emphasis(theme)}
`

export const SeeAll = styled.div`
  margin-top: ${({ theme }) => themeSpace(theme, 'md')};
`
