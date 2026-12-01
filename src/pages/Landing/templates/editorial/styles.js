import styled, { createGlobalStyle, css } from 'styled-components'
import { inkLine, inkSurface, onInk, themeColor, withAlpha } from '~/utils/themeColors'
import { MOBILE_WEB_MAX_WIDTH } from '~/utils/themeCss'
import { motionCss } from '~/utils/themeMotion'
import { pageGutter, pageInset, themeBorderStyle, themeBorderWidth, themeMedia, themeSpace, themeText, themeTextParts } from '~/utils/themeTokens'
import { HEADER_LAYER } from '~ui/src/components/Header/styles'
import { CONTENT_WIDTH, PAGE_WIDTH } from '../../contentWidth'
import { ColumnTitle } from '../../chrome/Footer/styles'
import { touchTarget } from '../shared/touchStyles'

// The "Editorial" home of a franchise : white and black, the theme's accent only where it points, heavy
// capitals for the headlines (the heading font at the weight the theme gives `display`). Every value is the theme's: color
// from its tokens (ink is `inverse_surface`, paper is `background`, the accent is `primary`), space from its steps, type as
// multiples of the size of its `display` style. The only numbers here are proportions of the layout.

const phone = `(width < ${MOBILE_WEB_MAX_WIDTH}px)`
// the width at which the two-column bands (the story, the stores) and the trays stack
const tablet = `(width < ${MOBILE_WEB_MAX_WIDTH * 1.5}px)`

// a multiple of the theme's largest media box (`components.media`, `5xl`): the heights of the photo bands
const media = (theme, factor) => `calc(${themeMedia(theme, '5xl')} * ${factor})`
// a size of a text style as CSS, times a factor
const size = (theme, style, factor) => `calc(${themeTextParts(theme, style)['font-size']} * ${factor})`
// a headline's size: its share of the viewport, held between two multiples of the display size
const fluid = (theme, min, vw, max) => `clamp(${size(theme, 'display', min)}, ${vw}vw, ${size(theme, 'display', max)})`

// the weight the theme gives its emphasized text (`label`), for the lines that are bold in the design
const emphasis = (theme) => themeText(theme, 'label', { props: ['weight'] })

// the heavy capitals of the headlines
export const capitals = (theme) => css`
  ${themeText(theme, 'display', { props: ['family', 'weight'] })}
  text-transform: uppercase;
  line-height: 0.95;
  letter-spacing: -0.01em;
`
// Sentence case with the display weight: the titles of a section, a column, a step (only a page's h1 and its big figures are in capitals)
export const sentence = (theme) => css`
  ${themeText(theme, 'display', { props: ['family', 'weight'] })}
  line-height: 1.05;
  letter-spacing: normal;
`
const sentenceLabel = (theme) => css`
  ${themeText(theme, 'label', { props: ['size', 'line'] })}
  ${themeText(theme, 'display', { props: ['family', 'weight'] })}
`
const thick = (theme, color = 'text') => css`${themeBorderWidth(theme, 'thick')} ${themeBorderStyle(theme)} ${themeColor(theme, color)}`
const tone = (theme, kind) => ({
  paper: { background: themeColor(theme, 'background'), color: themeColor(theme, 'text'), muted: themeColor(theme, 'text_muted') },
  grey: { background: themeColor(theme, 'surface_alt'), color: themeColor(theme, 'text'), muted: themeColor(theme, 'text_muted') },
  ink: { background: inkSurface(theme), color: onInk(theme), muted: withAlpha(onInk(theme), 0.74) }
}[kind])

// ---- bands ----------------------------------------------------------------------

export const Band = styled.section`
  box-sizing: border-box;
  ${({ theme, $tone }) => $tone === 'ink' && inkLine(theme)}
  background: ${({ theme, $tone = 'paper' }) => tone(theme, $tone).background};
  color: ${({ theme, $tone = 'paper' }) => tone(theme, $tone).color};
  ${({ theme }) => themeText(theme, 'body_lg')}
  padding: calc(${({ theme }) => themeSpace(theme, 'xxxl')} * 2) ${({ theme }) => pageGutter(theme)}px;
  @media ${phone} {
    padding-block: ${({ theme }) => themeSpace(theme, 'xxxl')};
  }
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
  @media ${phone} {
    flex-direction: column;
    align-items: start;
  }
`

export const Title = styled.h2`
  margin: 0;
  ${({ theme }) => sentence(theme)}
  font-size: ${({ theme }) => fluid(theme, 1, 5.4, 2)};
`

// "See all 98 items": a link in running capitals, underlined with the accent
export const TextLink = styled.a`
  ${({ theme }) => themeText(theme, 'label', { props: ['size', 'line', 'weight'] })}
  color: inherit;
  text-decoration: none;
  border-bottom: ${({ theme }) => thick(theme, 'primary')};
  padding-bottom: ${({ theme }) => themeSpace(theme, 'xxs')};
  white-space: nowrap;
  &:visited { color: inherit; }
  ${touchTarget}
`

export const Notice = styled.div`
  display: flex;
  flex-direction: column;
  align-items: start;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  p { margin: 0; }
`

export const Block = styled.div`
  background: ${({ theme, $tone }) => (themeColor(theme, $tone === 'ink' ? 'border_strong' : 'border'))};
  aspect-ratio: ${({ $ratio }) => $ratio || 'auto'};
  min-height: ${({ theme, $ratio }) => ($ratio ? '0' : themeSpace(theme, 'xxl'))};
  width: ${({ $width }) => $width || '100%'};
`

// ---- header ---------------------------------------------------------------------

// the bar is sticky and covers the top of an anchor's target: the page leaves it that room
export const BAR_HEIGHT = (theme) => size(theme, 'display', 2.3)
export const AnchorRoom = createGlobalStyle`
  html {
    scroll-padding-top: ${({ theme }) => BAR_HEIGHT(theme)};
  }
`

export const Bar = styled.header`
  position: sticky;
  top: 0;
  z-index: ${HEADER_LAYER};
  box-sizing: border-box;
  display: flex;
  align-items: center;
  background: ${({ theme }) => themeColor(theme, 'background')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  border-bottom: ${({ theme }) => thick(theme)};
  padding-top: env(safe-area-inset-top);
  padding-inline: ${({ theme }) => pageGutter(theme)}px;
`

export const BarInner = styled.div`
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

export const Nav = styled.nav`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'xl')};
  margin-inline-start: auto;
  @media ${tablet} {
    display: none;
  }
`

export const NavLink = styled.a`
  ${({ theme }) => sentenceLabel(theme)}
  color: inherit;
  text-decoration: none;
  padding-block: ${({ theme }) => themeSpace(theme, 'sm')};
  border-bottom: ${({ theme }) => themeBorderWidth(theme, 'thick')} ${({ theme }) => themeBorderStyle(theme)} transparent;
  &:visited { color: inherit; }
  &:hover, &[aria-current='page'] { border-bottom-color: ${({ theme }) => themeColor(theme, 'primary')}; }
`

export const BarEnd = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  @media ${tablet} {
    margin-inline-start: auto;
  }
`

// the sheet's button is for the widths where the links are gone
// (the button is the shared header's, which shows it on a phone only: here it comes back from a tablet's width down)
export const MenuTrigger = styled.div`
  display: none;
  @media ${tablet} {
    display: block;
    > div {
      display: block;
    }
  }
`

export const BrandName = styled.span`
  ${({ theme }) => sentence(theme)}
  font-size: ${({ theme }) => size(theme, 'display', 0.6)};
  white-space: nowrap;
`

// ---- hero -----------------------------------------------------------------------

export const Hero = styled.section`
  position: relative;
  display: flex;
  align-items: end;
  box-sizing: border-box;
  /* the height is the cover's: a hero known to have none is as tall as its words */
  ${({ theme, $photo }) => $photo !== false && css`
    min-height: min(78vh, ${media(theme, 2.4)});
    min-height: min(78svh, ${media(theme, 2.4)});
  `}
  background: ${({ theme }) => inkSurface(theme)};
  color: ${({ theme }) => onInk(theme)};
  ${({ theme }) => inkLine(theme)}
  padding-inline: ${({ theme }) => pageGutter(theme)}px;
  &::after {
    content: '';
    position: absolute;
    inset: 0;
    ${({ theme, $photo }) => $photo && css`
      background: linear-gradient(90deg, ${withAlpha(inkSurface(theme), 0.86)} 0%, ${withAlpha(inkSurface(theme), 0.6)} 42%, transparent 78%);
    `}
    @media ${phone} {
      ${({ theme, $photo }) => $photo && css`
        background: linear-gradient(0deg, ${withAlpha(inkSurface(theme), 0.88)} 0%, ${withAlpha(inkSurface(theme), 0.55)} 55%, ${withAlpha(inkSurface(theme), 0.1)} 100%);
      `}
    }
  }
  @media ${phone} {
    ${({ theme, $photo }) => $photo !== false && css`min-height: ${media(theme, 1.9)};`}
  }
`

export const HeroImage = styled.img`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 40%;
`

export const HeroIn = styled.div`
  position: relative;
  z-index: 2;
  box-sizing: border-box;
  width: 100%;
  max-width: ${PAGE_WIDTH};
  margin-inline: auto;
  padding-block: ${({ theme }) => themeSpace(theme, 'xxxl')};
  display: flex;
  flex-direction: column;
  align-items: start;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  > * { max-width: calc(${CONTENT_WIDTH} * 0.8); }
  @media ${phone} {
    padding-block: ${({ theme }) => themeSpace(theme, 'xxl')};
  }
`

export const HeroTitle = styled.h1`
  margin: 0;
  ${({ theme }) => capitals(theme)}
  font-size: ${({ theme }) => fluid(theme, 1.3, 8.4, 3.2)};
`

export const HeroLine = styled.p`
  margin: 0;
  max-width: 30ch;
  ${({ theme }) => themeText(theme, 'body_lg', { props: ['family', 'line'] })}
  font-size: ${({ theme }) => size(theme, 'body_lg', 1.25)};
  ${({ theme }) => emphasis(theme)}
`

export const Promo = styled.div`
  box-sizing: border-box;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  padding: ${({ theme }) => themeSpace(theme, 'md')} ${({ theme }) => pageGutter(theme)}px;
  background: ${({ theme }) => themeColor(theme, 'primary')};
  color: ${({ theme }) => themeColor(theme, 'on_primary')};
  text-align: center;
  ${({ theme }) => emphasis(theme)}
  p { margin: 0; }
  a {
    color: inherit;
    ${({ theme }) => emphasis(theme)}
    text-decoration: underline;
    &:visited { color: inherit; }
  }
`

// ---- the menu ---------------------------------------------------------------------

export const Tiles = styled.div`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  grid-auto-flow: row dense;
  grid-auto-rows: clamp(${({ theme }) => media(theme, 0.67)}, 24vw, ${({ theme }) => media(theme, 1.07)});
  gap: ${({ theme }) => themeSpace(theme, 'xxs')};
  @media ${phone} {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-auto-rows: ${({ theme }) => media(theme, 0.63)};
  }
`

const SPAN = {
  big: css`grid-column: span 2; grid-row: span 2;`,
  wide: css`grid-column: span 2;`,
  full: css`grid-column: 1 / -1;`
}

export const Tile = styled.a`
  position: relative;
  display: block;
  overflow: hidden;
  background: ${({ theme }) => inkSurface(theme)};
  color: ${({ theme }) => onInk(theme)};
  text-decoration: none;
  &:visited { color: ${({ theme }) => onInk(theme)}; }
  ${({ $kind }) => SPAN[$kind]}
  @media ${phone} {
    ${({ $kind }) => ($kind === 'normal' ? '' : SPAN.wide)}
    ${({ $kind }) => ($kind === 'big' ? SPAN.big : '')}
  }
`

export const TileImage = styled.img`
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  @media (prefers-reduced-motion: no-preference) {
    ${({ theme }) => motionCss(theme, 'button', ['transform'])}
    ${Tile}:hover & { transform: scale(1.04); }
  }
`

export const TileLabel = styled.div`
  position: absolute;
  inset: auto 0 0 0;
  display: flex;
  align-items: end;
  justify-content: space-between;
  /* in a narrow tile the name and "Explore" are one over the other (side by side the name broke in the middle of a word) */
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'xs')} ${({ theme }) => themeSpace(theme, 'md')};
  padding: ${({ theme }) => themeSpace(theme, 'xxxl')} ${({ theme }) => themeSpace(theme, 'lg')} ${({ theme }) => themeSpace(theme, 'md')};
  background: linear-gradient(0deg, ${({ theme }) => withAlpha(inkSurface(theme), 0.82)}, transparent);
  @media ${phone} {
    flex-direction: column;
    align-items: start;
    gap: ${({ theme }) => themeSpace(theme, 'xxs')};
    padding: ${({ theme }) => themeSpace(theme, 'xl')} ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => themeSpace(theme, 'sm')};
  }
`

export const TileName = styled.h3`
  margin: 0;
  min-width: 0;
  overflow-wrap: break-word;
  ${({ theme }) => sentence(theme)}
  font-size: ${({ theme }) => fluid(theme, 0.6, 2.6, 1)};
  @media ${phone} {
    font-size: ${({ theme }) => size(theme, 'display', 0.55)};
  }
`

export const TileGo = styled.span`
  ${({ theme }) => themeText(theme, 'label', { props: ['size', 'line', 'weight'] })}
  border-bottom: ${({ theme }) => thick(theme, 'primary')};
  white-space: nowrap;
`

// ---- catering ---------------------------------------------------------------------

export const Trays = styled.div`
  display: grid;
  grid-template-columns: 1.3fr 1fr 1fr;
  gap: ${({ theme }) => themeSpace(theme, 'xxs')};
  @media ${tablet} {
    grid-template-columns: minmax(0, 1fr);
  }
`

export const Tray = styled.article`
  display: flex;
  flex-direction: column;
  min-height: ${({ theme }) => media(theme, 1.4)};
  background: ${({ theme, $accent }) => themeColor(theme, $accent ? 'primary' : 'background')};
  color: ${({ theme, $accent }) => themeColor(theme, $accent ? 'on_primary' : 'text')};
  justify-content: ${({ $accent }) => ($accent ? 'end' : 'start')};
`

export const TrayPhoto = styled.div`
  flex: 1;
  min-height: ${({ theme }) => media(theme, 0.8)};
  overflow: hidden;
  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
`

export const TrayText = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  padding: ${({ theme }) => themeSpace(theme, 'lg')};
  p { margin: 0; ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })} }
`

export const TrayName = styled.h3`
  margin: 0;
  ${({ theme }) => sentence(theme)}
  font-size: ${({ theme }) => size(theme, 'display', 0.67)};
`

export const TrayPrice = styled.span`
  ${({ theme }) => capitals(theme)}
  font-size: ${({ theme, $accent }) => size(theme, 'display', $accent ? 1.9 : 0.95)};
  color: ${({ theme, $accent }) => themeColor(theme, $accent ? 'on_primary' : 'primary_text')};
`

// ---- the story ----------------------------------------------------------------------

// a split band: the text on the page's column (`pageInset`, measured on the band: it is a size container), the photo to the edge
export const Story = styled.section`
  container-type: inline-size;
  display: grid;
  grid-template-columns: ${({ $photo }) => ($photo ? 'minmax(0, 1fr) minmax(0, 1fr)' : 'minmax(0, 1fr)')};
  min-height: ${({ theme }) => media(theme, 2.13)};
  background: ${({ theme }) => themeColor(theme, 'background')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  @media ${tablet} {
    grid-template-columns: minmax(0, 1fr);
    min-height: 0;
  }
`

export const StoryText = styled.div`
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: ${({ theme }) => themeSpace(theme, 'xl')};
  padding: calc(${({ theme }) => themeSpace(theme, 'xxxl')} * 1.5) ${({ theme }) => pageGutter(theme)}px;
  padding-inline-start: ${({ theme }) => pageInset(theme)};
  p {
    margin: 0;
    max-width: 34ch;
    font-size: ${({ theme }) => size(theme, 'body_lg', 1.3)};
    line-height: 1.45;
    ${({ theme }) => emphasis(theme)}
  }
`

export const StoryTitle = styled.h2`
  margin: 0;
  ${({ theme }) => sentence(theme)}
  font-size: ${({ theme }) => fluid(theme, 1.8, 11, 4.7)};
  line-height: 0.85;
`

export const StoryPhoto = styled.div`
  position: relative;
  min-height: ${({ theme }) => media(theme, 1.07)};
  img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: 30% 50%;
  }
`

export const Stamp = styled.span`
  position: absolute;
  inset-inline-start: 0;
  bottom: 0;
  background: ${({ theme }) => inkSurface(theme)};
  color: ${({ theme }) => onInk(theme)};
  padding: ${({ theme }) => themeSpace(theme, 'md')} ${({ theme }) => themeSpace(theme, 'lg')};
  ${({ theme }) => sentenceLabel(theme)}
  font-size: ${({ theme }) => size(theme, 'display', 0.55)};
`

// ---- find a store -------------------------------------------------------------------

export const FindIn = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr);
  gap: clamp(${({ theme }) => themeSpace(theme, 'xl')}, 6vw, ${({ theme }) => themeSpace(theme, 'xxxl')});
  align-items: start;
  @media ${tablet} {
    grid-template-columns: minmax(0, 1fr);
  }
`

export const Count = styled.div`
  ${({ theme }) => capitals(theme)}
  font-size: ${({ theme }) => fluid(theme, 2, 12, 4.2)};
  line-height: 0.8;
  letter-spacing: -0.04em;
  font-variant-numeric: lining-nums tabular-nums;
`

export const FindTitle = styled.h2`
  margin: ${({ theme }) => themeSpace(theme, 'md')} 0 0;
  ${({ theme }) => sentence(theme)}
  font-size: ${({ theme }) => fluid(theme, 0.85, 3.6, 1.33)};
`

export const Places = styled.p`
  margin: ${({ theme }) => themeSpace(theme, 'md')} 0 0;
  max-width: 32ch;
`

export const Search = styled.form`
  display: flex;
  align-items: stretch;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  > :first-child { flex: 1; min-width: 0; }
`

export const Results = styled.ul`
  list-style: none;
  margin: ${({ theme }) => themeSpace(theme, 'lg')} 0 0;
  padding: 0;
  border-top: ${({ theme }) => thick(theme)};
`

export const Result = styled.li`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: ${({ theme }) => themeSpace(theme, 'xxs')} ${({ theme }) => themeSpace(theme, 'lg')};
  padding-block: ${({ theme }) => themeSpace(theme, 'lg')};
  border-bottom: ${({ theme }) => themeBorderWidth(theme, 'thin')} ${({ theme }) => themeBorderStyle(theme)} ${({ theme }) => themeColor(theme, 'border_strong')};
  strong {
    ${({ theme }) => sentence(theme)}
    font-size: ${({ theme }) => size(theme, 'display', 0.55)};
  }
  span {
    display: block;
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })}
  }
  > :last-child {
    grid-row: 1 / 3;
    grid-column: 2;
    align-self: center;
  }
`

export const Hint = styled.p`
  margin: ${({ theme }) => themeSpace(theme, 'md')} 0 0;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })}
`

// ---- gifts and more -----------------------------------------------------------------

export const Gifts = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, ${({ theme }) => media(theme, 0.96)}), 1fr));
  gap: ${({ theme }) => themeSpace(theme, 'xxs')};
`

const GIFT_TONES = ['ink', 'grey', 'paper']

export const Gift = styled.a`
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: end;
  box-sizing: border-box;
  min-height: ${({ theme }) => media(theme, 0.96)};
  aspect-ratio: 1 / 0.8;
  overflow: hidden;
  padding: ${({ theme }) => themeSpace(theme, 'xl')};
  text-decoration: none;
  ${({ theme, $at }) => {
    const paint = tone(theme, GIFT_TONES[$at % GIFT_TONES.length])
    return css`
      background: ${paint.background};
      color: ${paint.color};
      &:visited { color: ${paint.color}; }
      ${GIFT_TONES[$at % GIFT_TONES.length] === 'paper' && css`border: ${thick(theme)};`}
    `
  }}
  @media ${phone} {
    aspect-ratio: auto;
    min-height: ${({ theme }) => media(theme, 0.85)};
  }
`

export const GiftImage = styled.img`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
`

export const GiftText = styled.div`
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  ${({ $photo, theme }) => $photo && css`
    padding: ${themeSpace(theme, 'md')};
    background: ${withAlpha(inkSurface(theme), 0.7)};
    color: ${onInk(theme)};
  `}
  h3 {
    margin: 0;
    ${({ theme }) => sentence(theme)}
    font-size: ${({ theme }) => fluid(theme, 0.72, 3, 1.17)};
  }
  p {
    margin: 0;
    max-width: 26ch;
    ${({ theme }) => emphasis(theme)}
  }
`

// ---- footer -------------------------------------------------------------------------

export const FootTitle = styled(ColumnTitle)`
  ${({ theme }) => sentenceLabel(theme)}
`

export const FootBrand = styled.div`
  display: flex;
  flex-direction: column;
  align-items: start;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  address {
    font-style: normal;
    color: var(--footer-muted);
  }
  p { margin: 0; color: var(--footer-muted); }
`

export const Apps = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  margin-top: ${({ theme }) => themeSpace(theme, 'sm')};
`

export const Badge = styled.a`
  display: block;
  box-sizing: border-box;
  min-width: ${({ theme }) => media(theme, 0.5)};
  padding: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => themeSpace(theme, 'md')};
  border: ${({ theme, $inverse = true }) => thick(theme, $inverse && !theme.light ? 'on_inverse' : 'text')};
  ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
  text-decoration: none !important;
  b {
    display: block;
    ${({ theme }) => sentence(theme)}
    font-size: ${({ theme }) => size(theme, 'display', 0.47)};
  }
`
