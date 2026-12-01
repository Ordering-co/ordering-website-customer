import styled from 'styled-components'
import { inkLine, inkSurface, onInk, themeColor, withAlpha } from '~/utils/themeColors'
import { MOBILE_WEB_MAX_WIDTH } from '~/utils/themeCss'
import { pageGutter, themeBorderStyle, themeBorderWidth, themeSpace, themeText, themeTextParts } from '~/utils/themeTokens'
import { HEADER_LAYER } from '~ui/src/components/Header/styles'
import { CONTENT_WIDTH, PAGE_WIDTH } from '../../Landing/contentWidth'
import { BAR_HEIGHT, capitals, sentence } from '../../Landing/templates/editorial/styles'
import { MAP_HEIGHT, MAP_WIDTH } from './dotMap'

// `/locations` of a franchise whose home is "Editorial" , in that home's look (templates/editorial/styles.js).
// Every value is the theme's; the only numbers here are proportions of the layout.

const phone = `(width < ${MOBILE_WEB_MAX_WIDTH}px)`
// under this width the list and the map stack, and nothing under the header sticks
const stacked = `(width < ${MOBILE_WEB_MAX_WIDTH * 1.5}px)`

const size = (theme, style, factor) => `calc(${themeTextParts(theme, style)['font-size']} * ${factor})`
const fluid = (theme, min, vw, max) => `clamp(${size(theme, 'display', min)}, ${vw}vw, ${size(theme, 'display', max)})`
const rule = (theme, width = 'thin', color = 'border_strong') => `${themeBorderWidth(theme, width)} ${themeBorderStyle(theme)} ${themeColor(theme, color)}`

export const Root = styled.div`
  box-sizing: border-box;
  *, *::before, *::after { box-sizing: border-box; }
  ${({ theme }) => themeText(theme, 'body')}
  background: ${({ theme }) => themeColor(theme, 'background')};
  color: ${({ theme }) => themeColor(theme, 'text')};
`

export const Gutter = styled.div`
  width: 100%;
  max-width: calc(${PAGE_WIDTH} + ${({ theme }) => pageGutter(theme) * 2}px);
  margin-inline: auto;
  padding-inline: ${({ theme }) => pageGutter(theme)}px;
`

// ---- the black band at the top ---------------------------------------------------

export const Hero = styled.div`
  background: ${({ theme }) => inkSurface(theme)};
  color: ${({ theme }) => onInk(theme)};
  ${({ theme }) => inkLine(theme)}
  padding-block: calc(${({ theme }) => themeSpace(theme, 'xxxl')} * 1.5);
`

export const HeroIn = styled(Gutter)`
  display: grid;
  grid-template-columns: ${({ $count }) => ($count ? 'auto minmax(0, 1fr)' : 'minmax(0, 1fr)')};
  align-items: end;
  gap: ${({ theme }) => themeSpace(theme, 'xl')};
  h1 {
    margin: 0;
    overflow-wrap: anywhere;
    text-wrap: balance;
    ${({ theme }) => capitals(theme)}
    font-size: ${({ theme }) => fluid(theme, 1.1, 7, 2.6)};
  }
  > div > p {
    margin: ${({ theme }) => themeSpace(theme, 'lg')} 0 0;
    max-width: 40ch;
    ${({ theme }) => themeText(theme, 'body_lg')}
  }
  @media ${phone} {
    grid-template-columns: minmax(0, 1fr);
    gap: ${({ theme }) => themeSpace(theme, 'sm')};
  }
`

export const HeroCount = styled.div`
  ${({ theme }) => capitals(theme)}
  color: ${({ theme }) => themeColor(theme, 'primary')};
  font-size: ${({ theme }) => fluid(theme, 3, 20, 6.5)};
  line-height: 0.8;
  letter-spacing: -0.04em;
  font-variant-numeric: lining-nums tabular-nums;
`

export const Crumbs = styled.nav`
  margin-bottom: ${({ theme }) => themeSpace(theme, 'lg')};
  color: ${({ theme }) => withAlpha(onInk(theme), 0.74)};
  ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
  ol { display: flex; flex-wrap: wrap; margin: 0; padding: 0; list-style: none; }
  li + li::before { content: '/' / ''; margin-inline: ${({ theme }) => themeSpace(theme, 'xs')}; }
  a, a:visited { color: inherit; text-decoration: underline; }
`

export const HeroStatus = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  margin-top: ${({ theme }) => themeSpace(theme, 'lg')};
  p { margin: 0; }
  /* on the black band the status takes the band's own ink (the theme's success and muted texts are for light ground) */
  p[data-store-status] { color: inherit; }
`

// a label in a bordered box ("Phone orders only", "Your store")
export const Tag = styled.span`
  display: inline-block;
  padding: ${({ theme }) => themeSpace(theme, 'xxs')} ${({ theme }) => themeSpace(theme, 'sm')};
  border: ${({ theme }) => themeBorderWidth(theme, 'thin')} ${({ theme }) => themeBorderStyle(theme)} currentColor;
  white-space: nowrap;
  ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
`

// ---- the search and the filters --------------------------------------------------

export const ToolsBar = styled.div`
  position: sticky;
  top: ${({ theme }) => BAR_HEIGHT(theme)};
  z-index: ${HEADER_LAYER - 1};
  background: ${({ theme }) => themeColor(theme, 'background')};
  border-bottom: ${({ theme }) => rule(theme, 'thick', 'text')};
  @media ${stacked} {
    position: static;
  }
`

export const Tools = styled(Gutter)`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  padding-block: ${({ theme }) => themeSpace(theme, 'lg')};
  form {
    display: flex;
    flex: 1 1 calc(${CONTENT_WIDTH} * 0.35);
    gap: ${({ theme }) => themeSpace(theme, 'sm')};
    min-width: 0;
  }
  form > :first-child { flex: 1; min-width: 0; }
`

export const Filters = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
`

export const GeoNote = styled.p`
  flex-basis: 100%;
  margin: 0;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  /* empty it takes no room but stays in the accessibility tree, so what it says later is announced */
  &:empty { position: absolute; }
`

// ---- the list and the map --------------------------------------------------------

export const Columns = styled(Gutter)`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  align-items: start;
  @media ${stacked} {
    grid-template-columns: minmax(0, 1fr);
  }
`

export const ListColumn = styled.div`
  min-width: 0;
  padding-bottom: ${({ theme }) => themeSpace(theme, 'xl')};
  border-inline-end: ${({ theme }) => rule(theme, 'thick', 'text')};
  ul { margin: 0; padding: 0; list-style: none; }
  @media ${stacked} {
    border-inline-end: 0;
  }
`

export const Meta = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  padding-block: ${({ theme }) => themeSpace(theme, 'lg')};
  padding-inline-end: ${({ theme }) => themeSpace(theme, 'xl')};
  border-bottom: ${({ theme }) => rule(theme, 'thin', 'border')};
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  p { margin: 0; }
  @media ${stacked} {
    padding-inline-end: 0;
  }
`

export const Row = styled.li`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  padding-block: ${({ theme }) => themeSpace(theme, 'lg')};
  padding-inline: ${({ theme }) => themeSpace(theme, 'md')} ${({ theme }) => themeSpace(theme, 'xl')};
  border-bottom: ${({ theme }) => rule(theme, 'thin', 'border')};
  border-inline-start: ${({ theme }) => themeBorderWidth(theme, 'thick')} ${({ theme }) => themeBorderStyle(theme)} transparent;
  &[data-selected] {
    border-inline-start-color: ${({ theme }) => themeColor(theme, 'primary')};
    background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  }
  &[hidden] { display: none; }
  @media ${phone} {
    grid-template-columns: minmax(0, 1fr);
    padding-inline-end: ${({ theme }) => themeSpace(theme, 'md')};
  }
`

export const Info = styled.div`
  display: flex;
  flex-direction: column;
  align-items: start;
  gap: ${({ theme }) => themeSpace(theme, 'xxs')};
  min-width: 0;
  h2 {
    margin: 0;
    overflow-wrap: anywhere;
    ${({ theme }) => sentence(theme)}
    font-size: ${({ theme }) => size(theme, 'display', 0.55)};
  }
  h2 a, h2 a:visited { color: inherit; text-decoration: none; }
  p { margin: 0; overflow-wrap: anywhere; }
  .phone, .phone:visited { color: inherit; }
`

export const Status = styled.p`
  ${({ theme }) => themeText(theme, 'label', { props: ['size', 'line', 'weight'] })}
  color: ${({ theme, $open }) => themeColor(theme, $open ? 'success_text' : 'text_muted')};
`

export const RowActions = styled.div`
  display: flex;
  flex-direction: column;
  align-items: end;
  justify-content: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  @media ${phone} {
    flex-direction: row;
    flex-wrap: wrap;
    align-items: center;
    justify-content: start;
  }
`

export const More = styled.div`
  display: flex;
  justify-content: center;
  padding-top: ${({ theme }) => themeSpace(theme, 'lg')};
`

export const Empty = styled.p`
  margin: 0;
  padding-block: ${({ theme }) => themeSpace(theme, 'xl')};
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
`

export const MapColumn = styled.div`
  position: sticky;
  /* under the header and the tools, which stick above it (their height as measured; before that, about the header's) */
  top: calc(${({ theme }) => BAR_HEIGHT(theme)} + var(--locations-tools-height, ${({ theme }) => BAR_HEIGHT(theme)}));
  max-height: calc(100vh - ${({ theme }) => BAR_HEIGHT(theme)} - var(--locations-tools-height, ${({ theme }) => BAR_HEIGHT(theme)}));
  overflow-y: auto;
  display: grid;
  /* each piece keeps its height and the column scrolls: stretched rows would shrink under the map */
  grid-auto-rows: max-content;
  align-content: start;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;
  padding-block: ${({ theme }) => themeSpace(theme, 'xl')};
  padding-inline-start: ${({ theme }) => themeSpace(theme, 'xl')};
  @media ${stacked} {
    position: static;
    order: -1;
    max-height: none;
    overflow: visible;
    padding-inline-start: 0;
  }
`

// the drawn map (dotMap.js places the dots as shares of this box): a grid, one dot per store
export const MapFrame = styled.div`
  position: relative;
  aspect-ratio: ${MAP_WIDTH} / ${MAP_HEIGHT};
  overflow: hidden;
  background-color: ${({ theme }) => themeColor(theme, 'surface_alt')};
  background-image:
    linear-gradient(90deg, ${({ theme }) => themeColor(theme, 'border')} ${({ theme }) => themeBorderWidth(theme, 'thin')}, transparent 0),
    linear-gradient(${({ theme }) => themeColor(theme, 'border')} ${({ theme }) => themeBorderWidth(theme, 'thin')}, transparent 0);
  background-size: calc(100% / 6) calc(100% / 6);
  border: ${({ theme }) => rule(theme, 'thick', 'text')};
  .dot {
    position: absolute;
    translate: -50% -50%;
    width: ${({ theme }) => themeSpace(theme, 'md')};
    aspect-ratio: 1;
    border-radius: 50%;
    background: ${({ theme }) => themeColor(theme, 'text')};
    box-shadow: 0 0 0 ${({ theme }) => themeBorderWidth(theme, 'thin')} ${({ theme }) => themeColor(theme, 'background')};
  }
  .dot[data-open] { background: ${({ theme }) => themeColor(theme, 'primary')}; }
  .dot[data-selected] {
    width: ${({ theme }) => themeSpace(theme, 'lg')};
    background: ${({ theme }) => themeColor(theme, 'background')};
    box-shadow: 0 0 0 ${({ theme }) => themeSpace(theme, 'xxs')} ${({ theme }) => themeColor(theme, 'primary')};
  }
  .dot[data-dim] { opacity: 0.18; }
  .dot:not([data-dim]) { cursor: pointer; }
  /* a phone's map is half as wide: smaller dots keep the stores of one city apart */
  @media ${phone} {
    .dot { width: ${({ theme }) => themeSpace(theme, 'sm')}; }
    .dot[data-selected] { width: ${({ theme }) => themeSpace(theme, 'md')}; }
  }
  .place {
    position: absolute;
    white-space: nowrap;
    ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
  }
  .place[data-off='west'] { translate: ${({ theme }) => themeSpace(theme, 'md')} -50%; }
  .place[data-off='east'] { translate: calc(-100% - ${({ theme }) => themeSpace(theme, 'md')}) -50%; }
  .place[data-off='north'] { translate: -50% ${({ theme }) => themeSpace(theme, 'md')}; }
  .place[data-off='south'] { translate: -50% calc(-100% - ${({ theme }) => themeSpace(theme, 'md')}); }
`

export const Legend = styled.ul`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  margin: 0;
  padding: 0;
  list-style: none;
  ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
  li { display: flex; align-items: center; gap: ${({ theme }) => themeSpace(theme, 'xs')}; }
`

// ---- the selected store, and the store's own page --------------------------------

export const Detail = styled.section`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  align-content: start;
  min-width: 0;
  padding: ${({ theme }) => themeSpace(theme, 'xl')};
  border: ${({ theme }) => rule(theme, 'thick', 'text')};
  h2 { margin: 0; overflow-wrap: anywhere; ${({ theme }) => sentence(theme)} font-size: ${({ theme }) => size(theme, 'display', 0.65)}; }
  p { margin: 0; overflow-wrap: anywhere; }
  .phone, .phone:visited { color: inherit; }
`

export const Week = styled.table`
  width: 100%;
  border-collapse: collapse;
  font-variant-numeric: tabular-nums;
  caption { text-align: start; padding-bottom: ${({ theme }) => themeSpace(theme, 'xs')}; ${({ theme }) => themeText(theme, 'label', { props: ['size', 'line', 'weight'] })} }
  th, td { padding: ${({ theme }) => themeSpace(theme, 'xs')} 0; border-top: ${({ theme }) => rule(theme, 'thin', 'border')}; text-align: start; font-weight: inherit; }
  td { text-align: end; }
  tr[aria-current] { ${({ theme }) => themeText(theme, 'label', { props: ['weight'] })} }
`

export const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
`

export const StoreColumns = styled(Gutter)`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  align-items: start;
  gap: ${({ theme }) => themeSpace(theme, 'xl')};
  padding-block: calc(${({ theme }) => themeSpace(theme, 'xxxl')} * 1.5);
  @media ${stacked} {
    grid-template-columns: minmax(0, 1fr);
    padding-block: ${({ theme }) => themeSpace(theme, 'xxl')};
  }
`

// ---- stores by area ---------------------------------------------------------------

export const Areas = styled.ul`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: ${({ theme }) => themeSpace(theme, 'xxs')};
  margin: 0;
  padding: 0;
  list-style: none;
  @media ${stacked} { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  @media ${phone} { grid-template-columns: minmax(0, 1fr); }
`

export const Area = styled.li`
  padding: ${({ theme }) => themeSpace(theme, 'xl')};
  background: ${({ theme }) => themeColor(theme, 'background')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  b { display: block; ${({ theme }) => capitals(theme)} font-size: ${({ theme }) => fluid(theme, 1, 4, 1.4)}; }
  h3 { margin: ${({ theme }) => themeSpace(theme, 'xs')} 0; ${({ theme }) => sentence(theme)} font-size: ${({ theme }) => size(theme, 'display', 0.45)}; }
  p { margin: 0; ${({ theme }) => themeText(theme, 'body', { props: ['size', 'line'] })} }
`
