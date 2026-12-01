import styled from 'styled-components'
import { inkLine, inkSurface, onInk, themeColor, withAlpha } from '~/utils/themeColors'
import { MOBILE_WEB_MAX_WIDTH } from '~/utils/themeCss'
import { motionCss } from '~/utils/themeMotion'
import { pageGutter, themeBorderWidth, themeRadius, themeSpace, themeText } from '~/utils/themeTokens'
import { HEADER_LAYER } from '~ui/src/components/Header/styles'
import { CONTENT_WIDTH, PAGE_WIDTH } from '../../contentWidth'
import { BAR_HEIGHT } from '../editorial/styles'
import { emphasis, hairline, headline, media } from '../hospitality/styles'
import { touchTarget } from '../shared/touchStyles'

// The "Mosaic" home of a franchise : fresh and clean, a photo across the page, big square photos of the menu, white
// bands with the cream, mustard and red of the brand's own palette. Every value is the theme's: color from its tokens (paper
// `background`, cream `surface_alt`, carbon `inverse_surface`, mustard `warning`, red `primary`, green `success`), space from its
// steps, type from its heading and body styles. The only numbers here are proportions of the layout.

const phone = `(width < ${MOBILE_WEB_MAX_WIDTH}px)`
const tablet = `(width < ${MOBILE_WEB_MAX_WIDTH * 1.5}px)`

// ---- the header ---------------------------------------------------------------------------

export const Top = styled.header`
  position: sticky;
  top: 0;
  z-index: ${HEADER_LAYER};
  box-sizing: border-box;
  display: flex;
  align-items: center;
  background: ${({ theme }) => themeColor(theme, 'background')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  padding-top: env(safe-area-inset-top);
  padding-inline: ${({ theme }) => pageGutter(theme)}px;
  min-height: ${({ theme }) => BAR_HEIGHT(theme)};
`

export const BarIn = styled.div`
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'xl')};
  width: 100%;
  max-width: ${PAGE_WIDTH};
  margin-inline: auto;
  min-height: ${({ theme }) => BAR_HEIGHT(theme)};
  @media ${phone} {
    gap: ${({ theme }) => themeSpace(theme, 'sm')};
    justify-content: space-between;
  }
`

// the links sit in a pill of the cream surface; a tablet's width and below has the sheet instead
export const Nav = styled.nav`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'xxs')};
  margin-inline-start: auto;
  padding: ${({ theme }) => themeSpace(theme, 'xs')};
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  border-radius: ${({ theme }) => themeRadius(theme, 'full')};
  @media ${tablet} { display: none; }
`

export const NavLink = styled.a`
  padding: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => themeSpace(theme, 'lg')};
  color: inherit;
  text-decoration: none;
  border-radius: ${({ theme }) => themeRadius(theme, 'full')};
  ${({ theme }) => emphasis(theme)}
  &:visited { color: inherit; }
  &:hover { background: ${({ theme }) => themeColor(theme, 'background')}; }
`

// ---- the hero -----------------------------------------------------------------------------

export const Hero = styled.section`
  position: relative;
  box-sizing: border-box;
  display: flex;
  align-items: flex-end;
  /* tall enough for the panel and a photo that shows, not a screen of empty canvas around a card */
  min-height: ${({ theme }) => `min(68vh, ${media(theme, 2)})`};
  min-height: ${({ theme }) => `min(68svh, ${media(theme, 2)})`};
  overflow: hidden;
  padding: ${({ theme }) => themeSpace(theme, 'xxxl')} ${({ theme }) => pageGutter(theme)}px calc(${({ theme }) => themeSpace(theme, 'xxxl')} * 1.5);
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  @media ${phone} {
    min-height: ${({ theme }) => media(theme, 1.7)};
    padding-bottom: calc(${({ theme }) => themeSpace(theme, 'xxxl')} * 2);
  }
`

export const Slide = styled.img`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: ${({ $on }) => ($on ? 1 : 0)};
  @media (prefers-reduced-motion: no-preference) {
    ${({ theme }) => motionCss(theme, 'button', ['opacity'])}
  }
`

export const HeroIn = styled.div`
  position: relative;
  box-sizing: border-box;
  width: 100%;
  max-width: ${PAGE_WIDTH};
  margin-inline: auto;
`

// the mustard panel with the headline and the way in
export const Panel = styled.div`
  box-sizing: border-box;
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  width: min(calc(${CONTENT_WIDTH} * 0.62), 100%);
  padding: ${({ theme }) => themeSpace(theme, 'xxl')};
  background: ${({ theme }) => themeColor(theme, 'warning')};
  color: ${({ theme }) => themeColor(theme, 'on_warning')};
  border-radius: ${({ theme }) => themeRadius(theme, 'xl')};
  @media ${phone} { padding: ${({ theme }) => themeSpace(theme, 'xl')}; }
`

export const PanelTitle = styled.h1`
  margin: 0;
  ${({ theme }) => headline(theme, 0.9, 4.6, 1.5)}
  overflow-wrap: anywhere;
`

export const PanelLine = styled.p`
  margin: 0;
  max-width: 36ch;
  ${({ theme }) => themeText(theme, 'body_lg')}
`

export const PanelActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'lg')} ${({ theme }) => themeSpace(theme, 'xl')};
`

// "Find a location": an underlined link of the panel's own color
export const PanelLink = styled.a`
  color: inherit;
  text-decoration: underline;
  text-decoration-thickness: ${({ theme }) => themeBorderWidth(theme, 'thick')};
  text-underline-offset: ${({ theme }) => themeSpace(theme, 'xs')};
  ${({ theme }) => emphasis(theme)}
  &:visited { color: inherit; }
  ${touchTarget}
`

// the slide indicator: one bar for each photo, in a white pill at the end of the hero
export const Pips = styled.div`
  position: absolute;
  inset-inline-end: max(${({ theme }) => pageGutter(theme)}px, calc((100% - ${PAGE_WIDTH}) / 2));
  bottom: ${({ theme }) => themeSpace(theme, 'xl')};
  display: flex;
  align-items: center;
  padding-inline: ${({ theme }) => themeSpace(theme, 'sm')};
  background: ${({ theme }) => themeColor(theme, 'background')};
  border-radius: ${({ theme }) => themeRadius(theme, 'full')};
  @media ${phone} {
    inset-inline: 0;
    width: fit-content;
    margin-inline: auto;
    bottom: ${({ theme }) => themeSpace(theme, 'md')};
  }
`

export const Pip = styled.span`
  display: block;
  width: ${({ theme }) => themeSpace(theme, 'xxl')};
  height: ${({ theme }) => themeSpace(theme, 'xs')};
  border-radius: ${({ theme }) => themeRadius(theme, 'full')};
  background: ${({ theme, $on }) => themeColor(theme, $on ? 'primary' : 'border_strong')};
`

// ---- the bands ----------------------------------------------------------------------------

const TONES = (theme) => ({
  paper: { background: themeColor(theme, 'background'), color: themeColor(theme, 'text'), muted: themeColor(theme, 'text_muted') },
  cream: { background: themeColor(theme, 'surface_alt'), color: themeColor(theme, 'text'), muted: themeColor(theme, 'text_muted') },
  ink: { background: inkSurface(theme), color: onInk(theme), muted: withAlpha(onInk(theme), 0.78) }
})

export const Band = styled.section.attrs(({ $tone = 'paper' }) => ({ 'data-band-tone': $tone }))`
  box-sizing: border-box;
  ${({ theme, $tone }) => $tone === 'ink' && inkLine(theme)}
  background: ${({ theme, $tone = 'paper' }) => TONES(theme)[$tone].background};
  color: ${({ theme, $tone = 'paper' }) => TONES(theme)[$tone].color};
  ${({ theme }) => themeText(theme, 'body_lg')}
  padding: calc(${({ theme }) => themeSpace(theme, 'xxxl')} * 2) ${({ theme }) => pageGutter(theme)}px;
  @media ${phone} { padding-block: ${({ theme }) => themeSpace(theme, 'xxxl')}; }
  /* two bands of the same tone are one stretch of page: the space between them is one band's, not two */
  ${['paper', 'cream', 'ink'].map((tone) => `&[data-band-tone='${tone}'] + &[data-band-tone='${tone}'] { padding-top: 0; }`).join('\n  ')}
  p { color: ${({ theme, $tone = 'paper' }) => TONES(theme)[$tone].muted}; }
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
  margin-bottom: ${({ theme }) => themeSpace(theme, 'xxl')};
`

// a link of the headings' own weight, underlined
export const TextLink = styled.a`
  color: inherit;
  text-decoration: underline;
  text-decoration-thickness: ${({ theme }) => themeBorderWidth(theme, 'thick')};
  text-underline-offset: ${({ theme }) => themeSpace(theme, 'xs')};
  ${({ theme }) => emphasis(theme)}
  &:visited { color: inherit; }
  ${touchTarget}
`

// ---- the club -----------------------------------------------------------------------------

export const Club = styled.div`
  display: grid;
  grid-template-columns: ${({ $media }) => ($media ? 'minmax(0, 1.1fr) minmax(0, 1fr)' : 'minmax(0, 1fr)')};
  gap: ${({ theme }) => themeSpace(theme, 'xxxl')};
  align-items: center;
  @media ${tablet} { grid-template-columns: minmax(0, 1fr); gap: ${({ theme }) => themeSpace(theme, 'xl')}; }
`

// ---- the menu's squares -------------------------------------------------------------------

export const Squares = styled.ul`
  display: grid;
  grid-template-columns: repeat(${({ $count }) => $count}, minmax(0, 1fr));
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  margin: 0;
  padding: 0;
  list-style: none;
  @media ${tablet} {
    grid-template-columns: repeat(${({ $count }) => Math.min($count, 2)}, minmax(0, 1fr));
    > li:last-child:nth-child(odd):not(:only-child) { grid-column: 1 / -1; aspect-ratio: 2 / 1; }
  }
`

export const Square = styled.li`
  position: relative;
  aspect-ratio: 1;
  overflow: hidden;
  background: ${({ theme }) => themeColor(theme, 'border')};
  border-radius: ${({ theme }) => themeRadius(theme, 'xl')};
  a { position: absolute; inset: 0; display: block; color: inherit; text-decoration: none; border-radius: inherit; }
  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    @media (prefers-reduced-motion: no-preference) {
      ${({ theme }) => motionCss(theme, 'button', ['transform'])}
    }
  }
  a:hover img { transform: scale(1.05); }
`

// the name of the category on a pill: one color for all (the palette's turn carried no meaning: a color is for an offer or an active state)
const PILL = ['background', 'text']

export const SquareName = styled.span`
  position: absolute;
  inset-inline-start: ${({ theme }) => themeSpace(theme, 'md')};
  bottom: ${({ theme }) => themeSpace(theme, 'md')};
  max-width: calc(100% - ${({ theme }) => themeSpace(theme, 'md')} * 2);
  padding: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => themeSpace(theme, 'lg')};
  background: ${({ theme, $index }) => themeColor(theme, PILL[0])};
  color: ${({ theme, $index }) => themeColor(theme, PILL[1])};
  border-radius: ${({ theme }) => themeRadius(theme, 'full')};
  overflow-wrap: anywhere;
  ${({ theme }) => themeText(theme, 'label', { props: ['family', 'weight'] })}
`

// ---- the story ----------------------------------------------------------------------------

export const StoryGrid = styled.div`
  display: grid;
  grid-template-columns: ${({ $media }) => ($media ? 'minmax(0, 1fr) minmax(0, 1fr)' : 'minmax(0, 1fr)')};
  gap: ${({ theme }) => themeSpace(theme, 'xxxl')};
  align-items: center;
  @media ${tablet} { grid-template-columns: minmax(0, 1fr); gap: ${({ theme }) => themeSpace(theme, 'xl')}; }
  p { max-width: 46ch; margin: ${({ theme }) => themeSpace(theme, 'lg')} 0 0; }
`

export const Facts = styled.dl`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'xl')} ${({ theme }) => themeSpace(theme, 'xxl')};
  margin: ${({ theme }) => themeSpace(theme, 'xl')} 0 0;
  dt { ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })} order: 2; }
  dd { margin: 0; order: 1; color: ${({ theme }) => themeColor(theme, 'warning')}; ${({ theme }) => headline(theme, 0.8, 3, 1.1)} }
  div { display: flex; flex-direction: column; }
`

export const StoryPhoto = styled.div`
  position: relative;
  aspect-ratio: 10 / 9;
  overflow: hidden;
  border-radius: ${({ theme }) => themeRadius(theme, 'xl')};
  img { display: block; width: 100%; height: 100%; object-fit: cover; }
`

export const Stamp = styled.span`
  position: absolute;
  inset-inline-start: ${({ theme }) => themeSpace(theme, 'md')};
  bottom: ${({ theme }) => themeSpace(theme, 'md')};
  max-width: calc(100% - ${({ theme }) => themeSpace(theme, 'md')} * 2);
  padding: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => themeSpace(theme, 'lg')};
  background: ${({ theme }) => themeColor(theme, 'primary')};
  color: ${({ theme }) => themeColor(theme, 'on_primary')};
  border-radius: ${({ theme }) => themeRadius(theme, 'full')};
  ${({ theme }) => emphasis(theme)}
`

// ---- the gift card and the catering, side by side -----------------------------------------

export const Duo = styled.div`
  display: grid;
  grid-template-columns: repeat(${({ $count }) => $count}, minmax(0, 1fr));
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  @media ${tablet} { grid-template-columns: minmax(0, 1fr); }
`

export const Block = styled.article`
  position: relative;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  justify-content: ${({ $bare }) => ($bare ? 'center' : 'flex-end')};
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  min-height: ${({ theme, $bare }) => media(theme, $bare ? 1.1 : 2)};
  overflow: hidden;
  padding: ${({ theme }) => themeSpace(theme, 'xxl')};
  background: ${({ theme, $tone }) => ($tone === 'gift' ? themeColor(theme, 'warning') : inkSurface(theme))};
  color: ${({ theme, $tone }) => ($tone === 'gift' ? themeColor(theme, 'on_warning') : onInk(theme))};
  border-radius: ${({ theme }) => themeRadius(theme, 'xl')};
  @media ${phone} { padding: ${({ theme }) => themeSpace(theme, 'xl')}; }
`

// the words of a block, over its picture
export const Body = styled.div`
  position: relative;
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  justify-items: start;
  h2 { margin: 0; ${({ theme }) => headline(theme, 0.7, 2.6, 1)} overflow-wrap: anywhere; }
  p { margin: 0; max-width: 56ch; color: inherit; }
`

// the catering's photo under the words, darkened toward the bottom so they read
export const BlockPhoto = styled.img`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0.55;
`

export const BlockShade = styled.div`
  position: absolute;
  inset: 0;
  background: linear-gradient(0deg, ${({ theme }) => inkSurface(theme)} 20%, transparent 75%);
`

export const Trays = styled.ul`
  display: grid;
  width: min(100%, 56ch);
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  margin: 0;
  padding: 0;
  list-style: none;
  li {
    display: flex;
    justify-content: space-between;
    gap: ${({ theme }) => themeSpace(theme, 'lg')};
    padding-top: ${({ theme }) => themeSpace(theme, 'xs')};
    border-top: ${({ theme }) => hairline(theme, 'border_strong')};
  }
  b { flex: none; color: ${({ theme }) => themeColor(theme, 'warning')}; ${({ theme }) => emphasis(theme)} }
`

// the gift card drawn when the brand has no picture of it: two cards, the brand's name on the front one
export const CardArt = styled.div`
  position: absolute;
  inset-inline: ${({ theme }) => themeSpace(theme, 'xxl')};
  top: ${({ theme }) => themeSpace(theme, 'xxl')};
  aspect-ratio: 8 / 5;
  max-width: 62%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: ${({ theme }) => themeSpace(theme, 'lg')};
  background: ${({ theme }) => themeColor(theme, 'primary')};
  color: ${({ theme }) => themeColor(theme, 'on_primary')};
  border-radius: ${({ theme }) => themeRadius(theme, 'lg')};
  rotate: -7deg;
  text-align: center;
  overflow-wrap: anywhere;
  ${({ theme }) => headline(theme, 0.6, 2, 0.9)}
  &::before {
    content: '';
    position: absolute;
    inset: 0;
    z-index: -1;
    translate: 18% 8%;
    rotate: 12deg;
    background: ${({ theme }) => themeColor(theme, 'success')};
    border-radius: inherit;
  }
`

export const CardPhoto = styled.div`
  position: absolute;
  inset-inline: ${({ theme }) => themeSpace(theme, 'xxl')};
  top: ${({ theme }) => themeSpace(theme, 'xxl')};
  aspect-ratio: 4 / 3;
  max-width: 62%;
  overflow: hidden;
  rotate: -4deg;
  border-radius: ${({ theme }) => themeRadius(theme, 'lg')};
  img { display: block; width: 100%; height: 100%; object-fit: cover; }
`

// ---- the locator ----------------------------------------------------------------------------

// the search and, beside it, how many of the stores are shown
export const Toolbar = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'md')} ${({ theme }) => themeSpace(theme, 'xl')};
  > form { flex: 1 1 36ch; max-width: 56ch; }
`

export const Hint = styled.p`
  margin: 0;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
`

export const Search = styled.form`
  display: flex;
  align-items: stretch;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  > :first-child { flex: 1; min-width: 0; }
`

// the stores as rows under a line: whether it is open, then the shop and the way in (not six equal boxes)
export const Stores = styled.ul`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  margin: ${({ theme }) => themeSpace(theme, 'lg')} 0 0;
  border-bottom: ${({ theme }) => hairline(theme, 'border_strong')};
  padding: 0;
  list-style: none;
`

export const StoreRow = styled.li`
  box-sizing: border-box;
  display: grid;
  grid-template-columns: minmax(9ch, 14ch) minmax(0, 1fr) auto;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')} ${({ theme }) => themeSpace(theme, 'xl')};
  padding: ${({ theme }) => themeSpace(theme, 'lg')} 0;
  border-top: ${({ theme }) => hairline(theme, 'border_strong')};
  @media ${phone} {
    grid-template-columns: minmax(0, 1fr) auto;
    > :first-child { grid-column: 1 / -1; }
  }
`

// the store's name, address and whether it is open
export const Pick = styled.div`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  min-width: 0;
  strong { overflow-wrap: anywhere; ${({ theme }) => themeText(theme, 'h3')} }
  small { color: ${({ theme }) => themeColor(theme, 'text_muted')}; ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })} }
`

export const Status = styled.span`
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'xxs')} ${({ theme }) => themeSpace(theme, 'sm')};
  ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
`

export const Empty = styled.p`
  margin: ${({ theme }) => themeSpace(theme, 'lg')} 0 0;
`
