import styled, { createGlobalStyle, css, keyframes } from 'styled-components'
import { inkLine, inkSurface, onInk, themeColor, withAlpha } from '~/utils/themeColors'
import { getThemeCss, MOBILE_WEB_MAX_WIDTH } from '~/utils/themeCss'
import { themeMotionEnabled } from '~/utils/themeMotion'
import { pageGutter, pageMaxWidth, themeBorderStyle, themeBorderWidth, themeMedia, themePart, themeRadius, themeShadowDown, themeSpace, themeText, themeTextParts, themeValue } from '~/utils/themeTokens'
import { HEADER_LAYER } from '~ui/src/components/Header/styles'
import { PAGE_WIDTH } from '../../contentWidth'
import { LandingHeroMedia } from '../shared/LandingHeroMedia'
import { HEADING_EM_PER_CH, measure } from '../shared/measure'

// The "Restaurant magazine" design: the name across the page, four dishes on the cover and told inside as features, the
// menu as a printed card and a poster with the hours. Every value is the theme's: type from its scale (`themeText`,
// multiples of its sizes for the large display), space from its steps, color from its tokens. The only numbers here are
// the proportions of the layout (columns of twelve, factors of the theme's own sizes).

const phone = `(width < ${MOBILE_WEB_MAX_WIDTH}px)`
// the content column inside a band (the container's inline size less the gutters), as wide as the theme's `Page width`
// allows; a full page is the whole of it (`pageMaxWidth` is `100%`, which `min()` cannot compare with a container unit)
const wrap = (theme) => {
  const gutters = '100cqi - 2 * var(--m-gutter)'
  const max = pageMaxWidth(theme)
  return max === '100%' ? `calc(${gutters})` : `min(${gutters}, ${max})`
}

// the size of a text style as CSS, times a factor
const size = (theme, style, factor) => {
  const value = themeTextParts(theme, style)['font-size']
  return factor === undefined ? value : `calc(${value} * ${factor})`
}

// the heading face, set large and tight: the heading font and weight; the tightness is `magazine_letter_spacing`
// (0 to 10: a hundredth of the text size per step, drawn closer)
const face = (theme) => themeText(theme, 'display', { props: ['family', 'weight'] })
const tracking = (theme, factor = 1) => `calc(-0.01em * ${themeValue(theme, 'landing', 'base.magazine_letter_spacing')} * ${factor})`
const headingFace = (theme, factor) => css`
  ${face(theme)}
  letter-spacing: ${tracking(theme, factor)};
`
const tabular = css`font-variant-numeric: lining-nums tabular-nums;`

// ---- bands ----------------------------------------------------------------------

/**
 * A band of the page: the theme's surface from side to side and a column of readable measure in it. The band is a
 * size container, so the column (`--m-wrap`) and the way a photo reaches the edge of the page (`--m-bleed`, a
 * negative margin) are plain CSS of its width: nothing is measured in the browser and nothing moves after the server's
 * paint. `$tone`: `plain` (the page), `alt` (the quiet surface), `inverse` (the poster); `$flush` takes the section space away.
 */
export const Band = styled.section`
  container-type: inline-size;
  box-sizing: border-box;
  overflow-x: clip;
  ${({ theme, $tone }) => $tone === 'inverse' && inkLine(theme)}
  background: ${({ theme, $tone }) => ($tone === 'inverse' ? inkSurface(theme) : themeColor(theme, $tone === 'alt' ? 'surface_alt' : 'background'))};
  color: ${({ theme, $tone }) => ($tone === 'inverse' ? onInk(theme) : themeColor(theme, 'text'))};
  ${({ theme }) => themeText(theme, 'body')}
  --m-gutter: ${({ theme }) => pageGutter(theme)}px;
  --m-wrap: ${({ theme }) => wrap(theme)};
  --m-bleed: calc((var(--m-wrap) - 100cqi) / 2);
  --m-gap: ${({ theme }) => themeSpace(theme, 'xl')};
  --m-section: calc(${({ theme }) => themeSpace(theme, 'xxxl')} * 2.5);
  --m-headline: ${({ theme }) => size(theme, 'display', 1.75)};
  --m-deck: ${({ theme }) => size(theme, 'display', 1.25)};
  --m-muted: ${({ theme, $tone }) => ($tone === 'inverse' ? withAlpha(onInk(theme), 0.74) : themeColor(theme, 'text_muted'))};
  --m-line: ${({ theme, $tone }) => ($tone === 'inverse' ? withAlpha(onInk(theme), 0.26) : themeColor(theme, 'border'))};
  padding-block: ${({ $flush }) => ($flush ? '0' : 'var(--m-section)')};

  @media ${phone} {
    --m-gap: ${({ theme }) => themeSpace(theme, 'lg')};
    --m-section: calc(${({ theme }) => themeSpace(theme, 'xxxl')} * 1.5);
    --m-headline: ${({ theme }) => size(theme, 'display', 1.1)};
    --m-deck: ${({ theme }) => size(theme, 'display', 0.8)};
  }
`

export const Wrap = styled.div`
  width: var(--m-wrap);
  margin-inline: auto;
`

export const Headline = styled.h2`
  margin: 0;
  ${({ theme }) => headingFace(theme)}
  font-size: var(--m-headline);
  line-height: 1;
  text-wrap: balance;
`

export const Muted = styled.p`
  margin: 0;
  color: var(--m-muted);
`

const row = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
`

export const Buttons = styled.div`
  ${row}
  gap: ${({ theme }) => themeSpace(theme, 'md')};
`

// ---- the name, fitted with CSS alone ------------------------------------------

/**
 * The container the name is fitted to. Its font size is `min(k cqi, the theme's ceiling)`: `k`
 * (`--k-wide` for a desktop's breaks, `--k-narrow` for a phone's) is computed from the characters of the name
 * (facts.js, fitName) and the theme's font (fontWidths.js: each character's width in the font and weight the name is set in), so the
 * widest line fills the container's width whichever font the theme chose and never passes it; the phone's layout is the
 * theme's phone cut. The ceiling is
 * `components.landing.base.magazine_display_size`.
 */
export const FitBox = styled.div`
  container-type: inline-size;
  min-width: 0;
`

const ceiling = (theme) => getThemeCss(theme, 'landing').base.magazine_display_size
const fitted = (theme) => css`
  --k: var(--k-wide);
  white-space: nowrap;
  /* no floor: a name too long for the container goes smaller before it passes it */
  font-size: min(calc(var(--k) * 1cqi), ${ceiling(theme)});
  br[data-for='narrow'] {
    display: none;
  }
  @media ${phone} {
    --k: var(--k-narrow);
    br[data-for='wide'] {
      display: none;
    }
    br[data-for='narrow'] {
      display: revert;
    }
  }
`

export const Plate = styled.h1`
  margin: 0;
  padding-block: ${({ theme }) => themeSpace(theme, 'xl')} calc(0.14em + ${({ theme }) => themeSpace(theme, 'md')});
  ${({ theme }) => headingFace(theme)}
  ${({ theme }) => fitted(theme)}
  line-height: 0.92;
  @media ${phone} {
    padding-top: ${({ theme }) => themeSpace(theme, 'lg')};
  }
`

// the native part of a name: a line of its own under the Latin one, horizontal, smaller
export const Native = styled.span`
  display: block;
  margin-top: 0.12em;
  font-size: 0.3em;
  line-height: 1.1;
  font-weight: inherit;
  letter-spacing: 0.04em;
  white-space: normal;
`

// the poster's hours: the same fit, over its own container
export const PosterHours = styled.p`
  margin: 0;
  ${({ theme }) => headingFace(theme)}
  ${({ theme }) => fitted(theme)}
  line-height: 0.95;
  ${tabular}
`

// ---- header --------------------------------------------------------------------

// the sticky bar leaves this room above an anchor's target
export const AnchorRoom = createGlobalStyle`
  html {
    scroll-padding-top: ${({ theme }) => getThemeCss(theme, 'header').base.height};
  }
`

export const Bar = styled.header`
  position: sticky;
  top: 0;
  z-index: ${HEADER_LAYER};
  box-sizing: border-box;
  display: flex;
  align-items: center;
  padding-top: env(safe-area-inset-top);
  padding-inline: ${({ theme }) => pageGutter(theme)}px;
  ${({ theme }) => themePart(theme, 'header', { background: 'base.background', color: 'base.color', 'border-bottom': 'base.border_bottom', 'min-height': 'base.height' })}
  ${({ theme }) => themeShadowDown(theme, 'header')}
`

// On a desktop the right column (the state and "Order now") takes the room it needs and the empty column of the name gives way:
// with equal columns a wide font (the theme's own, when it arrives) wrapped the state over the button and the bar grew by 37 px
// ; no text wraps in the bar, and the links keep their place while the right column fits its half.
const DESKTOP_BAR = '(min-width: 64rem)'

export const BarInner = styled.div`
  box-sizing: border-box;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: center;
  width: 100%;
  max-width: ${PAGE_WIDTH};
  margin-inline: auto;
  gap: ${({ theme }) => getThemeCss(theme, 'header').base.gap};
  ${({ theme }) => themeText(theme, 'body', { props: ['size', 'family'] })}
  @media ${DESKTOP_BAR} {
    grid-template-columns: minmax(0, 1fr) auto minmax(max-content, 1fr);
  }
  @media ${phone} {
    display: flex;
    justify-content: space-between;
  }
`

export const Brand = styled.a`
  justify-self: start;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: inherit;
  text-decoration: none;
  padding-block: ${({ theme }) => themeSpace(theme, 'md')};
  ${({ theme }) => themeText(theme, 'h3', { props: ['size', 'weight', 'line', 'family'] })}
  /* the name appears once the big one has scrolled away */
  &[data-hidden='true'] {
    visibility: hidden;
    opacity: 0;
  }
  /* on a phone the name takes what the links leave, and shrinks (ellipsis) before they wrap */
  @media ${phone} {
    flex: 1 1 0;
  }
`

export const Nav = styled.nav`
  ${row}
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  @media ${phone} {
    ${({ $builder }) => $builder && 'display: none;'}
    flex: none;
    flex-wrap: nowrap;
    white-space: nowrap;
    margin-inline-start: auto;
    [data-wide] {
      display: none;
    }
  }
`

export const BarEnd = styled.div`
  ${row}
  justify-self: end;
  gap: ${({ theme }) => themeSpace(theme, 'xl')};
  @media ${DESKTOP_BAR} {
    flex-wrap: nowrap;
    white-space: nowrap;
  }
  @media ${phone} {
    display: none;
  }
`

// ---- the state of the store ------------------------------------------------------

export const Status = styled.p`
  ${row}
  margin: 0;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  ${({ theme }) => themeText(theme, 'body_lg', { props: ['size', 'line'] })}
  b {
    font-weight: 700;
  }
  &[data-small] {
    ${({ theme }) => themeText(theme, 'body', { props: ['size'] })}
    color: var(--m-muted);
    b {
      color: inherit;
    }
  }
`

// ---- the cover --------------------------------------------------------------------

export const CoverGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  column-gap: var(--m-gap);
  min-height: calc(${({ theme }) => themeMedia(theme, '5xl')} * 1.8);
  @media ${phone} {
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
`

export const CoverMedia = styled(LandingHeroMedia)`
  && {
    position: relative;
    grid-column: 1 / 8;
    aspect-ratio: auto;
    margin-inline-start: var(--m-bleed);
    width: auto;
    border-start-end-radius: ${({ theme }) => themeRadius(theme, 'lg')};
    @media ${phone} {
      order: 1;
      aspect-ratio: 5 / 4;
      margin-inline: var(--m-bleed);
      border-radius: 0;
    }
  }
  /* the photo fills the block without asking it for a height: the text beside it decides how tall the cover is */
  img, video {
    position: absolute;
    inset: 0;
    object-position: 50% 60%;
  }
`

export const CoverSide = styled.div`
  grid-column: ${({ $photo }) => ($photo ? '8 / 13' : '1 / 13')};
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'xxl')};
  padding-block: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => themeSpace(theme, 'xl')};
  padding-inline-start: ${({ theme, $photo }) => ($photo ? themeSpace(theme, 'lg') : '0')};
  @media ${phone} {
    padding: 0 0 ${({ theme }) => themeSpace(theme, 'xl')};
    gap: 0;
  }
`

export const CoverIntro = styled.div`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
`

export const Deck = styled.p`
  margin: 0;
  max-width: ${measure(26, HEADING_EM_PER_CH)};
  font-family: ${({ theme }) => themeTextParts(theme, 'h2')['font-family']};
  font-size: ${({ theme }) => size(theme, 'h2', 1.08)};
  line-height: 1.25;
  text-wrap: pretty;
  @media ${phone} {
    font-size: ${({ theme }) => size(theme, 'h3')};
  }
`

export const Headlines = styled.ol`
  margin: 0;
  padding: 0;
  list-style: none;
  @media ${phone} {
    display: none;
  }
`

export const HeadlineLink = styled.a`
  display: grid;
  grid-template-columns: 2.4em minmax(0, 1fr) auto;
  column-gap: ${({ theme }) => themeSpace(theme, 'md')};
  align-items: baseline;
  box-sizing: border-box;
  min-height: ${({ theme }) => themeSpace(theme, 'xxxl')};
  padding-block: ${({ theme }) => themeSpace(theme, 'md')};
  border-top: ${({ theme }) => themeBorderWidth(theme, 'thin')} ${({ theme }) => themeBorderStyle(theme)} var(--m-line);
  color: inherit;
  text-decoration: none;
  li:last-child > & {
    border-bottom: ${({ theme }) => themeBorderWidth(theme, 'thin')} ${({ theme }) => themeBorderStyle(theme)} var(--m-line);
  }
  &:hover [data-name] {
    text-decoration: underline;
  }
`

export const HeadlineNumber = styled.span`
  ${({ theme }) => face(theme)}
  font-size: ${({ theme }) => size(theme, 'h4')};
  color: ${({ theme }) => themeColor(theme, 'primary_text')};
  ${tabular}
`

export const HeadlineName = styled.span`
  ${({ theme }) => face(theme)}
  font-size: ${({ theme }) => size(theme, 'h3')};
  line-height: 1.2;
  text-underline-offset: 0.18em;
`

export const NativeSmall = styled.span`
  display: block;
  margin-top: ${({ theme }) => themeSpace(theme, 'xxs')};
  font-size: ${({ theme }) => size(theme, 'body')};
  font-weight: 400;
  color: var(--m-muted);
`

export const Price = styled.span`
  font-size: ${({ theme }) => size(theme, 'body_lg')};
  font-weight: 600;
  ${tabular}
`

// what loads: the cover's own blocks, on the quiet surface
export const SkeletonBlock = styled.div`
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  width: ${({ $width }) => $width || '100%'};
  min-height: ${({ theme, $tall }) => ($tall ? `calc(${themeMedia(theme, '5xl')} * 1.2)` : themeSpace(theme, 'xxl'))};
`

// ---- the strip of dish names -----------------------------------------------------

const turn = keyframes`
  to {
    transform: translateX(-50%);
  }
`
// a right-to-left page lays the track out from the right, so it slides the other way
const turnRtl = keyframes`
  to {
    transform: translateX(50%);
  }
`
// how long a dish takes to cross the page: a multiple of the theme's slow beat
const BEATS_PER_DISH = 20

export const Ticker = styled.section`
  position: relative;
  overflow: hidden;
  background: ${({ theme }) => themeColor(theme, 'primary')};
  color: ${({ theme }) => themeColor(theme, 'on_primary')};
`

export const TickerTrack = styled.div`
  display: flex;
  width: max-content;
  ${({ theme, $count }) => (themeMotionEnabled(theme)
    ? css`
        animation: ${theme.rtl ? turnRtl : turn} linear infinite;
        animation-duration: ${theme.values.tokens.motion.slow * BEATS_PER_DISH * $count}ms;
      `
    : 'animation: none;')}
  /* paused by the control, by the pointer over the strip, and while the keyboard is inside the track. The focus rule is the
     track's own, not the strip's: the pause control is in the strip, and with the focus on it (after Play) a rule of the
     strip would keep the track paused */
  ${Ticker}:hover &, ${Ticker}[data-paused='true'] &, &:focus-within {
    animation-play-state: paused;
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`

export const TickerList = styled.ul`
  display: flex;
  align-items: center;
  margin: 0;
  padding: 0;
  list-style: none;
`

export const TickerItem = styled.li`
  display: flex;
  align-items: baseline;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  white-space: nowrap;
  padding-block: ${({ theme }) => themeSpace(theme, 'xl')};
  padding-inline-end: ${({ theme }) => themeSpace(theme, 'xl')};
  &::before {
    content: '';
    align-self: center;
    width: ${({ theme }) => themeSpace(theme, 'sm')};
    height: ${({ theme }) => themeSpace(theme, 'sm')};
    margin-inline-end: ${({ theme }) => themeSpace(theme, 'sm')};
    border-radius: ${({ theme }) => themeRadius(theme, 'full')};
    background: currentcolor;
  }
  @media ${phone} {
    padding-block: ${({ theme }) => themeSpace(theme, 'lg')};
  }
`

export const TickerName = styled.span`
  ${({ theme }) => face(theme)}
  font-size: ${({ theme }) => size(theme, 'h1', 0.9)};
  line-height: 1;
  @media ${phone} {
    font-size: ${({ theme }) => size(theme, 'h2')};
  }
`

export const TickerNative = styled.span`
  font-size: ${({ theme }) => size(theme, 'h4')};
  @media ${phone} {
    font-size: ${({ theme }) => size(theme, 'body')};
  }
`

// the pause control sits at the end of the strip over a block of the strip's own color
export const TickerControl = styled.div`
  position: absolute;
  inset-block: 0;
  inset-inline-end: 0;
  display: grid;
  place-items: center;
  box-sizing: border-box;
  padding-inline: ${({ theme }) => themeSpace(theme, 'lg')};
  background: ${({ theme }) => themeColor(theme, 'primary')};
  border-inline-start: ${({ theme }) => themeBorderWidth(theme, 'thin')} ${({ theme }) => themeBorderStyle(theme)} ${({ theme }) => withAlpha(themeColor(theme, 'on_primary'), 0.28)};
  ${({ theme }) => themeText(theme, 'label', { props: ['size', 'weight', 'line'] })}
  @media (prefers-reduced-motion: reduce) {
    display: none;
  }
`

// ---- the presentation ------------------------------------------------------------

export const StoryGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  column-gap: var(--m-gap);
  align-items: center;
  @media ${phone} {
    display: flex;
    flex-direction: column;
    align-items: stretch;
  }
`

export const StoryText = styled.div`
  grid-column: ${({ $aside }) => ($aside ? '1 / 8' : '1 / 13')};
`

export const Lead = styled.p`
  margin: 0;
  max-width: ${measure(22, HEADING_EM_PER_CH)};
  ${({ theme }) => face(theme)}
  font-size: var(--m-deck);
  line-height: 1.14;
  letter-spacing: ${({ theme }) => tracking(theme, 0.6)};
  text-wrap: pretty;
  ${tabular}
`

export const Body = styled.p`
  margin: ${({ theme }) => themeSpace(theme, 'xl')} 0 0;
  max-width: ${measure(52)};
  font-size: ${({ theme }) => size(theme, 'body_lg', 1.1)};
  line-height: 1.65;
  color: var(--m-muted);
  & + & {
    margin-top: ${({ theme }) => themeSpace(theme, 'md')};
  }
`

export const Services = styled.dl`
  ${row}
  align-items: flex-start;
  gap: ${({ theme }) => themeSpace(theme, 'lg')} ${({ theme }) => themeSpace(theme, 'xxxl')};
  margin: ${({ theme }) => themeSpace(theme, 'xxl')} 0 0;
  padding-top: ${({ theme }) => themeSpace(theme, 'xl')};
  border-top: ${({ theme }) => themeBorderWidth(theme, 'thin')} ${({ theme }) => themeBorderStyle(theme)} var(--m-line);
  dt {
    ${({ theme }) => face(theme)}
    font-size: ${({ theme }) => size(theme, 'h3')};
  }
  dd {
    margin: ${({ theme }) => themeSpace(theme, 'xxs')} 0 0;
    color: var(--m-muted);
  }
  @media ${phone} {
    gap: ${({ theme }) => themeSpace(theme, 'md')} ${({ theme }) => themeSpace(theme, 'xl')};
    margin-top: ${({ theme }) => themeSpace(theme, 'xl')};
    dt {
      font-size: ${({ theme }) => size(theme, 'h4')};
    }
  }
`

// the logo is shown whole on its own plate (the shared one), or a photo of a dish
export const StoryAside = styled.div`
  grid-column: 8 / 13;
  justify-self: end;
  width: 100%;
  min-width: 0;
  display: flex;
  /* the logo is a mark centered in its column (flush to one end it was a stray piece) */
  justify-content: center;
  align-items: center;
  @media ${phone} {
    margin-top: ${({ theme }) => themeSpace(theme, 'xxl')};
  }
`

export const StoryPhoto = styled.figure`
  grid-column: 9 / 13;
  margin: 0;
  aspect-ratio: 3 / 4;
  overflow: hidden;
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  border-radius: ${({ theme }) => themeRadius(theme, 'lg')};
  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  @media ${phone} {
    margin-top: ${({ theme }) => themeSpace(theme, 'xxl')};
  }
`

// ---- the four features -----------------------------------------------------------

export const FeaturesHead = styled.div`
  ${row}
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'lg')} ${({ theme }) => themeSpace(theme, 'xxl')};
  margin-bottom: ${({ theme }) => themeSpace(theme, 'xxxl')};
  @media ${phone} {
    margin-bottom: ${({ theme }) => themeSpace(theme, 'xxl')};
  }
`

export const Feature = styled.article`
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  column-gap: var(--m-gap);
  align-items: center;
  & + & {
    margin-top: calc(${({ theme }) => themeSpace(theme, 'xxxl')} * 2);
  }
  @media ${phone} {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    & + & {
      margin-top: ${({ theme }) => themeSpace(theme, 'xxxl')};
    }
  }
`

export const FeatureMedia = styled.figure`
  position: relative;
  grid-column: 1 / 8;
  grid-row: 1;
  margin: 0;
  margin-inline-start: var(--m-bleed);
  aspect-ratio: 4 / 3;
  overflow: hidden;
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  border-start-end-radius: ${({ theme }) => themeRadius(theme, 'lg')};
  border-end-end-radius: ${({ theme }) => themeRadius(theme, 'lg')};
  /* the studio shots are square with a mark in the top corner: a 4:3 crop from the bottom keeps the dish */
  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: 50% 92%;
  }
  [data-even='true'] > & {
    grid-column: 6 / 13;
    margin-inline: 0 var(--m-bleed);
    border-radius: 0;
    border-start-start-radius: ${({ theme }) => themeRadius(theme, 'lg')};
    border-end-start-radius: ${({ theme }) => themeRadius(theme, 'lg')};
  }
  @media ${phone} {
    order: 0;
    margin-inline: var(--m-bleed);
    border-radius: 0;
    [data-even='true'] > & {
      margin-inline: var(--m-bleed);
      border-radius: 0;
    }
  }
`

// without a photo (or one that does not load) the dish is set in type
export const FeatureFallback = styled.span`
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  padding: ${({ theme }) => themeSpace(theme, 'xxl')};
  ${({ theme }) => face(theme)}
  font-size: ${({ theme }) => size(theme, 'display', 1.6)};
  line-height: 1.05;
  text-align: center;
  text-wrap: balance;
  color: ${({ theme }) => themeColor(theme, 'primary_text')};
`

export const FeatureText = styled.div`
  grid-column: 8 / 13;
  grid-row: 1;
  min-width: 0;
  padding-inline-start: ${({ theme }) => themeSpace(theme, 'xl')};
  [data-even='true'] > & {
    grid-column: 1 / 6;
    padding-inline: 0 ${({ theme }) => themeSpace(theme, 'xl')};
  }
  @media ${phone} {
    padding: ${({ theme }) => themeSpace(theme, 'xl')} 0 0;
    [data-even='true'] > & {
      padding: ${({ theme }) => themeSpace(theme, 'xl')} 0 0;
    }
  }
`

export const FeatureName = styled.h3`
  margin: 0;
  ${({ theme }) => headingFace(theme)}
  font-size: ${({ theme, $long }) => size(theme, 'display', $long ? 1.05 : 1.35)};
  line-height: 1.02;
  text-wrap: balance;
  overflow-wrap: anywhere;
  @media ${phone} {
    font-size: ${({ theme, $long }) => ($long ? size(theme, 'h1') : size(theme, 'display'))};
  }
`

export const FeatureSub = styled.p`
  margin: ${({ theme }) => themeSpace(theme, 'sm')} 0 0;
  font-family: ${({ theme }) => themeTextParts(theme, 'h3')['font-family']};
  font-size: ${({ theme }) => size(theme, 'h3')};
  color: var(--m-muted);
`

export const FeatureNative = styled.span`
  display: block;
  margin-top: ${({ theme }) => themeSpace(theme, 'md')};
  font-size: ${({ theme }) => size(theme, 'h4')};
  color: var(--m-muted);
`

export const FeatureDescription = styled.p`
  margin: ${({ theme }) => themeSpace(theme, 'xl')} 0 0;
  max-width: ${measure(40)};
  font-size: ${({ theme }) => size(theme, 'body_lg', 1.1)};
  line-height: 1.62;
  text-wrap: pretty;
  @media ${phone} {
    margin-top: ${({ theme }) => themeSpace(theme, 'lg')};
    font-size: ${({ theme }) => size(theme, 'body_lg')};
  }
`

export const Buy = styled.div`
  ${row}
  gap: ${({ theme }) => themeSpace(theme, 'lg')} ${({ theme }) => themeSpace(theme, 'xl')};
  margin-top: ${({ theme }) => themeSpace(theme, 'xl')};
`

export const BuyPrice = styled.span`
  ${({ theme }) => face(theme)}
  font-size: ${({ theme }) => size(theme, 'h2', 1.15)};
  ${tabular}
`

// ---- the menu, as a printed card -------------------------------------------------

export const MenuHead = styled.div`
  ${row}
  align-items: flex-end;
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  margin-bottom: ${({ theme }) => themeSpace(theme, 'xxl')};
  @media ${phone} {
    margin-bottom: ${({ theme }) => themeSpace(theme, 'md')};
  }
`

export const MenuList = styled.ul`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: calc(var(--m-gap) * 3);
  margin: 0;
  padding: 0;
  list-style: none;
  @media ${phone} {
    grid-template-columns: minmax(0, 1fr);
  }
`

export const CategoryLink = styled.a`
  display: block;
  padding-block: ${({ theme }) => themeSpace(theme, 'xl')};
  color: inherit;
  text-decoration: none;
  &:hover [data-name] {
    text-decoration: underline;
  }
  @media ${phone} {
    padding-block: ${({ theme }) => themeSpace(theme, 'lg')};
  }
`

export const CategoryRow = styled.span`
  display: flex;
  align-items: baseline;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  @media ${phone} {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    column-gap: ${({ theme }) => themeSpace(theme, 'lg')};
  }
`

export const CategoryTitle = styled.span`
  display: inline-flex;
  flex-wrap: wrap;
  align-items: baseline;
  column-gap: ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;
`

export const CategoryName = styled.span`
  ${({ theme }) => face(theme)}
  font-size: ${({ theme }) => size(theme, 'h1')};
  line-height: 1.1;
  letter-spacing: ${({ theme }) => tracking(theme, 0.5)};
  text-underline-offset: 0.14em;
  text-decoration-thickness: ${({ theme }) => themeBorderWidth(theme, 'thick')};
  overflow-wrap: anywhere;
  @media ${phone} {
    font-size: ${({ theme }) => size(theme, 'h2')};
  }
`

export const CategoryNative = styled.span`
  font-size: ${({ theme }) => size(theme, 'h4')};
  color: var(--m-muted);
  white-space: nowrap;
  @media ${phone} {
    font-size: ${({ theme }) => size(theme, 'body')};
  }
`

// the dotted leader from the name to its price, as on a printed card
export const Leader = styled.span`
  flex: 1 1 auto;
  min-width: ${({ theme }) => themeSpace(theme, 'xl')};
  align-self: flex-end;
  margin-bottom: 0.4em;
  border-bottom: ${({ theme }) => themeBorderWidth(theme, 'thick')} dotted ${({ theme }) => themeColor(theme, 'border_strong')};
  @media ${phone} {
    display: none;
  }
`

export const CategoryPrice = styled.span`
  white-space: nowrap;
  font-size: ${({ theme }) => size(theme, 'h4')};
  font-weight: 600;
  ${tabular}
  @media ${phone} {
    font-size: ${({ theme }) => size(theme, 'body_lg')};
  }
`

export const From = styled.span`
  font-weight: 400;
  color: var(--m-muted);
`

export const CategoryDishes = styled.span`
  display: block;
  margin-top: ${({ theme }) => themeSpace(theme, 'sm')};
  max-width: ${measure(52)};
  font-size: ${({ theme }) => size(theme, 'body_lg')};
  line-height: 1.5;
  color: var(--m-muted);
  @media ${phone} {
    font-size: ${({ theme }) => size(theme, 'body')};
  }
`

// ---- the photos ---------------------------------------------------------------------

export const GalleryHead = styled.div`
  margin-bottom: ${({ theme }) => themeSpace(theme, 'xxl')};
`

export const GalleryGrid = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1.6fr) repeat(var(--cols), minmax(0, 1fr));
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  padding-inline: var(--m-gutter);
  /* a single photo has the whole row, no empty column beside it */
  &[data-count='1'] {
    grid-template-columns: minmax(0, 1fr);
  }
  @media ${phone} {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: ${({ theme }) => themeSpace(theme, 'xs')};
    padding-inline: 0;
  }
`

export const GalleryItem = styled.figure`
  margin: 0;
  overflow: hidden;
  grid-column: span var(--span-wide, 1);
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  border-radius: ${({ theme }) => themeRadius(theme, 'sm')};
  img {
    display: block;
    width: 100%;
    height: 100%;
    aspect-ratio: 3 / 4;
    object-fit: cover;
  }
  &[data-lead='true'] {
    grid-row: span var(--rows);
    grid-column: auto;
    img {
      aspect-ratio: auto;
    }
  }
  [data-count='1'] > &[data-lead='true'] img {
    aspect-ratio: 16 / 9;
  }
  @media ${phone} {
    grid-column: span var(--span-narrow, 1);
    border-radius: 0;
    &[data-lead='true'] {
      grid-row: auto;
      grid-column: span 2;
      img {
        aspect-ratio: 4 / 5;
      }
    }
    &[data-wide-last='true'] img {
      aspect-ratio: 4 / 3;
    }
  }
`

// ---- reviews ----------------------------------------------------------------------

export const ReviewsGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  column-gap: var(--m-gap);
  align-items: start;
  @media ${phone} {
    display: flex;
    flex-direction: column;
  }
`

export const ReviewsHead = styled.div`
  grid-column: 1 / 5;
  p {
    margin-top: ${({ theme }) => themeSpace(theme, 'lg')};
    font-size: ${({ theme }) => size(theme, 'body_lg')};
  }
`

export const ReviewsQuotes = styled.div`
  grid-column: 5 / 13;
  @media ${phone} {
    margin-top: ${({ theme }) => themeSpace(theme, 'xl')};
  }
`

export const Quote = styled.figure`
  margin: 0;
  blockquote {
    margin: 0;
  }
  p {
    margin: 0;
    font-size: ${({ theme }) => size(theme, 'h4')};
    line-height: 1.5;
  }
  figcaption {
    margin-top: ${({ theme }) => themeSpace(theme, 'sm')};
    color: var(--m-muted);
  }
  &[data-lead='true'] p {
    ${({ theme }) => face(theme)}
    font-size: ${({ theme }) => size(theme, 'display', 1.1)};
    line-height: 1.2;
    letter-spacing: ${({ theme }) => tracking(theme, 0.5)};
    text-wrap: pretty;
    @media ${phone} {
      font-size: ${({ theme }) => size(theme, 'h1')};
    }
  }
`

export const MoreQuotes = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--m-gap);
  margin-top: ${({ theme }) => themeSpace(theme, 'xxxl')};
  padding-top: ${({ theme }) => themeSpace(theme, 'xl')};
  border-top: ${({ theme }) => themeBorderWidth(theme, 'thin')} ${({ theme }) => themeBorderStyle(theme)} var(--m-line);
  @media ${phone} {
    grid-template-columns: minmax(0, 1fr);
    margin-top: ${({ theme }) => themeSpace(theme, 'xl')};
  }
`

// ---- the poster: find us and our locations ----------------------------------------

export const PosterTitle = styled.h2`
  margin: 0 0 ${({ theme }) => themeSpace(theme, 'xl')};
  ${({ theme }) => face(theme)}
  font-size: ${({ theme }) => size(theme, 'h1')};
  letter-spacing: ${({ theme }) => tracking(theme, 0.3)};
  @media ${phone} {
    font-size: ${({ theme }) => size(theme, 'h2')};
    margin-bottom: ${({ theme }) => themeSpace(theme, 'lg')};
  }
`

export const PosterDays = styled.p`
  margin: ${({ theme }) => themeSpace(theme, 'lg')} 0 0;
  ${({ theme }) => face(theme)}
  font-size: ${({ theme }) => size(theme, 'display', 1.1)};
  color: var(--m-muted);
  @media ${phone} {
    font-size: ${({ theme }) => size(theme, 'h1')};
  }
`

export const PosterRows = styled.dl`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  margin: 0;
  div {
    ${row}
    align-items: baseline;
    gap: ${({ theme }) => themeSpace(theme, 'xl')};
    ${({ theme }) => face(theme)}
    font-size: ${({ theme }) => size(theme, 'display')};
    @media ${phone} {
      font-size: ${({ theme }) => size(theme, 'h2')};
      /* every row is the day beside its hours, whatever its length */
      display: grid;
      grid-template-columns: minmax(0, 6.5em) minmax(0, 1fr);
      gap: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => themeSpace(theme, 'md')};
    }
  }
  dt {
    min-width: 0;
    @media (min-width: 40rem) { min-width: 7em; }
    color: var(--m-muted);
  }
  dd {
    margin: 0;
  }
`

export const PosterGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  column-gap: var(--m-gap);
  row-gap: ${({ theme }) => themeSpace(theme, 'xxl')};
  margin-top: ${({ theme }) => themeSpace(theme, 'xxxl')};
  padding-top: ${({ theme }) => themeSpace(theme, 'xxl')};
  border-top: ${({ theme }) => themeBorderWidth(theme, 'thin')} ${({ theme }) => themeBorderStyle(theme)} var(--m-line);
  @media ${phone} {
    display: flex;
    flex-direction: column;
    margin-top: ${({ theme }) => themeSpace(theme, 'xxl')};
  }
`

export const PosterAddress = styled.address`
  grid-column: 1 / 6;
  font-style: normal;
  font-family: ${({ theme }) => themeTextParts(theme, 'h2')['font-family']};
  font-size: ${({ theme }) => size(theme, 'h2', 1.15)};
  line-height: 1.3;
  @media ${phone} {
    font-size: ${({ theme }) => size(theme, 'h3')};
  }
`

export const PosterActions = styled.div`
  grid-column: 7 / 13;
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'xl')};
  align-content: start;
`

export const ServicesList = styled.ul`
  ${row}
  margin: 0;
  padding: 0;
  list-style: none;
  gap: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => themeSpace(theme, 'xl')};
  color: var(--m-muted);
  font-size: ${({ theme }) => size(theme, 'body_lg')};
  b {
    color: ${({ theme }) => onInk(theme)};
    font-weight: 600;
  }
`

export const Stores = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;
`

export const StoreRow = styled.li`
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  column-gap: var(--m-gap);
  row-gap: ${({ theme }) => themeSpace(theme, 'md')};
  align-items: center;
  padding-block: ${({ theme }) => themeSpace(theme, 'xl')};
  border-top: ${({ theme }) => themeBorderWidth(theme, 'thin')} ${({ theme }) => themeBorderStyle(theme)} var(--m-line);
  &:last-child {
    border-bottom: ${({ theme }) => themeBorderWidth(theme, 'thin')} ${({ theme }) => themeBorderStyle(theme)} var(--m-line);
  }
  @media ${phone} {
    display: flex;
    flex-direction: column;
    align-items: stretch;
  }
`

export const StoreName = styled.h3`
  grid-column: 1 / 6;
  margin: 0;
  ${({ theme }) => face(theme)}
  font-size: ${({ theme }) => size(theme, 'display', 1.1)};
  line-height: 1.05;
  overflow-wrap: anywhere;
  text-wrap: balance;
  @media ${phone} {
    font-size: ${({ theme }) => size(theme, 'h1')};
  }
`

export const StoreDetails = styled.div`
  grid-column: 6 / 10;
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  min-width: 0;
  address {
    font-style: normal;
    color: var(--m-muted);
  }
  p {
    margin: 0;
  }
`

export const StoreAction = styled.div`
  grid-column: 10 / 13;
  justify-self: end;
  @media ${phone} {
    justify-self: stretch;
  }
`

// ---- footer ------------------------------------------------------------------------

export const Foot = styled.footer`
  container-type: inline-size;
  box-sizing: border-box;
  overflow-x: clip;
  --m-gutter: ${({ theme }) => pageGutter(theme)}px;
  --m-wrap: ${({ theme }) => wrap(theme)};
  --m-gap: ${({ theme }) => themeSpace(theme, 'xl')};
  ${({ theme }) => themePart(theme, 'footer', { background: 'base.background', color: 'base.color', text: 'base.text', 'border-top': 'base.border_top' })}
  padding-block: calc(${({ theme }) => themeSpace(theme, 'xxxl')} * 1.75) ${({ theme }) => themeSpace(theme, 'xxl')};
  a,
  a:visited {
    ${({ theme }) => themePart(theme, 'footer', { color: 'base.link' })}
  }
`

export const FootName = styled.p`
  margin: 0 0 ${({ theme }) => themeSpace(theme, 'xxxl')};
  ${({ theme }) => headingFace(theme)}
  font-size: ${({ theme }) => size(theme, 'display', 2)};
  line-height: 0.95;
  text-wrap: balance;
  overflow-wrap: anywhere;
  @media ${phone} {
    font-size: ${({ theme }) => size(theme, 'display', 1.3)};
    margin-bottom: ${({ theme }) => themeSpace(theme, 'xxl')};
  }
`

// the native part of the name, small on the line of the Latin one ("Demo Kitchen 一鍋"), horizontal; it does not break inside
export const FootNative = styled.span`
  display: inline-block;
  margin-inline-start: 0.12em;
  font-size: 0.3em;
  line-height: 1;
  font-weight: inherit;
  letter-spacing: 0.04em;
  white-space: nowrap;
`

export const FootColumns = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(${({ theme }) => themeMedia(theme, '3xl')}, 1fr));
  gap: ${({ theme }) => themeSpace(theme, 'xl')} var(--m-gap);
  p,
  address {
    margin: 0;
    font-style: normal;
    line-height: 1.6;
  }
  p + p {
    margin-top: ${({ theme }) => themeSpace(theme, 'sm')};
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
  }
  a {
    display: inline-flex;
    align-items: center;
    /* the row of a link is close to a line of text (the hours, the address), still a target of 32 px or more */
    min-height: ${({ theme }) => themeSpace(theme, 'xxl')};
    text-underline-offset: 0.22em;
  }
`

export const FootHeading = styled.h2`
  margin: 0 0 ${({ theme }) => themeSpace(theme, 'md')};
  ${({ theme }) => face(theme)}
  font-size: ${({ theme }) => size(theme, 'h4')};
`

export const FootBase = styled.div`
  ${row}
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  margin-top: ${({ theme }) => themeSpace(theme, 'xxxl')};
  padding-top: ${({ theme }) => themeSpace(theme, 'lg')};
  border-top: ${({ theme }) => themeBorderWidth(theme, 'thin')} ${({ theme }) => themeBorderStyle(theme)} ${({ theme }) => themeColor(theme, 'border')};
  p {
    margin: 0;
  }
`

// the site's own footer content (footer page or footer_html, its legal links) under the columns
export const SiteContent = styled.div`
  margin-top: ${({ theme }) => themeSpace(theme, 'xl')};
  &:empty {
    display: none;
  }
`

// the FAQ's questions under its headline
export const FaqBody = styled.div`
  margin-top: ${({ theme }) => themeSpace(theme, 'xxl')};
`
