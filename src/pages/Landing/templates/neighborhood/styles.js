import styled, { css } from 'styled-components'
import { inkLine, inkSurface, onInk, themeColor, withAlpha } from '~/utils/themeColors'
import { MOBILE_WEB_MAX_WIDTH } from '~/utils/themeCss'
import { motionCss } from '~/utils/themeMotion'
import { pageGutter, themeBorderStyle, themeBorderWidth, themeRadius, themeSpace, themeText } from '~/utils/themeTokens'
import { HEADER_LAYER } from '~ui/src/components/Header/styles'
import { BAR_HEIGHT } from '../editorial/styles'
import { emphasis, headline, media } from '../hospitality/styles'
import { PAGE_WIDTH } from '../../contentWidth'
import { touchTarget } from '../shared/touchStyles'

// The "Neighborhood" home of a franchise : a cozy corner shop. Warm cream bands, the heading font with character over
// the body font, cards edged in ink and, as the sign of the shop's awning, a stripe of the theme's red, mustard and green. Every
// value is the theme's: color from its tokens (cream `surface_alt`, paper `background`, ink `text`, carbon `inverse_surface`, red
// `primary`, mustard `warning`, green `success`), space from its steps, type from its heading and body styles. The only numbers
// here are proportions of the layout.

const phone = `(width < ${MOBILE_WEB_MAX_WIDTH}px)`
const tablet = `(width < ${MOBILE_WEB_MAX_WIDTH * 1.5}px)`
const ink = (theme, width = 'thick') => css`${themeBorderWidth(theme, width)} ${themeBorderStyle(theme)} ${themeColor(theme, 'text')}`

// ---- the awning's stripe ------------------------------------------------------------------------

export const Stripe = styled.div`
  height: ${({ theme }) => themeSpace(theme, 'sm')};
  background: repeating-linear-gradient(90deg, ${({ theme }) => themeColor(theme, 'primary')} 0 33.33%, ${({ theme }) => themeColor(theme, 'warning')} 33.33% 66.66%, ${({ theme }) => themeColor(theme, 'success')} 66.66% 100%);
`

// ---- the bar over the header and the header -------------------------------------------------------------

export const Util = styled.div`
  box-sizing: border-box;
  background: ${({ theme }) => inkSurface(theme)};
  color: ${({ theme }) => onInk(theme)};
  padding-inline: ${({ theme }) => pageGutter(theme)}px;
  ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
  /* a phone has no room for the shop's line: with no link either there is no bar */
  @media ${phone} { ${({ $links }) => !$links && 'display: none;'} }
`

export const UtilIn = styled.div`
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  width: 100%;
  max-width: ${PAGE_WIDTH};
  min-height: ${({ theme }) => themeSpace(theme, 'xxl')};
  margin-inline: auto;
  @media ${phone} { justify-content: center; }
`

export const Where = styled.span`
  min-width: 0;
  overflow-wrap: anywhere;
  ${({ theme }) => emphasis(theme)}
  @media ${phone} { display: none; }
`

export const UtilNav = styled.nav`
  display: flex;
  gap: ${({ theme }) => themeSpace(theme, 'xl')};
  margin-inline-start: auto;
  @media ${phone} { margin-inline: 0; }
`

export const UtilLink = styled.a`
  padding-block: ${({ theme }) => themeSpace(theme, 'xs')};
  color: inherit;
  text-decoration: none;
  ${({ theme }) => emphasis(theme)}
  &:visited { color: inherit; }
  &:hover { text-decoration: underline; }
`

export const Top = styled.header`
  position: sticky;
  top: 0;
  z-index: ${HEADER_LAYER};
  box-sizing: border-box;
  display: flex;
  align-items: center;
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  border-bottom: ${({ theme }) => themeBorderWidth(theme, 'thin')} ${({ theme }) => themeBorderStyle(theme)} ${({ theme }) => themeColor(theme, 'border')};
  padding-top: env(safe-area-inset-top);
  padding-inline: ${({ theme }) => pageGutter(theme)}px;
  min-height: ${({ theme }) => BAR_HEIGHT(theme)};
`

export const BarIn = styled.div`
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'xxl')};
  width: 100%;
  max-width: ${PAGE_WIDTH};
  margin-inline: auto;
  min-height: ${({ theme }) => BAR_HEIGHT(theme)};
  @media ${phone} {
    gap: ${({ theme }) => themeSpace(theme, 'sm')};
    justify-content: space-between;
  }
`

export const Nav = styled.nav`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'xxl')};
  margin-inline-end: auto;
  @media ${tablet} { display: none; }
`

// a link of the header: the mustard of the awning under it when the pointer is on it
export const NavLink = styled.a`
  padding-block: ${({ theme }) => themeSpace(theme, 'xs')};
  color: inherit;
  text-decoration: none;
  border-bottom: ${({ theme }) => themeSpace(theme, 'xxs')} ${({ theme }) => themeBorderStyle(theme)} transparent;
  ${({ theme }) => emphasis(theme)}
  &:visited { color: inherit; }
  &:hover { border-bottom-color: ${({ theme }) => themeColor(theme, 'warning')}; }
`

// ---- the hero -----------------------------------------------------------------------------------

export const Hero = styled.section`
  box-sizing: border-box;
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  padding: ${({ theme }) => themeSpace(theme, 'lg')} ${({ theme }) => pageGutter(theme)}px 0;
`

// the photo, inset from the page's edges with rounded corners; the shade under the words
export const HeroCard = styled.div`
  position: relative;
  box-sizing: border-box;
  display: flex;
  align-items: flex-end;
  width: 100%;
  max-width: ${PAGE_WIDTH};
  min-height: ${({ theme }) => `min(66vh, ${media(theme, 2.2)})`};
  min-height: ${({ theme }) => `min(66svh, ${media(theme, 2.2)})`};
  margin-inline: auto;
  overflow: hidden;
  background: ${({ theme }) => inkSurface(theme)};
  color: ${({ theme }) => onInk(theme)};
  border-radius: ${({ theme }) => themeRadius(theme, 'xl')};
  &::after {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(0deg, ${({ theme }) => withAlpha(inkSurface(theme), 0.88)} 0%, ${({ theme }) => withAlpha(inkSurface(theme), 0.5)} 42%, transparent 72%);
  }
  @media ${phone} { min-height: ${({ theme }) => media(theme, 1.8)}; }
`

export const HeroPhoto = styled.img`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
`

export const HeroIn = styled.div`
  position: relative;
  z-index: 1;
  box-sizing: border-box;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'xxl')};
  width: 100%;
  padding: ${({ theme }) => themeSpace(theme, 'xxl')};
  @media ${tablet} { flex-direction: column; align-items: stretch; }
  @media ${phone} { padding: ${({ theme }) => themeSpace(theme, 'xl')}; }
`

export const HeroTitle = styled.h1`
  margin: 0;
  max-width: 14ch;
  ${({ theme }) => headline(theme, 1, 5.4, 1.9)}
  overflow-wrap: anywhere;
  text-wrap: balance;
`

export const HeroLine = styled.p`
  margin: ${({ theme }) => themeSpace(theme, 'md')} 0 0;
  max-width: 34ch;
  ${({ theme }) => themeText(theme, 'body_lg')}
`

export const HeroCta = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  min-width: ${({ theme }) => media(theme, 0.7)};
  > * { text-align: center; }
  @media ${tablet} { flex-direction: row; min-width: 0; > * { flex: 1; } }
  @media ${phone} { flex-direction: column; }
`

// a button over a dark or red ground (the hero's photo, the red and carbon bands): the page's paper with ink on it, or, as an outline,
// the ground's own text color (`$edge`, a color token). The design system's buttons draw the inverse as the ground itself, which here
// would vanish into it.
// the outline's color: the ink's text (`onInk`) unless another token is asked for
const edge = (theme, key = 'on_inverse') => (key === 'on_inverse' ? onInk(theme) : themeColor(theme, key))

export const Cta = styled.a`
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: ${({ theme }) => themeSpace(theme, 'xxxl')};
  padding-inline: ${({ theme }) => themeSpace(theme, 'xl')};
  color: ${({ theme, $outline, $edge = 'on_inverse' }) => ($outline ? edge(theme, $edge) : themeColor(theme, 'text'))};
  background: ${({ theme, $outline }) => ($outline ? 'transparent' : themeColor(theme, 'background'))};
  border: ${({ theme }) => themeBorderWidth(theme, 'thick')} ${({ theme }) => themeBorderStyle(theme)} ${({ theme, $outline, $edge = 'on_inverse' }) => ($outline ? edge(theme, $edge) : themeColor(theme, 'background'))};
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  text-align: center;
  text-decoration: none;
  ${({ theme }) => themeText(theme, 'label', { props: ['family', 'size', 'line', 'weight'] })}
  &:visited { color: ${({ theme, $outline, $edge = 'on_inverse' }) => ($outline ? edge(theme, $edge) : themeColor(theme, 'text'))}; }
  &:hover { background: ${({ theme, $outline, $edge = 'on_inverse' }) => ($outline ? withAlpha(edge(theme, $edge), 0.18) : themeColor(theme, 'surface_alt'))}; }
`

// ---- the bands ---------------------------------------------------------------------------------

const TONES = (theme) => ({
  cream: { background: themeColor(theme, 'surface_alt'), color: themeColor(theme, 'text'), muted: themeColor(theme, 'text_muted') },
  paper: { background: themeColor(theme, 'background'), color: themeColor(theme, 'text'), muted: themeColor(theme, 'text_muted') },
  red: { background: themeColor(theme, 'primary'), color: themeColor(theme, 'on_primary'), muted: themeColor(theme, 'on_primary') },
  ink: { background: inkSurface(theme), color: onInk(theme), muted: withAlpha(onInk(theme), 0.82) }
})

export const Band = styled.section`
  position: relative;
  box-sizing: border-box;
  ${({ theme, $tone }) => $tone === 'ink' && inkLine(theme)}
  background: ${({ theme, $tone = 'cream' }) => TONES(theme)[$tone].background};
  color: ${({ theme, $tone = 'cream' }) => TONES(theme)[$tone].color};
  ${({ theme }) => themeText(theme, 'body_lg')}
  padding: calc(${({ theme }) => themeSpace(theme, 'xxxl')} * 1.7) ${({ theme }) => pageGutter(theme)}px;
  @media ${phone} { padding-block: ${({ theme }) => themeSpace(theme, 'xxxl')}; }
  p { color: ${({ theme, $tone = 'cream' }) => TONES(theme)[$tone].muted}; }
  ${({ $tone, theme }) => ($tone === 'paper' && css`border-block: ${ink(theme)};`)}
`

// the awning's stripe along the top edge of a band
export const StripeTop = styled(Stripe)`
  position: absolute;
  inset: 0 0 auto;
`

export const Wrap = styled.div`
  box-sizing: border-box;
  width: 100%;
  max-width: ${PAGE_WIDTH};
  margin-inline: auto;
`

export const Head = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  margin-bottom: ${({ theme }) => themeSpace(theme, 'xl')};
`

export const Title = styled.h2`
  margin: 0;
  ${({ theme }) => headline(theme, 0.8, 3.8, 1.3)}
  overflow-wrap: anywhere;
  text-wrap: balance;
`

export const Count = styled.span`
  ${({ theme }) => emphasis(theme)}
  ${({ $dim, theme }) => $dim && css`margin-inline-start: ${themeSpace(theme, 'xs')}; font-weight: normal;`}
`

// previous and next, at the end of the heading; a phone swipes
export const Arrows = styled.div`
  display: flex;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  @media ${phone} { display: none; }
`

// ---- the rows that scroll: trending and featured -------------------------------------------------------

export const Track = styled.ul`
  box-sizing: border-box;
  display: flex;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  margin: 0;
  padding: ${({ theme }) => themeSpace(theme, 'xxs')} ${({ theme }) => themeSpace(theme, 'xxs')} ${({ theme }) => themeSpace(theme, 'lg')};
  list-style: none;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  scroll-padding-inline: ${({ theme }) => themeSpace(theme, 'xxs')};
  scrollbar-width: thin;
  scrollbar-color: ${({ theme }) => themeColor(theme, 'text')} transparent;
  outline-offset: ${({ theme }) => themeSpace(theme, 'xxs')};
  > li { flex: none; scroll-snap-align: start; }
  /* a grid on a tablet and a desktop (the cards wrap under one another), a row that scrolls only on a phone: two rows of the same kind one after the other were one design */
  ${({ $grid }) => $grid && css`
    @media not ${phone} {
      flex-wrap: wrap;
      overflow: visible;
      > li { flex: 1 1 ${({ theme }) => media(theme, 1)}; width: auto; }
    }
  `}
`

export const Dish = styled.li`
  width: min(78vw, ${({ theme }) => media(theme, 0.9)});
  a {
    display: flex;
    flex-direction: column;
    gap: ${({ theme }) => themeSpace(theme, 'md')};
    color: inherit;
    text-decoration: none;
    &:visited { color: inherit; }
  }
  h3 { margin: 0; ${({ theme }) => themeText(theme, 'label', { props: ['family', 'size', 'line', 'weight'] })} }
  small { display: block; margin-top: ${({ theme }) => themeSpace(theme, 'xxs')}; color: ${({ theme }) => themeColor(theme, 'text_muted')}; ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })} }
  &:hover img { transform: scale(1.06); }
`

// the dish's photo in a rounded square edged in ink
export const DishPhoto = styled.span`
  display: block;
  aspect-ratio: 1;
  overflow: hidden;
  background: ${({ theme }) => themeColor(theme, 'background')};
  border: ${({ theme }) => ink(theme)};
  border-radius: ${({ theme }) => themeRadius(theme, 'xl')};
  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    @media (prefers-reduced-motion: no-preference) {
      ${({ theme }) => motionCss(theme, 'button', ['transform'])}
    }
  }
`

// the story cards: a photo over a heading, the menu's own line and the way into the menu; every second one in mustard
export const Card = styled.li`
  display: flex;
  flex-direction: column;
  width: min(82vw, ${({ theme }) => media(theme, 1.3)});
  overflow: hidden;
  background: ${({ theme, $mustard }) => themeColor(theme, $mustard ? 'warning' : 'background')};
  color: ${({ theme, $mustard }) => themeColor(theme, $mustard ? 'on_warning' : 'text')};
  border: ${({ theme }) => ink(theme)};
  border-radius: ${({ theme }) => themeRadius(theme, 'xl')};
  p { color: inherit; }
`

export const CardPhoto = styled.div`
  aspect-ratio: 16 / 10;
  overflow: hidden;
  background: ${({ theme }) => themeColor(theme, 'border')};
  img { display: block; width: 100%; height: 100%; object-fit: cover; }
`

export const CardBody = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: flex-start;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  padding: ${({ theme }) => themeSpace(theme, 'xl')};
  h3 { margin: 0; ${({ theme }) => headline(theme, 0.6, 2, 0.8)} overflow-wrap: anywhere; }
  p {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 4;
    margin: 0;
    overflow: hidden;
  }
  a {
    margin-top: auto;
    ${touchTarget}
    color: inherit;
    text-decoration: none;
    border-bottom: ${({ theme }) => themeSpace(theme, 'xxs')} ${({ theme }) => themeBorderStyle(theme)} ${({ theme, $mustard }) => themeColor(theme, $mustard ? 'on_warning' : 'warning')};
    ${({ theme }) => emphasis(theme)}
    &:visited { color: inherit; }
  }
`

// ---- the perks -------------------------------------------------------------------------------------

export const PerksIn = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
  gap: ${({ theme }) => themeSpace(theme, 'xxxl')};
  align-items: center;
  h2 { margin: 0; ${({ theme }) => headline(theme, 0.85, 3.6, 1.3)} overflow-wrap: anywhere; }
  p { margin: ${({ theme }) => themeSpace(theme, 'lg')} 0 0; max-width: 36ch; }
  @media ${tablet} { grid-template-columns: minmax(0, 1fr); gap: ${({ theme }) => themeSpace(theme, 'xl')}; }
`

export const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  margin-top: ${({ theme }) => themeSpace(theme, 'xl')};
`

// the brand's picture of its perks, or a ticket drawn with the brand's name, tilted on the red
export const Ticket = styled.div`
  position: relative;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  aspect-ratio: 8 / 5;
  padding: ${({ theme }) => themeSpace(theme, 'xl')};
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  border-radius: ${({ theme }) => themeRadius(theme, 'xl')};
  box-shadow: 0 ${({ theme }) => themeSpace(theme, 'sm')} 0 ${({ theme }) => withAlpha(themeColor(theme, 'text'), 0.25)};
  rotate: -2deg;
  overflow-wrap: anywhere;
  ${({ theme }) => headline(theme, 0.9, 3.4, 1.3)}
  /* the punched holes at the sides, as in a ticket */
  &::before, &::after {
    content: '';
    position: absolute;
    top: 50%;
    width: ${({ theme }) => themeSpace(theme, 'xl')};
    aspect-ratio: 1;
    border-radius: 50%;
    background: ${({ theme }) => themeColor(theme, 'primary')};
    translate: 0 -50%;
  }
  &::before { inset-inline-start: calc(${({ theme }) => themeSpace(theme, 'xl')} / -2); }
  &::after { inset-inline-end: calc(${({ theme }) => themeSpace(theme, 'xl')} / -2); }
  ${Stripe} { border-radius: ${({ theme }) => themeRadius(theme, 'full')}; }
`

export const PerksPhoto = styled.div`
  overflow: hidden;
  aspect-ratio: 4 / 3;
  rotate: -2deg;
  border-radius: ${({ theme }) => themeRadius(theme, 'xl')};
  img { display: block; width: 100%; height: 100%; object-fit: cover; }
`

// ---- the catering -----------------------------------------------------------------------------------

export const CateringIn = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
  gap: ${({ theme }) => themeSpace(theme, 'xxxl')};
  align-items: center;
  h2 { margin: 0; ${({ theme }) => headline(theme, 0.8, 3.2, 1.2)} overflow-wrap: anywhere; }
  p { margin: ${({ theme }) => themeSpace(theme, 'lg')} 0 ${({ theme }) => themeSpace(theme, 'xl')}; max-width: 36ch; }
  @media ${tablet} { grid-template-columns: minmax(0, 1fr); gap: ${({ theme }) => themeSpace(theme, 'xl')}; }
`

export const Trays = styled.ul`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  margin: 0;
  padding: 0;
  list-style: none;
  /* three trays are one across the top and two under it, not two and a lone one */
  > li:first-child:nth-last-child(3) { grid-column: 1 / -1; }
  /* on a phone too: two across (a photo each) rather than three tall photos one under another */
  @media ${phone} { gap: ${({ theme }) => themeSpace(theme, 'md')}; }
`

// a tray with its photo, name and price; a pack with no photo is the mustard card across the row
export const Tray = styled.li`
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: ${({ theme, $plain }) => themeColor(theme, $plain ? 'warning' : 'surface_alt')};
  color: ${({ theme, $plain }) => themeColor(theme, $plain ? 'on_warning' : 'text')};
  border-radius: ${({ theme }) => themeRadius(theme, 'lg')};
  ${({ $plain, theme }) => $plain && css`
    grid-column: 1 / -1;
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    gap: ${themeSpace(theme, 'lg')};
    padding: ${themeSpace(theme, 'lg')} ${themeSpace(theme, 'xl')};
    @media ${phone} { flex-direction: column; align-items: flex-start; }
  `}
  img { display: block; width: 100%; aspect-ratio: 16 / 10; object-fit: cover; }
  h3 { margin: 0; ${({ theme }) => themeText(theme, 'label', { props: ['family', 'size', 'line', 'weight'] })} }
  span { display: block; ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })} }
  b { display: block; flex: none; white-space: nowrap; margin-top: ${({ theme, $plain }) => ($plain ? 0 : themeSpace(theme, 'xxs'))}; color: ${({ theme, $plain }) => themeColor(theme, $plain ? 'on_warning' : 'primary_text')}; ${({ theme }) => headline(theme, 0.6, 2, 0.8)} }
`

export const TrayText = styled.div`
  padding: ${({ theme, $plain }) => ($plain ? 0 : `${themeSpace(theme, 'md')} ${themeSpace(theme, 'lg')} ${themeSpace(theme, 'lg')}`)};
`

// ---- the app --------------------------------------------------------------------------------------------

export const AppIn = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: ${({ theme }) => themeSpace(theme, 'xxxl')};
  align-items: center;
  h2 { margin: 0; ${({ theme }) => headline(theme, 0.8, 3.2, 1.2)} overflow-wrap: anywhere; }
  p { margin: ${({ theme }) => themeSpace(theme, 'md')} 0 ${({ theme }) => themeSpace(theme, 'xl')}; max-width: 34ch; }
  @media ${tablet} { grid-template-columns: minmax(0, 1fr); gap: ${({ theme }) => themeSpace(theme, 'xl')}; }
`

export const Stores = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
`

// a phone drawn in ink with a mustard edge under it: the dish's photo and the awning's stripe on its screen
export const Phone = styled.div`
  justify-self: center;
  box-sizing: border-box;
  width: ${({ theme }) => media(theme, 0.75)};
  aspect-ratio: 8 / 15;
  padding: ${({ theme }) => themeSpace(theme, 'sm')};
  background: ${({ theme }) => inkSurface(theme)};
  border-radius: ${({ theme }) => themeRadius(theme, 'xl')};
  box-shadow: 0 ${({ theme }) => themeSpace(theme, 'md')} 0 ${({ theme }) => themeColor(theme, 'warning')};
  rotate: 3deg;
  @media ${tablet} { display: none; }
`

export const Screen = styled.div`
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  border-radius: ${({ theme }) => themeRadius(theme, 'lg')};
  img { display: block; width: 100%; height: 40%; object-fit: cover; }
`

export const Lines = styled.div`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  padding: ${({ theme }) => themeSpace(theme, 'md')};
  i { display: block; height: ${({ theme }) => themeSpace(theme, 'xs')}; background: ${({ theme }) => themeColor(theme, 'border')}; border-radius: ${({ theme }) => themeRadius(theme, 'full')}; }
  i:nth-child(2) { width: 70%; }
  i:nth-child(3) { width: 40%; height: ${({ theme }) => themeSpace(theme, 'md')}; background: ${({ theme }) => themeColor(theme, 'primary')}; }
`

// ---- find your shop -----------------------------------------------------------------------------------

export const Chips = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
`

export const Shops = styled.ul`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, ${({ theme }) => media(theme, 0.85)}), 1fr));
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  margin: ${({ theme }) => themeSpace(theme, 'xl')} 0 0;
  padding: 0;
  list-style: none;
`

export const Shop = styled.li`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'xxs')};
  padding: ${({ theme }) => themeSpace(theme, 'lg')} ${({ theme }) => themeSpace(theme, 'xl')};
  background: ${({ theme }) => themeColor(theme, 'background')};
  border: ${({ theme }) => ink(theme)};
  border-radius: ${({ theme }) => themeRadius(theme, 'lg')};
  h3 { margin: 0; ${({ theme }) => themeText(theme, 'label', { props: ['family', 'size', 'line', 'weight'] })} overflow-wrap: anywhere; }
  span { color: ${({ theme }) => themeColor(theme, 'text_muted')}; overflow-wrap: anywhere; }
  a {
    align-self: flex-start;
    margin-top: ${({ theme }) => themeSpace(theme, 'sm')};
    color: inherit;
    text-decoration: none;
    ${touchTarget}
    border-bottom: ${({ theme }) => themeSpace(theme, 'xxs')} ${({ theme }) => themeBorderStyle(theme)} ${({ theme }) => themeColor(theme, 'warning')};
    ${({ theme }) => emphasis(theme)}
    &:visited { color: inherit; }
  }
`

export const All = styled.p`
  margin: ${({ theme }) => themeSpace(theme, 'xl')} 0 0;
  ${({ theme }) => emphasis(theme)}
  a {
    color: inherit;
    text-decoration: none;
    border-bottom: ${({ theme }) => themeSpace(theme, 'xxs')} ${({ theme }) => themeBorderStyle(theme)} ${({ theme }) => themeColor(theme, 'primary')};
    &:visited { color: inherit; }
  }
`
