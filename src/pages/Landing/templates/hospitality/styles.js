import styled, { css } from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { MOBILE_WEB_MAX_WIDTH } from '~/utils/themeCss'
import { motionCss } from '~/utils/themeMotion'
import { pageGutter, themeBorderStyle, themeBorderWidth, themeMedia, themeRadius, themeSpace, themeText, themeTextParts } from '~/utils/themeTokens'
import { HEADER_LAYER } from '~ui/src/components/Header/styles'
import { CONTENT_WIDTH, PAGE_WIDTH } from '../../contentWidth'
import { BAR_HEIGHT } from '../editorial/styles'
import { touchTarget } from '../shared/touchStyles'

// The "Hospitality" home of a franchise : a clean, roomy page of white bands with the brand's photos, the theme's
// heading font for the headlines over its body font, and the accent only on the buttons. Every value is the theme's: color from its
// tokens (paper `background`, quiet band `surface_alt`, ink `text`), space from its steps, type from its heading and body styles.
// The only numbers here are proportions of the layout.

const phone = `(width < ${MOBILE_WEB_MAX_WIDTH}px)`
const tablet = `(width < ${MOBILE_WEB_MAX_WIDTH * 1.5}px)`
export const media = (theme, factor) => `calc(${themeMedia(theme, '5xl')} * ${factor})`
export const hairline = (theme) => css`${themeBorderWidth(theme, 'thin')} ${themeBorderStyle(theme)} ${themeColor(theme, 'border')}`
export const emphasis = (theme) => themeText(theme, 'label', { props: ['weight'] })
// the headlines: the theme's heading font at its display weight, sized as a share of the viewport between two multiples of the display size
const size = (theme, factor) => `calc(${themeTextParts(theme, 'display')['font-size']} * ${factor})`
export const headline = (theme, min, vw, max) => css`
  ${themeText(theme, 'display', { props: ['family', 'weight'] })}
  font-size: clamp(${size(theme, min)}, ${vw}vw, ${size(theme, max)});
  line-height: 1.15;
`

// ---- the utility bar and the header ----------------------------------------------------

export const Util = styled.div`
  box-sizing: border-box;
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  padding-inline: ${({ theme }) => pageGutter(theme)}px;
  ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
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
`

export const UtilLink = styled.a`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  padding-block: ${({ theme }) => themeSpace(theme, 'xs')};
  color: inherit;
  text-decoration: none;
  ${({ theme }) => emphasis(theme)}
  &:visited { color: inherit; }
  &:hover { text-decoration: underline; }
  ${touchTarget}
`

export const Top = styled.header`
  position: sticky;
  top: 0;
  z-index: ${HEADER_LAYER};
  box-sizing: border-box;
  display: flex;
  align-items: center;
  background: ${({ theme }) => themeColor(theme, 'background')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  border-bottom: ${({ theme }) => hairline(theme)};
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

export const Links = styled.nav`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'xl')};
  margin-inline-end: auto;
  @media ${tablet} { display: none; }
`

export const LinkItem = styled.a`
  color: inherit;
  text-decoration: none;
  padding-block: ${({ theme }) => themeSpace(theme, 'sm')};
  border-bottom: ${({ theme }) => themeBorderWidth(theme, 'thick')} ${({ theme }) => themeBorderStyle(theme)} transparent;
  ${({ theme }) => emphasis(theme)}
  &:visited { color: inherit; }
  &:hover { border-bottom-color: ${({ theme }) => themeColor(theme, 'text')}; }
`

// ---- the hero ---------------------------------------------------------------------------

export const Hero = styled.section`
  position: relative;
  box-sizing: border-box;
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
`

export const Stage = styled.div`
  position: relative;
  overflow: hidden;
  height: min(64vh, ${({ theme }) => media(theme, 2)});
  height: min(64svh, ${({ theme }) => media(theme, 2)});
  @media ${phone} { height: ${({ theme }) => media(theme, 1.2)}; }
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

export const Panel = styled.div`
  position: absolute;
  inset-inline-start: max(${({ theme }) => pageGutter(theme)}px, calc((100% - ${PAGE_WIDTH}) / 2));
  bottom: ${({ theme }) => themeSpace(theme, 'xxxl')};
  box-sizing: border-box;
  width: min(calc(${CONTENT_WIDTH} * 0.68), calc(100% - ${({ theme }) => pageGutter(theme)}px * 2));
  padding: ${({ theme }) => themeSpace(theme, 'xxl')};
  background: ${({ theme }) => themeColor(theme, 'background')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  @media ${phone} {
    position: static;
    width: 100%;
    padding: ${({ theme }) => themeSpace(theme, 'xl')} ${({ theme }) => pageGutter(theme)}px;
    border-radius: 0;
  }
`

export const PanelTitle = styled.h1`
  margin: 0;
  ${({ theme }) => headline(theme, 0.9, 3.4, 1.3)}
  overflow-wrap: anywhere;
`

export const PanelLine = styled.p`
  margin: ${({ theme }) => themeSpace(theme, 'md')} 0 ${({ theme }) => themeSpace(theme, 'xl')};
  max-width: 46ch;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'body_lg')}
`

// three equal buttons (two, or one, when the project takes fewer order types)
export const Actions = styled.div`
  display: grid;
  grid-template-columns: repeat(${({ $count }) => $count}, minmax(0, 1fr));
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  @media ${phone} { grid-template-columns: minmax(0, 1fr); }
  > * { white-space: nowrap; }
`

export const Controls = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  margin-top: ${({ theme }) => themeSpace(theme, 'lg')};
`

export const Dots = styled.div`
  display: flex;
  align-items: center;
`

// the bar of a slide indicator, inside the base button that gives it its touch-sized frame
export const Dot = styled.span`
  display: block;
  width: ${({ theme }) => themeSpace(theme, 'xl')};
  height: ${({ theme }) => themeSpace(theme, 'xs')};
  border-radius: ${({ theme }) => themeRadius(theme, 'full')};
  background: ${({ theme, $on }) => themeColor(theme, $on ? 'text' : 'border_strong')};
`

// ---- the bands --------------------------------------------------------------------------

export const Band = styled.section`
  box-sizing: border-box;
  background: ${({ theme, $tone }) => themeColor(theme, $tone === 'grey' ? 'surface_alt' : 'background')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => themeText(theme, 'body_lg')}
  padding: calc(${({ theme }) => themeSpace(theme, 'xxxl')} * 2) ${({ theme }) => pageGutter(theme)}px;
  @media ${phone} { padding-block: ${({ theme }) => themeSpace(theme, 'xxxl')}; }
`

export const Wrap = styled.div`
  box-sizing: border-box;
  width: 100%;
  max-width: ${PAGE_WIDTH};
  margin-inline: auto;
`

export const Title = styled.h2`
  margin: 0;
  ${({ theme }) => headline(theme, 0.8, 2.8, 1.1)}
  overflow-wrap: anywhere;
`

export const Lede = styled.p`
  margin: ${({ theme }) => themeSpace(theme, 'md')} 0 ${({ theme }) => themeSpace(theme, 'xl')};
  max-width: 42ch;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
`

export const Row = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
`

// the menu: the title and a line on the left, the categories as text in columns on the right
export const MenuGrid = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.4fr);
  gap: ${({ theme }) => themeSpace(theme, 'xxxl')};
  align-items: start;
  @media ${tablet} { grid-template-columns: minmax(0, 1fr); gap: ${({ theme }) => themeSpace(theme, 'xl')}; }
`

export const Cats = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;
  /* a grid of fixed columns (the rows line up across them; text columns filled one after the other left ragged ends) */
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  column-gap: ${({ theme }) => themeSpace(theme, 'xl')};
  @media ${tablet} { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  @media ${phone} { grid-template-columns: minmax(0, 1fr); }
  > li {
    border-bottom: ${({ theme }) => hairline(theme)};
  }
`

export const Cat = styled.a`
  display: block;
  padding: ${({ theme }) => themeSpace(theme, 'md')} ${({ theme }) => themeSpace(theme, 'xs')};
  color: inherit;
  text-decoration: none;
  overflow-wrap: anywhere;
  ${({ theme }) => emphasis(theme)}
  &:visited { color: inherit; }
  &:hover { text-decoration: underline; text-underline-offset: ${({ theme }) => themeSpace(theme, 'xxs')}; }
`

// the story: one centered paragraph
export const StoryIn = styled.div`
  max-width: calc(${CONTENT_WIDTH} * 0.85);
  /* on the page's column and at its start, like every other band (it was a centered island) */
  margin-inline: 0;
  text-align: start;
  p {
    max-width: 56ch;
    margin: ${({ theme }) => themeSpace(theme, 'lg')} 0 0;
    /* the page's text: the muted gray did not reach 4.5:1 on every band tone */
    color: ${({ theme }) => themeColor(theme, 'text')};
  }
`

// rewards and eGift: copy on one side, a photo (or the drawn card) on the other
export const Split = styled.div`
  display: grid;
  grid-template-columns: ${({ $media }) => ($media ? 'minmax(0, 1fr) minmax(0, 1fr)' : 'minmax(0, 1fr)')};
  gap: ${({ theme }) => themeSpace(theme, 'xxxl')};
  align-items: center;
  @media ${tablet} { grid-template-columns: minmax(0, 1fr); gap: ${({ theme }) => themeSpace(theme, 'xl')}; }
`

export const Photo = styled.div`
  aspect-ratio: 5 / 4;
  overflow: hidden;
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  img { display: block; width: 100%; height: 100%; object-fit: cover; }
`

// the gift card, drawn: the brand's name in the heading font on the warm token, with two bands along its edge
export const GiftCard = styled.div`
  position: relative;
  box-sizing: border-box;
  display: flex;
  align-items: end;
  aspect-ratio: 8 / 5;
  width: 100%;
  max-width: calc(${CONTENT_WIDTH} * 0.5);
  overflow: hidden;
  padding: ${({ theme }) => themeSpace(theme, 'xl')};
  background: ${({ theme }) => themeColor(theme, 'warning')};
  color: ${({ theme }) => themeColor(theme, 'on_warning')};
  border-radius: ${({ theme }) => themeRadius(theme, 'xl')};
  ${({ theme }) => headline(theme, 0.8, 2.8, 1.1)}
  &::before {
    content: '';
    position: absolute;
    inset-block: 0;
    inset-inline-end: ${({ theme }) => themeSpace(theme, 'xl')};
    width: ${({ theme }) => themeSpace(theme, 'xl')};
    background: ${({ theme }) => themeColor(theme, 'on_warning')};
    opacity: 0.12;
  }
  span { position: relative; overflow-wrap: anywhere; }
`

// ---- catering ---------------------------------------------------------------------------

export const Head = styled.div`
  max-width: calc(${CONTENT_WIDTH} * 0.7);
  margin-bottom: ${({ theme }) => themeSpace(theme, 'xxl')};
`

export const Trays = styled.div`
  display: grid;
  grid-template-columns: ${({ $count }) => ({ 1: `minmax(0, calc(${CONTENT_WIDTH} * 0.7))`, 2: 'minmax(0, 1.25fr) minmax(0, 1fr)' }[$count] || 'minmax(0, 1.25fr) minmax(0, 1fr) minmax(0, 1fr)')};
  gap: ${({ theme }) => themeSpace(theme, 'xl')};
  align-items: end;
  margin-bottom: ${({ theme }) => themeSpace(theme, 'xxl')};
  @media ${tablet} { grid-template-columns: minmax(0, 1fr); }
`

export const TrayPic = styled.div`
  display: grid;
  place-items: center;
  aspect-ratio: ${({ $empty }) => ($empty ? '16 / 5' : '16 / 10')};
  overflow: hidden;
  background: ${({ theme }) => themeColor(theme, 'border')};
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  img { display: block; width: 100%; height: 100%; object-fit: cover; }
`

export const TrayName = styled.h3`
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  margin: ${({ theme }) => themeSpace(theme, 'lg')} 0 ${({ theme }) => themeSpace(theme, 'xs')};
  ${({ theme }) => themeText(theme, 'h3')}
  span { min-width: 0; overflow-wrap: anywhere; }
  em {
    font-style: normal;
    white-space: nowrap;
    ${({ theme }) => themeText(theme, 'label', { props: ['family', 'weight'] })}
  }
`

export const TrayText = styled.p`
  margin: 0;
  max-width: 48ch;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
`

// ---- find a location -----------------------------------------------------------------------

export const FindBox = styled.div`
  box-sizing: border-box;
  display: grid;
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.2fr);
  gap: ${({ theme }) => themeSpace(theme, 'xxxl')};
  padding: ${({ theme }) => themeSpace(theme, 'xxxl')};
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  border-radius: ${({ theme }) => themeRadius(theme, 'lg')};
  @media ${tablet} { grid-template-columns: minmax(0, 1fr); gap: ${({ theme }) => themeSpace(theme, 'xl')}; }
  @media ${phone} { padding: ${({ theme }) => themeSpace(theme, 'xl')} ${({ theme }) => themeSpace(theme, 'lg')}; }
`

export const Field = styled.form`
  display: flex;
  align-items: stretch;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  margin-bottom: ${({ theme }) => themeSpace(theme, 'sm')};
  > :first-child { flex: 1; min-width: 0; }
  @media ${phone} { flex-direction: column; }
`

export const Results = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;
`

export const Result = styled.li`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: ${({ theme }) => themeSpace(theme, 'xxs')} ${({ theme }) => themeSpace(theme, 'lg')};
  padding-block: ${({ theme }) => themeSpace(theme, 'lg')};
  border-top: ${({ theme }) => hairline(theme)};
  &:first-child { border-top: 0; padding-top: 0; }
  h3 { margin: 0; ${({ theme }) => themeText(theme, 'h3')} }
  address {
    font-style: normal;
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })}
  }
  > :last-child { grid-row: 1 / 4; grid-column: 2; align-self: center; }
  @media ${phone} {
    grid-template-columns: minmax(0, 1fr);
    > :last-child { grid-row: auto; grid-column: auto; justify-self: start; margin-top: ${({ theme }) => themeSpace(theme, 'sm')}; }
  }
`

export const Status = styled.span`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
  ${({ theme }) => emphasis(theme)}
`

export const SeeAll = styled.a`
  display: inline-block;
  margin-top: ${({ theme }) => themeSpace(theme, 'md')};
  color: inherit;
  ${({ theme }) => emphasis(theme)}
  &:visited { color: inherit; }
  ${touchTarget}
`
