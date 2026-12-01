import styled, { css } from 'styled-components'
import { inkLine, inkSurface, onInk, themeColor, withAlpha } from '~/utils/themeColors'
import { MOBILE_WEB_MAX_WIDTH } from '~/utils/themeCss'
import { pageGutter, themeBorderStyle, themeBorderWidth, themeMedia, themeRadius, themeShadow, themeSpace, themeText, themeTextParts } from '~/utils/themeTokens'
import { PAGE_WIDTH } from '../../contentWidth'
import { capitals } from '../editorial/styles'
import { touchTarget } from '../shared/touchStyles'
import { legible } from '@orderingco/ordering-theme-engine/colors'

// The "Party Shoppe" home of a franchise : the logo's marquee world, with the theme's own palette (the accent for the
// red, `warning` for the mustard, `success` for the green, the inverse surface for the carbon, the alternate surface for the
// cream), heavy capitals for the headlines (the theme's `display` style) and tickets for the offers. Every value is the
// theme's: color from its tokens, space from its steps, type as multiples of the size of its `display` style; the only numbers
// here are proportions of the layout.

const phone = `(width < ${MOBILE_WEB_MAX_WIDTH}px)`
// the width at which the two-column bands stack
const tablet = `(width < ${MOBILE_WEB_MAX_WIDTH * 1.5}px)`

// a multiple of the theme's largest media box (`components.media`, `5xl`)
const media = (theme, factor) => `calc(${themeMedia(theme, '5xl')} * ${factor})`
// a size of a text style as CSS, times a factor
const size = (theme, style, factor) => `calc(${themeTextParts(theme, style)['font-size']} * ${factor})`
// a headline's size: its share of the viewport, held between two multiples of the display size
const fluid = (theme, min, vw, max) => `clamp(${size(theme, 'display', min)}, ${vw}vw, ${size(theme, 'display', max)})`
const emphasis = (theme) => themeText(theme, 'label', { props: ['weight'] })
const thick = (theme, color = 'text') => css`${themeBorderWidth(theme, 'thick')} ${themeBorderStyle(theme)} ${themeColor(theme, color)}`
const hairline = (theme, color = 'border') => css`${themeBorderWidth(theme, 'thin')} ${themeBorderStyle(theme)} ${themeColor(theme, color)}`

const TONES = (theme) => ({
  paper: { background: themeColor(theme, 'background'), color: themeColor(theme, 'text'), muted: themeColor(theme, 'text_muted') },
  cream: { background: themeColor(theme, 'surface_alt'), color: themeColor(theme, 'text'), muted: themeColor(theme, 'text_muted') },
  ink: { background: inkSurface(theme), color: onInk(theme), muted: withAlpha(onInk(theme), 0.74) },
  mustard: { background: themeColor(theme, 'warning'), color: themeColor(theme, 'on_warning'), muted: withAlpha(themeColor(theme, 'on_warning'), 0.78) }
})

// ---- bands ----------------------------------------------------------------------

export const Stripe = styled.div`
  height: ${({ theme }) => themeSpace(theme, 'sm')};
  background: repeating-linear-gradient(
    90deg,
    ${({ theme }) => themeColor(theme, 'primary')} 0 calc(${({ theme }) => themeSpace(theme, 'xxxl')} * 0.6),
    ${({ theme }) => themeColor(theme, 'warning')} calc(${({ theme }) => themeSpace(theme, 'xxxl')} * 0.6) calc(${({ theme }) => themeSpace(theme, 'xxxl')} * 1.2),
    ${({ theme }) => themeColor(theme, 'success')} calc(${({ theme }) => themeSpace(theme, 'xxxl')} * 1.2) calc(${({ theme }) => themeSpace(theme, 'xxxl')} * 1.8),
    ${({ theme }) => themeColor(theme, 'warning')} calc(${({ theme }) => themeSpace(theme, 'xxxl')} * 1.8) calc(${({ theme }) => themeSpace(theme, 'xxxl')} * 2.4)
  );
`

export const Band = styled.section`
  box-sizing: border-box;
  ${({ theme, $tone }) => $tone === 'ink' && inkLine(theme)}
  background: ${({ theme, $tone = 'paper' }) => TONES(theme)[$tone].background};
  color: ${({ theme, $tone = 'paper' }) => TONES(theme)[$tone].color};
  ${({ theme }) => themeText(theme, 'body_lg')}
  padding: calc(${({ theme }) => themeSpace(theme, 'xxxl')} * 1.6) ${({ theme }) => pageGutter(theme)}px;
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
  ${({ theme }) => capitals(theme)}
  font-size: ${({ theme }) => fluid(theme, 0.9, 4.4, 1.7)};
`

export const Lede = styled.p`
  margin: ${({ theme }) => themeSpace(theme, 'sm')} 0 0;
  max-width: 40ch;
  color: ${({ theme, $tone = 'paper' }) => TONES(theme)[$tone].muted};
`

// ---- the header -----------------------------------------------------------------

export const MiniStore = styled.a`
  display: block;
  text-align: end;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  text-decoration: none;
  ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
  &:visited { color: ${({ theme }) => themeColor(theme, 'text_muted')}; }
  b {
    display: block;
    color: ${({ theme }) => themeColor(theme, 'text')};
    ${({ theme }) => emphasis(theme)}
  }
  @media ${tablet} {
    display: none;
  }
`

export const NavCount = styled.small`
  margin-inline-start: ${({ theme }) => themeSpace(theme, 'xs')};
  color: ${({ theme }) => themeColor(theme, 'primary_text')};
`

// ---- the hero and the order panel ---------------------------------------------------------

export const Hero = styled.section`
  position: relative;
  overflow: hidden;
  box-sizing: border-box;
  background: ${({ theme }) => themeColor(theme, 'primary')};
  color: ${({ theme }) => themeColor(theme, 'on_primary')};
  padding: calc(${({ theme }) => themeSpace(theme, 'xxxl')} * 1.2) ${({ theme }) => pageGutter(theme)}px;
  @media ${phone} {
    padding-block: ${({ theme }) => themeSpace(theme, 'xxl')};
  }
`

export const HeroGrid = styled.div`
  box-sizing: border-box;
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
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

export const HeroTitle = styled.h1`
  margin: 0;
  ${({ theme }) => capitals(theme)}
  font-size: ${({ theme }) => fluid(theme, 1, 5.2, 2.2)};
  overflow-wrap: anywhere;
  /* the word's mustard is a line under it, not its color: mustard text on the coral hero is 1.8:1 */
  span {
    text-decoration: underline;
    text-decoration-color: ${({ theme }) => themeColor(theme, 'warning')};
    text-decoration-thickness: 0.08em;
    text-underline-offset: 0.12em;
  }
`

export const HeroLine = styled.p`
  margin: ${({ theme }) => themeSpace(theme, 'lg')} 0 0;
  max-width: 30ch;
  color: ${({ theme }) => themeColor(theme, 'on_primary')};
  font-size: ${({ theme }) => size(theme, 'body_lg', 1.15)};
`

export const Proof = styled.dl`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'xl')};
  margin: ${({ theme }) => themeSpace(theme, 'xl')} 0 0;
  /* a term is the label and its description the figure: the figure is read first */
  div { display: flex; flex-direction: column-reverse; }
  dt {
    color: ${({ theme }) => themeColor(theme, 'on_primary')};
    ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
  }
  dd {
    margin: 0;
    ${({ theme }) => capitals(theme)}
    font-size: ${({ theme }) => size(theme, 'display', 0.9)};
    font-variant-numeric: lining-nums tabular-nums;
  }
`

export const Panel = styled.div`
  box-sizing: border-box;
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  padding: ${({ theme }) => themeSpace(theme, 'xl')};
  background: ${({ theme }) => themeColor(theme, 'background')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  border-radius: ${({ theme }) => themeRadius(theme, 'xl')};
  box-shadow: ${({ theme }) => themeShadow(theme, 'lg')};
  @media ${phone} {
    padding: ${({ theme }) => themeSpace(theme, 'lg')};
  }
`

export const Stack = styled.div`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
`

export const PanelTitle = styled.h2`
  margin: 0;
  ${({ theme }) => capitals(theme)}
  font-size: ${({ theme }) => size(theme, 'display', 0.8)};
`

export const FieldLabel = styled.div`
  margin-bottom: ${({ theme }) => themeSpace(theme, 'xs')};
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line', 'weight'] })}
`

export const StorePick = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  padding: ${({ theme }) => themeSpace(theme, 'md')} ${({ theme }) => themeSpace(theme, 'lg')};
  border: ${({ theme }) => thick(theme)};
  border-radius: ${({ theme }) => themeRadius(theme, 'lg')};
  > :nth-child(2) { flex: 1; min-width: 0; }
  b { display: block; ${({ theme }) => emphasis(theme)} }
  small { color: ${({ theme }) => themeColor(theme, 'text_muted')}; ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })} }
`

export const Pin = styled.span`
  display: grid;
  place-items: center;
  flex: none;
  width: ${({ theme }) => themeSpace(theme, 'xxl')};
  aspect-ratio: 1;
  border-radius: 50%;
  background: ${({ theme }) => themeColor(theme, 'primary')};
  color: ${({ theme }) => themeColor(theme, 'on_primary')};
`

export const Near = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  margin-top: ${({ theme }) => themeSpace(theme, 'md')};
`

export const Fine = styled.p`
  margin: 0;
  text-align: center;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
`

// ---- the trio ----------------------------------------------------------------------

export const Trio = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr) minmax(0, 1fr);
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  @media ${tablet} {
    grid-template-columns: minmax(0, 1fr);
  }
`

export const Dish = styled.article`
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: ${({ theme }) => themeColor(theme, 'background')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  border-radius: ${({ theme }) => themeRadius(theme, 'lg')};
  img {
    display: block;
    width: 100%;
    aspect-ratio: 4 / 3;
    object-fit: cover;
  }
  /* the first is the big one: its photo takes the height the others' text needs */
  &:first-child img { flex: 1; min-height: ${({ theme }) => media(theme, 0.9)}; aspect-ratio: auto; }
  @media ${tablet} {
    &:first-child img { flex: none; min-height: 0; aspect-ratio: 4 / 3; }
  }
`

export const DishBody = styled.div`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  padding: ${({ theme }) => themeSpace(theme, 'lg')} ${({ theme }) => themeSpace(theme, 'xl')} ${({ theme }) => themeSpace(theme, 'xl')};
  /* the price is the last line and stays at the bottom of the card, whatever the text above it */
  flex: 1;
  align-content: start;
  > :last-child { align-self: end; margin-top: auto; }
  p { margin: 0; color: ${({ theme }) => themeColor(theme, 'text_muted')}; ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })} }
`

export const Kicker = styled.span`
  color: ${({ theme }) => themeColor(theme, 'primary_text')};
  ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line', 'weight'] })}
`

export const DishName = styled.h3`
  margin: 0;
  ${({ theme }) => capitals(theme)}
  font-size: ${({ theme }) => size(theme, 'display', 0.8)};
`

export const DishRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: ${({ theme }) => themeSpace(theme, 'xs')};
`

export const DishPrice = styled.span`
  ${({ theme }) => capitals(theme)}
  font-size: ${({ theme }) => size(theme, 'display', 0.75)};
  font-variant-numeric: lining-nums tabular-nums;
`

export const Cats = styled.nav`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  margin-top: ${({ theme }) => themeSpace(theme, 'xl')};
`

export const CatLink = styled.a`
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  min-height: ${({ theme }) => themeSpace(theme, 'xxxl')};
  padding-inline: ${({ theme }) => themeSpace(theme, 'md')};
  background: ${({ theme }) => themeColor(theme, 'background')};
  color: inherit;
  border: ${({ theme }) => hairline(theme)};
  border-radius: ${({ theme }) => themeRadius(theme, 'full')};
  text-decoration: none;
  ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line', 'weight'] })}
  &:visited { color: inherit; }
  &:hover { border-color: ${({ theme }) => themeColor(theme, 'text')}; }
`

// ---- the finder -------------------------------------------------------------------------

export const FinderGrid = styled.div`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'xl')};
  min-width: 0;
`

const onInkSurface = (theme) => withAlpha(onInk(theme), 0.1)

export const Search = styled.form`
  display: flex;
  align-items: stretch;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  max-width: 56ch;
  > :first-child { flex: 1; min-width: 0; }
`

// the counties one under the other, each across the band (its shops lay out in columns inside)
export const Counties = styled.div`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;
`

// "See all locations", in the head of the band: the page with the map
export const AllLink = styled.a`
  color: inherit;
  text-decoration: underline;
  text-underline-offset: ${({ theme }) => themeSpace(theme, 'xs')};
  ${({ theme }) => emphasis(theme)}
  &:visited { color: inherit; }
  ${touchTarget}
`

export const County = styled.details`
  padding: ${({ theme }) => themeSpace(theme, 'md')} ${({ theme }) => themeSpace(theme, 'lg')};
  background: ${({ theme }) => onInkSurface(theme)};
  border-radius: ${({ theme }) => themeRadius(theme, 'lg')};
  summary {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: ${({ theme }) => themeSpace(theme, 'sm')};
    cursor: pointer;
    list-style: none;
    &::-webkit-details-marker { display: none; }
    /* on a phone the name and its count are always one over the other: whether they fit one line depends on the county's name */
    @media ${phone} {
      flex-direction: column;
      align-items: flex-start;
      gap: ${({ theme }) => themeSpace(theme, 'xxs')};
    }
    b { ${({ theme }) => capitals(theme)} font-size: ${({ theme }) => size(theme, 'display', 0.65)}; }
    /* the count at body size (13-14 px, not the caption's 12) and, where nothing is open, the state's color rather than the accent */
    span { color: ${({ theme }) => legible(themeColor(theme, 'success'), inkSurface(theme), 6, 0.01) ?? themeColor(theme, 'success')}; ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })} ${({ theme }) => emphasis(theme)} }
    span[data-open='none'] { color: ${({ theme }) => withAlpha(onInk(theme), 0.74)}; }
  }
  ul {
    list-style: none;
    margin: ${({ theme }) => themeSpace(theme, 'md')} 0 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 38ch), 1fr));
    gap: ${({ theme }) => themeSpace(theme, 'xxs')} ${({ theme }) => themeSpace(theme, 'lg')};
    ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })}
  }
  li {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: ${({ theme }) => themeSpace(theme, 'xxs')} ${({ theme }) => themeSpace(theme, 'sm')};
    padding-block: ${({ theme }) => themeSpace(theme, 'xs')};
    border-bottom: ${({ theme }) => hairline(theme, 'border_strong')};
    &[aria-current='true'] { color: ${({ theme }) => themeColor(theme, 'warning')}; }
  }
  li small { margin-inline-start: ${({ theme }) => themeSpace(theme, 'sm')}; color: ${({ theme }) => themeColor(theme, 'warning')}; ${({ theme }) => emphasis(theme)} }
  li a { color: inherit; text-decoration: none; ${touchTarget} &:visited { color: inherit; } &:hover { text-decoration: underline; } }
  li em { display: inline-flex; align-items: center; flex: none; gap: ${({ theme }) => themeSpace(theme, 'xs')}; font-style: normal; color: ${({ theme }) => withAlpha(onInk(theme), 0.74)}; ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })} }
`

export const Empty = styled.p`
  margin: 0;
  color: ${({ theme }) => withAlpha(onInk(theme), 0.74)};
`

// ---- the party planner --------------------------------------------------------------------

export const PartyGrid = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
  gap: ${({ theme }) => themeSpace(theme, 'xxxl')};
  align-items: center;
  @media ${tablet} {
    grid-template-columns: minmax(0, 1fr);
    gap: ${({ theme }) => themeSpace(theme, 'xl')};
  }
`

export const PartyCopy = styled.div`
  display: grid;
  justify-items: start;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  p { margin: 0; max-width: 42ch; color: ${({ theme }) => themeColor(theme, 'text_muted')}; }
`

export const PartyTitle = styled.h2`
  margin: 0;
  ${({ theme }) => capitals(theme)}
  font-size: ${({ theme }) => fluid(theme, 1, 5, 2)};
`

export const Planner = styled.div`
  box-sizing: border-box;
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  padding: ${({ theme }) => themeSpace(theme, 'xl')};
  background: ${({ theme }) => themeColor(theme, 'background')};
  border: ${({ theme }) => thick(theme)};
  border-radius: ${({ theme }) => themeRadius(theme, 'xl')};
  @media ${phone} {
    padding: ${({ theme }) => themeSpace(theme, 'lg')};
  }
`

export const Count = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  output {
    min-width: 2ch;
    text-align: center;
    ${({ theme }) => capitals(theme)}
    font-size: ${({ theme }) => size(theme, 'display', 1.6)};
    font-variant-numeric: lining-nums tabular-nums;
  }
  small { color: ${({ theme }) => themeColor(theme, 'text_muted')}; ${({ theme }) => emphasis(theme)} }
`

export const Plan = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  li {
    display: grid;
    grid-template-columns: ${({ theme }) => themeSpace(theme, 'xxxl')} minmax(0, 1fr) auto;
    gap: ${({ theme }) => themeSpace(theme, 'md')};
    align-items: center;
    padding-top: ${({ theme }) => themeSpace(theme, 'md')};
    border-top: ${({ theme }) => hairline(theme)};
  }
  b { display: block; ${({ theme }) => emphasis(theme)} }
  small { color: ${({ theme }) => themeColor(theme, 'text_muted')}; ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })} }
  .price { ${({ theme }) => emphasis(theme)} font-variant-numeric: tabular-nums; }
`

// a dish's thumbnail, or, for one with no photo, a plain tile that says "a pack"
export const Thumb = styled.span`
  display: grid;
  place-items: center;
  box-sizing: border-box;
  aspect-ratio: 1;
  overflow: hidden;
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  background: ${({ theme }) => themeColor(theme, 'warning')};
  color: ${({ theme }) => themeColor(theme, 'on_warning')};
  img { display: block; width: 100%; height: 100%; object-fit: cover; }
`

export const PacksTitle = styled.h3`
  margin: 0;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line', 'weight'] })}
`

export const Total = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  strong {
    ${({ theme }) => capitals(theme)}
    font-size: ${({ theme }) => size(theme, 'display', 0.9)};
    font-variant-numeric: lining-nums tabular-nums;
  }
`

// ---- the story ---------------------------------------------------------------------------------

export const StoryGrid = styled.div`
  display: grid;
  grid-template-columns: ${({ $photo }) => ($photo ? 'minmax(0, 1fr) minmax(0, 1fr)' : 'minmax(0, 1fr)')};
  gap: ${({ theme }) => themeSpace(theme, 'xxxl')};
  align-items: center;
  @media ${tablet} {
    grid-template-columns: minmax(0, 1fr);
    gap: ${({ theme }) => themeSpace(theme, 'xl')};
  }
`

export const StoryPhoto = styled.img`
  display: block;
  width: 100%;
  aspect-ratio: 5 / 4;
  object-fit: cover;
  border-radius: ${({ theme }) => themeRadius(theme, 'xl')};
`

export const StoryTitle = styled.h2`
  margin: 0 0 ${({ theme }) => themeSpace(theme, 'lg')};
  ${({ theme }) => capitals(theme)}
  font-size: ${({ theme }) => fluid(theme, 1.2, 6.5, 2.6)};
  span { color: ${({ theme }) => themeColor(theme, 'primary_text')}; }
`

export const StoryText = styled.div`
  p {
    margin: 0 0 ${({ theme }) => themeSpace(theme, 'md')};
    max-width: 44ch;
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
  }
`

export const Facts = styled.dl`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(0, 1fr));
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  margin: ${({ theme }) => themeSpace(theme, 'xl')} 0 0;
  div {
    display: flex;
    flex-direction: column-reverse;
    justify-content: flex-end;
    padding-top: ${({ theme }) => themeSpace(theme, 'sm')};
    border-top: ${({ theme }) => thick(theme)};
  }
  dt { color: ${({ theme }) => themeColor(theme, 'text_muted')}; ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })} }
  dd { margin: 0; ${({ theme }) => capitals(theme)} font-size: ${({ theme }) => size(theme, 'display', 0.9)}; font-variant-numeric: lining-nums tabular-nums; }
`
