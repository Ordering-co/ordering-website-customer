import styled, { css } from 'styled-components'
import { themeColor } from '~/utils/themeColors'
import { getThemeCss, MOBILE_WEB_MAX_WIDTH } from '~/utils/themeCss'
import { pageGutter, themeBorderStyle, themeBorderWidth, themeMedia, themeRadius, themeShadow, themeSpace, themeText } from '~/utils/themeTokens'
import { contentColumn } from '../../sections/shared/styles'
import { titleSizes } from './settings'
import { HEADING_EM_PER_CH, measure } from '../shared/measure'

// The design's own layout widths: a phone (the theme's cut) and the width from which the hero has two columns (the
// store page's own desktop width)
const WIDE_MIN_WIDTH = 1000
const phone = `(width < ${MOBILE_WEB_MAX_WIDTH}px)`
const wide = `(width >= ${WIDE_MIN_WIDTH}px)`

const line = ({ theme }) => `${themeBorderWidth(theme, 'thin')} ${themeBorderStyle(theme)} ${themeColor(theme, 'border')}`

/* ---------- hero ---------- */

export const HeroRoot = styled.section`
  box-sizing: border-box;
  background: ${({ theme }) => themeColor(theme, 'background')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => themeText(theme, 'body')}
  padding: ${({ theme }) => themeSpace(theme, 'xxl')} ${({ theme }) => pageGutter(theme)}px ${({ theme }) => themeSpace(theme, 'xxxl')};

  @media ${phone} {
    padding-block: ${({ theme }) => themeSpace(theme, 'xl')} ${({ theme }) => themeSpace(theme, 'xxl')};
  }
`

// Two columns from the wide width: what is said and done on one side, the board or the photo on the other. The
// columns are centered on each other, so whichever is shorter leaves its room above and below it, never between the
// address and the order panel (the copy is one column of its own, not rows of the grid the media spans).
export const HeroGrid = styled.div`
  ${({ theme }) => contentColumn(theme)}
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: ${({ theme }) => themeSpace(theme, 'xl')};

  @media ${wide} {
    grid-template-columns: ${({ $solo }) => ($solo ? 'minmax(0, 1fr)' : 'minmax(0, 5fr) minmax(0, 7fr)')};
    align-items: stretch;
    column-gap: ${({ theme }) => themeSpace(theme, 'xxxl')};
  }
`

// A column on a wide screen; below it the copy's parts are the grid's own (text, media, then the order panel)
export const HeroCopy = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'xl')};
  justify-content: center;
  min-width: 0;

  @media not ${wide} {
    display: contents;
  }
`

export const HeroText = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;

  @media not ${wide} {
    order: 1;
  }
`

export const HeroTitle = styled.h1`
  margin: 0;
  text-wrap: balance;
  overflow-wrap: anywhere;
  ${({ theme }) => themeText(theme, 'display')}
  font-size: ${({ theme }) => titleSizes(theme).size};
  line-height: 1.05;

  ${({ theme }) => titleSizes(theme).phone && css`
    @media ${phone} {
      font-size: ${titleSizes(theme).phone};
    }
  `}
`

export const HeroLine = styled.p`
  margin: 0;
  max-width: ${measure(40, HEADING_EM_PER_CH)};
  text-wrap: pretty;
  ${({ theme }) => themeText(theme, 'h3', { props: ['size', 'line', 'family'] })}
`

export const HeroMeta = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'body_lg')}

  li {
    display: flex;
    align-items: flex-start;
    gap: ${({ theme }) => themeSpace(theme, 'sm')};
  }

  svg {
    flex: none;
  }

  b {
    color: ${({ theme }) => themeColor(theme, 'text')};
  }
`

export const OrderPanel = styled.div`
  box-sizing: border-box;
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  padding: ${({ theme }) => themeSpace(theme, 'lg')};
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  border: ${line};
  border-radius: ${({ theme }) => themeRadius(theme, 'lg')};

  @media not ${wide} {
    order: 3;
  }
`

export const Status = styled.p`
  margin: 0;
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  ${({ theme }) => themeText(theme, 'body_lg')}

  b {
    font-weight: inherit;
    ${({ theme }) => themeText(theme, 'label', { props: ['weight'] })}
  }
`

export const Modes = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
`

export const Help = styled.p`
  margin: 0;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
`

/* ---------- the board of dishes, or the header photo ---------- */

export const HeroMedia = styled.div`
  min-width: 0;

  @media not ${wide} {
    order: 2;
  }
`

// Three columns of squares; with six dishes the first is 2 x 2. No text ever sits on a bare photo: the name and the
// price are solid labels of the theme's surfaces.
export const Board = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: ${({ theme }) => themeSpace(theme, 'sm')};

  @media ${phone} {
    display: flex;
    overflow-x: auto;
    scroll-snap-type: x mandatory;
    margin-inline: -${({ theme }) => pageGutter(theme)}px;
    padding-inline: ${({ theme }) => pageGutter(theme)}px;
    scroll-padding-inline: ${({ theme }) => pageGutter(theme)}px;
    scrollbar-width: none;
  }
`

export const BoardItem = styled.li`
  position: relative;
  aspect-ratio: 1;
  min-width: 0;

  ${({ $lead }) => $lead && css`
    grid-column: span 2;
    grid-row: span 2;
  `}

  @media ${phone} {
    flex: none;
    width: ${({ theme }) => themeMedia(theme, '4xl')};
    scroll-snap-align: start;
  }
`

// The photo's own box clips the corners; the label sits outside it, so a very round theme cannot cut the name or the price
export const TilePhoto = styled.span`
  display: block;
  height: 100%;
  overflow: hidden;
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  border-radius: ${({ theme }) => themeRadius(theme, 'lg')};
`

export const TileLink = styled.a`
  display: block;
  height: 100%;
  color: inherit;
  text-decoration: none;

  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
`

export const Tag = styled.span`
  position: absolute;
  inset: auto ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => themeSpace(theme, 'sm')};
  display: flex;
  align-items: stretch;
  overflow: hidden;
  border-radius: ${({ theme }) => themeRadius(theme, 'sm')};
  box-shadow: ${({ theme }) => themeShadow(theme, 'md')};
  ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
`

export const TagName = styled.span`
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  padding: ${({ theme }) => themeSpace(theme, 'xs')} ${({ theme }) => themeSpace(theme, 'sm')};
  background: ${({ theme }) => themeColor(theme, 'surface')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => themeText(theme, 'label', { props: ['weight'] })}

  span {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
    overflow-wrap: anywhere;
  }
`

export const TagPrice = styled.span`
  display: flex;
  align-items: center;
  padding-inline: ${({ theme }) => themeSpace(theme, 'sm')};
  background: ${({ theme }) => themeColor(theme, 'primary')};
  color: ${({ theme }) => themeColor(theme, 'on_primary')};
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  ${({ theme }) => themeText(theme, 'label', { props: ['weight'] })}
`

/* ---------- the menu: categories and dishes ---------- */

// The categories beside their panel on a wide screen (an index that stays in view while the menu is read), above it on
// the others. The widths are shares of the content column, never a size.
export const CartaLayout = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);

  @media ${wide} {
    grid-template-columns: minmax(0, 1fr) minmax(0, 3fr);
    column-gap: ${({ theme }) => themeSpace(theme, 'xxl')};
    align-items: start;
  }
`

// The index: a column that sticks under the header on a wide screen; below it a row of chips that scrolls sideways, as
// wide as the page and stuck under the header
export const CategoryIndex = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'xxs')};
  min-width: 0;

  @media ${wide} {
    position: sticky;
    top: calc(${({ theme }) => getThemeCss(theme, 'header').base.height} + ${({ theme }) => themeSpace(theme, 'lg')});
  }

  @media not ${wide} {
    position: sticky;
    z-index: 1;
    top: ${({ theme }) => getThemeCss(theme, 'header').base.height};
    flex-direction: row;
    gap: ${({ theme }) => themeSpace(theme, 'sm')};
    overflow-x: auto;
    box-sizing: border-box;
    margin-inline: calc(-1 * ${({ theme }) => pageGutter(theme)}px);
    padding: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => pageGutter(theme)}px;
    scroll-padding-inline: ${({ theme }) => pageGutter(theme)}px;
    scrollbar-width: none;
    background: ${({ theme }) => themeColor(theme, 'background')};
    border-bottom: ${line};
  }
`

// A category: its name, the same name in the other script under it, and how many dishes it has. The tab itself is the
// base Button (`plain`: it paints nothing and has the touch area); this is its face. The selected one is the theme's subtle
// primary; on a phone a chip with its border in the primary color.
export const TabFace = styled.span`
  box-sizing: border-box;
  flex: 1;
  min-width: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  grid-template-areas: 'name count' 'native count';
  align-items: center;
  column-gap: ${({ theme }) => themeSpace(theme, 'md')};
  padding: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => themeSpace(theme, 'lg')};
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  text-align: start;
  ${({ theme }) => themeText(theme, 'body', { props: ['family', 'size', 'line'] })}

  &:hover {
    background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  }

  [aria-selected='true'] > & {
    background: ${({ theme }) => themeColor(theme, 'primary_subtle')};
    color: ${({ theme }) => themeColor(theme, 'primary_text')};
  }

  @media not ${wide} {
    display: inline-flex;
    align-items: center;
    gap: ${({ theme }) => themeSpace(theme, 'sm')};
    border: ${line};
    white-space: nowrap;

    [aria-selected='true'] > & {
      border-color: ${({ theme }) => themeColor(theme, 'primary')};
    }
  }
`

export const TabName = styled.span`
  grid-area: name;
  ${({ theme }) => themeText(theme, 'h4')}

  @media not ${wide} {
    ${({ theme }) => themeText(theme, 'label', { props: ['size', 'weight'] })}
    font-family: inherit;
  }
`

export const TabNative = styled.span`
  grid-area: native;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}

  @media not ${wide} {
    display: none;
  }
`

export const TabCount = styled.span`
  grid-area: count;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  font-variant-numeric: tabular-nums;

  [aria-selected='true'] & {
    color: inherit;
    ${({ theme }) => themeText(theme, 'label', { props: ['weight'] })}
  }
`

// the panel starts under the stuck bar when a category is picked from further down the page
export const CartaPanel = styled.div`
  min-width: 0;
  scroll-margin-top: ${({ theme }) => getThemeCss(theme, 'header').base.height};

  @media not ${wide} {
    padding-top: ${({ theme }) => themeSpace(theme, 'lg')};
  }
`

export const PanelHead = styled.div`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'xs')} ${({ theme }) => themeSpace(theme, 'lg')};
  margin-bottom: ${({ theme }) => themeSpace(theme, 'lg')};
`

export const PanelTitle = styled.h3`
  margin: 0;
  ${({ theme }) => themeText(theme, 'h2')}
`

// the name in the other script, beside the title and quieter
export const PanelNative = styled.span`
  margin-inline-start: ${({ theme }) => themeSpace(theme, 'xs')};
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'h3', { props: ['size', 'weight'] })}
`

export const Dishes = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0 ${({ theme }) => themeSpace(theme, 'xl')};

  @media (width >= ${MOBILE_WEB_MAX_WIDTH}px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  li {
    padding-block: ${({ theme }) => themeSpace(theme, 'md')};
    border-bottom: ${line};
  }
`

/* ---------- meal deals: the page's one field of color ---------- */

export const DealsRoot = styled.section`
  box-sizing: border-box;
  background: ${({ theme }) => themeColor(theme, 'primary')};
  color: ${({ theme }) => themeColor(theme, 'on_primary')};
  ${({ theme }) => themeText(theme, 'body')}
  padding: ${({ theme }) => themeSpace(theme, 'xxxl')} ${({ theme }) => pageGutter(theme)}px;

  @media ${phone} {
    padding-block: ${({ theme }) => themeSpace(theme, 'xxl')};
  }
`

export const DealsInner = styled.div`
  ${({ theme }) => contentColumn(theme)}
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: ${({ theme }) => themeSpace(theme, 'xl')};
  align-items: center;

  @media ${wide} {
    grid-template-columns: minmax(0, 3fr) minmax(0, 9fr);
  }
`

export const DealsTitle = styled.h2`
  margin: 0;
  text-wrap: balance;
  ${({ theme }) => themeText(theme, 'h1')}
`

export const DealList = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, ${measure(28)}), ${measure(40)}));
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
`

// The card does not clip its content: a very round theme would cut the name at the corners. Its photo clips itself.
export const Deal = styled.li`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  padding: ${({ theme }) => themeSpace(theme, 'xs')};
  background: ${({ theme }) => themeColor(theme, 'surface')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  border-radius: ${({ theme }) => themeRadius(theme, 'lg')};

  @media ${phone} {
    flex-direction: row;
  }
`

export const DealMedia = styled.div`
  flex: none;
  overflow: hidden;
  aspect-ratio: 4 / 3;
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  border-radius: ${({ theme }) => themeRadius(theme, 'md')};

  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  @media ${phone} {
    aspect-ratio: auto;
    width: ${({ theme }) => themeMedia(theme, 'xl')};
  }
`

export const DealBody = styled.div`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  padding: ${({ theme }) => themeSpace(theme, 'lg')};
`

export const DealName = styled.h3`
  margin: 0;
  overflow-wrap: anywhere;
  ${({ theme }) => themeText(theme, 'h3')}
`

export const DealParts = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'xxs')} ${({ theme }) => themeSpace(theme, 'sm')};
  ${({ theme }) => themeText(theme, 'label')}

  li + li::before {
    content: '+';
    margin-inline-end: ${({ theme }) => themeSpace(theme, 'sm')};
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    font-weight: normal;
  }
`

export const DealText = styled.p`
  margin: 0;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  overflow: hidden;
`

export const DealFoot = styled.div`
  margin-top: auto;
  padding-top: ${({ theme }) => themeSpace(theme, 'md')};
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => themeSpace(theme, 'md')};
`

export const DealPrice = styled.span`
  font-variant-numeric: tabular-nums;
  ${({ theme }) => themeText(theme, 'h3')}
`

/* ---------- the information strip ---------- */

export const FactsRoot = styled.section`
  box-sizing: border-box;
  background: ${({ theme }) => themeColor(theme, 'background')};
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => themeText(theme, 'body')}
  /* the space of every section of the page, above and below: next to a section it is the same gap as between two of them */
  padding: ${({ theme }) => themeSpace(theme, 'xxxl')} ${({ theme }) => pageGutter(theme)}px;

  @media ${phone} {
    padding-block: ${({ theme }) => themeSpace(theme, 'xxl')};
  }
`

export const FactsList = styled.ul`
  ${({ theme }) => contentColumn(theme)}
  margin: 0 auto;
  padding: 0;
  list-style: none;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, ${measure(24)}), 1fr));
  border-block: ${line};
`

export const Fact = styled.li`
  display: flex;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  padding: ${({ theme }) => themeSpace(theme, 'xl')} ${({ theme }) => themeSpace(theme, 'lg')} ${({ theme }) => themeSpace(theme, 'xl')} 0;

  & + & {
    padding-inline-start: ${({ theme }) => themeSpace(theme, 'xl')};
    border-inline-start: ${line};
  }

  svg {
    flex: none;
    color: ${({ theme }) => themeColor(theme, 'primary_text')};
  }

  @media ${phone} {
    padding-block: ${({ theme }) => themeSpace(theme, 'lg')};

    & + & {
      padding-inline-start: 0;
      border-inline-start: 0;
      border-top: ${line};
    }
  }
`

export const FactMain = styled.p`
  margin: 0;
  ${({ theme }) => themeText(theme, 'body_lg', { props: ['size', 'line'] })}
  ${({ theme }) => themeText(theme, 'label', { props: ['weight'] })}
`

export const FactSub = styled.p`
  margin: ${({ theme }) => themeSpace(theme, 'xxs')} 0 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'xs')} ${({ theme }) => themeSpace(theme, 'sm')};
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
`

/* ---------- photos ---------- */

export const Track = styled.div`
  display: flex;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  padding-bottom: ${({ theme }) => themeSpace(theme, 'sm')};
  scrollbar-width: thin;
  scrollbar-color: ${({ theme }) => themeColor(theme, 'border_strong')} transparent;

  img {
    flex: none;
    display: block;
    height: ${({ theme }) => themeMedia(theme, '5xl')};
    aspect-ratio: 3 / 4;
    object-fit: cover;
    border-radius: ${({ theme }) => themeRadius(theme, 'md')};
    background: ${({ theme }) => themeColor(theme, 'surface_alt')};
    scroll-snap-align: start;
  }

  &:focus-visible {
    outline-offset: calc(-1 * ${({ theme }) => themeBorderWidth(theme, 'thick')});
  }

  @media ${phone} {
    img {
      height: ${({ theme }) => themeMedia(theme, '4xl')};
    }
  }
`

export const GalleryNav = styled.div`
  display: flex;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};

  @media ${phone} {
    display: none;
  }
`

/* ---------- visit ---------- */

export const VisitGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, ${measure(40)}), 1fr));
  gap: ${({ theme }) => themeSpace(theme, 'xxl')};
  align-items: start;
`

export const VisitHours = styled.div`
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  justify-items: start;
  min-width: 0;
`

export const EveryDay = styled.p`
  margin: 0;
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};

  span:first-child {
    color: ${({ theme }) => themeColor(theme, 'text_muted')};
    ${({ theme }) => themeText(theme, 'h3', { props: ['size', 'line'] })}
  }

  span:last-child {
    font-variant-numeric: tabular-nums;
    ${({ theme }) => themeText(theme, 'h1')}
  }
`

export const HoursTable = styled.table`
  width: 100%;
  max-width: ${measure(48)};
  border-collapse: collapse;
  font-variant-numeric: tabular-nums;
  ${({ theme }) => themeText(theme, 'body_lg')}

  th, td {
    padding: ${({ theme }) => themeSpace(theme, 'sm')} 0;
    border-bottom: ${line};
    font-weight: normal;
    text-align: start;
  }

  td {
    text-align: end;
  }
`

export const Note = styled.p`
  margin: 0;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
`

export const Place = styled.div`
  box-sizing: border-box;
  display: grid;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  padding: ${({ theme }) => themeSpace(theme, 'xxl')};
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  border: ${line};
  border-radius: ${({ theme }) => themeRadius(theme, 'lg')};
  min-width: 0;

  @media ${phone} {
    padding: ${({ theme }) => themeSpace(theme, 'xl')} ${({ theme }) => themeSpace(theme, 'lg')};
  }

  address {
    max-width: ${measure(32)};
    font-style: normal;
    overflow-wrap: anywhere;
    ${({ theme }) => themeText(theme, 'h3', { props: ['size', 'line'] })}
  }
`

export const PlaceTitle = styled.h3`
  margin: 0;
  ${({ theme }) => themeText(theme, 'h3')}
`

export const PlaceActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'sm')};
`

export const PlaceModes = styled.p`
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'sm')} ${({ theme }) => themeSpace(theme, 'lg')};
  color: ${({ theme }) => themeColor(theme, 'text_muted')};

  span {
    display: inline-flex;
    align-items: center;
    gap: ${({ theme }) => themeSpace(theme, 'xs')};
  }
`
